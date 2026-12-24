const enc = new TextEncoder();
const memRateLimits = new Map();

function toB64Url(bytes) {
  let bin = "";
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomHex(byteCount = 16) {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmac(text, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toB64Url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

async function rlGet(env, key) {
  const now = Date.now();
  if (env.STICKORE_KV) {
    const val = await env.STICKORE_KV.get(key, "json");
    if (val && val.resetAt > now) return val;
    return null;
  }
  const val = memRateLimits.get(key);
  if (val && val.resetAt > now) return val;
  return null;
}

async function rlPut(env, key, val, ttlSeconds) {
  if (env.STICKORE_KV) {
    await env.STICKORE_KV.put(key, JSON.stringify(val), { expirationTtl: Math.max(60, ttlSeconds) });
  } else {
    memRateLimits.set(key, val);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.APP_SECRET) {
    return Response.json({ ok: false, error: "Missing APP_SECRET in Cloudflare." }, { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const channel = body?.channel === "phone" || body?.phone ? "phone" : "email";
  const rawContact = String(body?.contact || body?.phone || body?.email || "").trim();
  const contact = channel === "phone" ? rawContact.replace(/[^\d+]/g, "") : rawContact.toLowerCase();

  if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
    return Response.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
  }
  if (channel === "phone" && !/^\+[1-9]\d{6,14}$/.test(contact)) {
    return Response.json({ ok: false, error: "Enter a valid phone number with country code (e.g. +919876543210)." }, { status: 400 });
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const now = Date.now();

  const ipKey = `otp_send_ip:${ip}`;
  const ipState = (await rlGet(env, ipKey)) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (ipState.count >= 10) {
    return Response.json({ ok: false, error: "Too many OTP requests from this IP. Try again in 15 minutes." }, { status: 429 });
  }

  const contactKey = `otp_send_c:${channel}:${contact}`;
  const cState = (await rlGet(env, contactKey)) || { count: 0, lastSent: 0, resetAt: now + 10 * 60 * 1000 };
  if (cState.lastSent && now - cState.lastSent < 30 * 1000) {
    return Response.json({ ok: false, error: "Please wait 30 seconds before requesting another code." }, { status: 429 });
  }
  if (cState.count >= 3) {
    return Response.json({ ok: false, error: "Too many codes sent to this contact. Try again in 10 minutes." }, { status: 429 });
  }

  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const code = String(100000 + (arr[0] % 900000));
  const jti = randomHex(16);

  const otpHash = await hmac(`${jti}:${channel}:${contact}:${code}`, env.APP_SECRET);
  const payload = toB64Url(enc.encode(JSON.stringify({ jti, channel, contact, otpHash, exp: now + 5 * 60 * 1000 })));
  const sig = await hmac(payload, env.APP_SECRET);
  const challengeToken = `${payload}.${sig}`;

  if (channel === "phone") {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
      return Response.json({
        ok: false,
        error: "SMS OTP requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in Cloudflare.",
      }, { status: 500 });
    }

    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
    const authHeader = "Basic " + btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
    const form = new URLSearchParams({
      To: contact,
      From: env.TWILIO_FROM_NUMBER,
      Body: `Your stickore 6-digit verification code is: ${code}. Expires in 5 minutes.`,
    });

    const smsRes = await fetch(twilioUrl, {
      method: "POST",
      headers: { Authorization: authHeader, "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    if (!smsRes.ok) {
      return Response.json({ ok: false, error: "SMS send failed: " + (await smsRes.text()) }, { status: 502 });
    }
  } else {
    if (!env.RESEND_API_KEY) {
      return Response.json({ ok: false, error: "Missing RESEND_API_KEY in Cloudflare." }, { status: 500 });
    }
    const mailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.FROM_EMAIL || "stickore <onboarding@resend.dev>",
        to: [contact],
        subject: "Your stickore 6-Digit Verification Code",
        html: `<div style="font-family:sans-serif;padding:20px;"><h2>stickore Login Code</h2><p>Your 6-digit code:</p><h1 style="letter-spacing:6px;">${code}</h1><p>Expires in 5 minutes.</p></div>`,
      }),
    });
    if (!mailRes.ok) {
      return Response.json({ ok: false, error: "Email send failed: " + (await mailRes.text()) }, { status: 502 });
    }
  }

  ipState.count += 1;
  cState.count += 1;
  cState.lastSent = now;
  await rlPut(env, ipKey, ipState, Math.ceil((ipState.resetAt - now) / 1000));
  await rlPut(env, contactKey, cState, Math.ceil((cState.resetAt - now) / 1000));

  return Response.json({ ok: true, channel, challengeToken });
}
