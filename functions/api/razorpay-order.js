const enc = new TextEncoder();

const PLAN_PRICES_INR = {
  solo:  { id: "solo",  label: "Solo (1 Seat)",              amountInr: 49,  maxSeats: 1 },
  squad: { id: "squad", label: "Squad (5 Seats)",            amountInr: 149, maxSeats: 5 },
  club:  { id: "club",  label: "Club (10 Seats)",            amountInr: 249, maxSeats: 10 },
  class: { id: "class", label: "Class / School (30 Seats)",  amountInr: 499, maxSeats: 30 },
};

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
  } catch {
    return null;
  }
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

  // Hard safety guard: never allow real-money live keys unless explicitly enabled with guardian KYC & server ledger
  if (keyId.startsWith("rzp_live_") && !allowLive) {
    return Response.json({
      ok: false,
      error: "Live Razorpay payments are blocked. Use rzp_test_ keys while testing.",
    }, { status: 403 });
  }

  if (action === "create") {
    const plan = PLAN_PRICES_INR[String(body?.tierId || "solo")];
    if (!plan) return Response.json({ ok: false, error: "Unknown plan tier." }, { status: 400 });

    if (!keyId || !keySecret) {
      return Response.json({
        ok: true,
        mode: "sandbox-sim",
        plan,
        amountPaise: plan.amountInr * 100,
        currency: "INR",
        policy: "All digital purchases and memberships are final once delivered. Refunds apply only for failed delivery, duplicate charges, or verified billing errors.",
      });
    }

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: "Basic " + btoa(`${keyId}:${keySecret}`),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: plan.amountInr * 100,
        currency: "INR",
        receipt: `sk_${Date.now()}`,
        notes: { tierId: plan.id, user: String(session.sub).slice(0, 40) },
      }),
    });

    if (!rzpRes.ok) {
      return Response.json({ ok: false, error: "Razorpay test order failed: " + (await rzpRes.text()) }, { status: 502 });
    }
    const order = await rzpRes.json();
    return Response.json({
      ok: true,
      mode: "razorpay-test",
      keyId,
      orderId: order.id,
      amountPaise: order.amount,
      currency: order.currency,
      plan,
      policy: "All digital purchases and memberships are final once delivered. Refunds apply only for failed delivery, duplicate charges, or verified billing errors.",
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
    return Response.json({ ok: true, verified: true, mode: "razorpay-test", paymentId });
  }

  return Response.json({ ok: false, error: "Invalid action." }, { status: 400 });
}
