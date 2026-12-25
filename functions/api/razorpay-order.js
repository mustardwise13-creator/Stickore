const enc = new TextEncoder();

const PRODUCTS = {
  // Membership Passes (server-authoritative INR pricing)
  solo:       { kind: "plan",  id: "solo",       label: "Solo Pass (1 Seat)",             amountInr: 49,  maxSeats: 1,  crowns: 0 },
  squad:      { kind: "plan",  id: "squad",      label: "Squad Pass (5 Seats)",           amountInr: 149, maxSeats: 5,  crowns: 0 },
  club:       { kind: "plan",  id: "club",       label: "Club Pass (10 Seats)",           amountInr: 249, maxSeats: 10, crowns: 0 },
  class:      { kind: "plan",  id: "class",      label: "Class / School Pass (30 Seats)", amountInr: 499, maxSeats: 30, crowns: 0 },
  // Crown Top-Ups
  topup_100:  { kind: "topup", id: "topup_100",  label: "100 Spendable Crowns",           amountInr: 100, maxSeats: 0,  crowns: 100 },
  topup_500:  { kind: "topup", id: "topup_500",  label: "500 Spendable Crowns",           amountInr: 450, maxSeats: 0,  crowns: 500 },
  topup_1200: { kind: "topup", id: "topup_1200", label: "1,200 Spendable Crowns",         amountInr: 999, maxSeats: 0,  crowns: 1200 },
};

const POLICY_TEXT = "All digital purchases and memberships are final once delivered. Refunds apply only for failed delivery, duplicate charges, or verified billing errors.";

function toB64Url(bytes) {
  let bin = "";
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64UrlStr(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  return atob(b64);
}

async function hmacB64Url(text, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toB64Url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

async function hmacHex(text, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function safeEq(a, b) {
  const ha = await crypto.subtle.digest("SHA-256", enc.encode(String(a)));
  const hb = await crypto.subtle.digest("SHA-256", enc.encode(String(b)));
  return crypto.subtle.timingSafeEqual(ha, hb);
}

async function requireSession(request, env) {
  if (!env.APP_SECRET) return null;
  const auth = request.headers.get("Authorization") || "";
  const tok = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const [payload, sig] = tok.split(".");
  if (!payload || !sig) return null;
  if (!(await safeEq(sig, await hmacB64Url(payload, env.APP_SECRET)))) return null;
  try {
    const data = JSON.parse(fromB64UrlStr(payload));
    if (!data?.verified || typeof data.exp !== "number" || Date.now() >= data.exp) return null;
    return data;
  } catch { return null; }
}

function findUserEntry(users, session) {
  const sub = String(session.sub);
  for (const [uname, rec] of Object.entries(users)) {
    if (rec && rec.ownerSub === sub) return [uname, rec];
  }
  const contact = String(session.email || session.phone || "").toLowerCase();
  if (contact) {
    for (const [uname, rec] of Object.entries(users)) {
      if (rec && String(rec.contact || "").toLowerCase() === contact) return [uname, rec];
    }
  }
  return [null, null];
}

export async function onRequestPost({ request, env }) {
  const session = await requireSession(request, env);
  if (!session) return Response.json({ ok: false, error: "Valid session required." }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 }); }

  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "create";
  const keyId = String(env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(env.RAZORPAY_KEY_SECRET || "").trim();
  const allowLive = String(env.ENABLE_LIVE_PAYMENTS || "").trim() === "true";

  // Safety guard: block live money keys until explicitly enabled with guardian KYC + full ledger
  if (keyId.startsWith("rzp_live_") && !allowLive) {
    return Response.json({ ok: false, error: "Live Razorpay keys are blocked. Use rzp_test_ keys for testing." }, { status: 403 });
  }

  if (action === "create") {
    const productKey = String(body?.productId || body?.tierId || "solo");
    const product = PRODUCTS[productKey];
    if (!product) return Response.json({ ok: false, error: "Unknown product." }, { status: 400 });

    if (!keyId || !keySecret) {
      return Response.json({
        ok: true,
        mode: "sandbox-sim",
        product,
        amountPaise: product.amountInr * 100,
        currency: "INR",
        policy: POLICY_TEXT,
      });
    }

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: "Basic " + btoa(`${keyId}:${keySecret}`),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: product.amountInr * 100,
        currency: "INR",
        receipt: `sk_test_${Date.now()}`,
        notes: { productId: product.id, user: String(session.sub).slice(0, 40) },
      }),
    });

    if (!rzpRes.ok) {
      return Response.json({ ok: false, error: "Razorpay test order failed: " + (await rzpRes.text()) }, { status: 502 });
    }
    const order = await rzpRes.json();

    if (env.STICKORE_KV) {
      await env.STICKORE_KV.put(
        `rzp_order:${order.id}`,
        JSON.stringify({ productId: product.id, ownerSub: session.sub, amountPaise: order.amount, createdAt: Date.now() }),
        { expirationTtl: 3600 }
      );
    }

    return Response.json({
      ok: true,
      mode: "razorpay-test",
      keyId,
      orderId: order.id,
      amountPaise: order.amount,
      currency: order.currency,
      product,
      prefillEmail: session.email || "",
      prefillContact: session.phone || "",
      policy: POLICY_TEXT,
    });
  }

  if (action === "verify") {
    if (!keySecret) return Response.json({ ok: false, error: "RAZORPAY_KEY_SECRET not configured." }, { status: 500 });
    const orderId = String(body?.razorpay_order_id || "");
    const paymentId = String(body?.razorpay_payment_id || "");
    const signature = String(body?.razorpay_signature || "");
    if (!orderId || !paymentId || !signature) {
      return Response.json({ ok: false, error: "Missing Razorpay verification fields." }, { status: 400 });
    }

    const expected = await hmacHex(`${orderId}|${paymentId}`, keySecret);
    if (!(await safeEq(signature, expected))) {
      return Response.json({ ok: false, error: "Payment signature mismatch." }, { status: 401 });
    }

    if (env.STICKORE_KV) {
      const usedKey = `rzp_used:${paymentId}`;
      if (await env.STICKORE_KV.get(usedKey)) {
        return Response.json({ ok: false, error: "This test payment was already credited." }, { status: 409 });
      }
      const orderMeta = await env.STICKORE_KV.get(`rzp_order:${orderId}`, "json");
      if (orderMeta && orderMeta.ownerSub !== session.sub) {
        return Response.json({ ok: false, error: "Order does not belong to this user." }, { status: 403 });
      }
      const product = PRODUCTS[orderMeta?.productId || body?.productId || ""];
      await env.STICKORE_KV.put(usedKey, "1", { expirationTtl: 86400 * 30 });

      if (product) {
        const users = (await env.STICKORE_KV.get("users_state", "json")) || {};
        const [uname, rec] = findUserEntry(users, session);
        if (uname && rec) {
          if (product.kind === "topup") {
            rec.stickers = (Number(rec.stickers) || 0) + product.crowns;
          } else {
            rec.membership = {
              active: true,
              tierId: product.id,
              mode: "razorpay-test",
              expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
            };
          }
          users[uname] = rec;
          await env.STICKORE_KV.put("users_state", JSON.stringify(users));
        }
        return Response.json({ ok: true, verified: true, mode: "razorpay-test", paymentId, product });
      }
    }

    return Response.json({ ok: true, verified: true, mode: "razorpay-test", paymentId });
  }

  return Response.json({ ok: false, error: "Invalid action." }, { status: 400 });
}
