import {
  json, err, toB64Url, randomHex, sha256Hex, hmacB64Url, hmacHex,
  getClientIp, checkOriginCsrf, checkRateLimit,
} from "../_lib/security.js";

const enc = new TextEncoder();

export async function onRequestPost({ request, env }) {
  if (!checkOriginCsrf(request, env)) return err("Cross-site request blocked.", 403);
  if (!env.APP_SECRET) return err("Missing APP_SECRET in Cloudflare.", 500);

  let body;
  try { body = await request.json(); } catch { return err("Invalid JSON", 400); }

  const channel = body?.channel === "phone" || body?.phone ? "phone" : "email";
  const rawContact = String(body?.contact || body?.phone || body?.email || "").trim();
  const contact = channel === "phone" ? rawContact.replace(/[^\d+]/g, "") : rawContact.toLowerCase();

  if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
    return err("Enter a valid email address.", 400);
  }
  if (channel === "phone" && !/^\+[1-9]\d{6,14}$/.test(contact)) {
    return err("Enter a valid phone number with country code (e.g. +919876543210).", 400);
  }

  const ip = getClientIp(request);
  const contactHash = await sha256Hex(`${channel}:${contact}`);

  const ipLimit = await checkRateLimit(env, `otp_send_ip:${ip}`, 10, 15 * 60 * 1000);
  if (!ipLimit.allowed) return err("Too many OTP requests from this IP. Try again later.", 429);

  const cdLimit = await checkRateLimit(env, `otp_cd:${contactHash}`, 1, 30 * 1000);
  if (!cdLimit.allowed) return err("Please wait 30 seconds before requesting another code.", 429);

  const cLimit = await checkRateLimit(env, `otp_send_c:${contactHash}`, 3, 10 * 60 * 1000);
  if (!cLimit.allowed) return err("Too many codes sent to this contact. Try again in 10 minutes.", 429);

  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const code = String(100000 + (arr[0] % 900000));
  const jti = randomHex(16);
  const now = Date.now();
  const expiresAt = now + 5 * 60 * 1000;
  const codeHash = await hmacHex(`${jti}:${channel}:${contactHash}:${code}`, env.APP_SECRET);

  // Store hashed challenge in D1 if available (never plaintext OTP)
  if (env.STICKORE_DB) {
    try {
      await env.STICKORE_DB.prepare(
        `INSERT INTO otp_challenges (id, channel, contact_hash, code_hash, attempts, max_attempts, expires_at, created_ip, created_at)
         VALUES (?, ?, ?, ?, 0, 5, ?, ?, ?)`
      ).bind(jti, channel, contactHash, codeHash, expiresAt, ip, now).run();
    } catch {
      // Keep running with signed challenge fallback if migration hasn't been applied yet
    }
  }

  if (channel === "phone") {
    if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
      return err("SMS OTP requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in Cloudflare.", 500);
    }
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`;
    const form = new URLSearchParams({
      To: contact,
      From: env.TWILIO_FROM_NUMBER,
      Body: `Your stickore 6-digit code is: ${code}. Expires in 5 minutes.`,
    });
    const smsRes = await fetch(twilioUrl, {
      method: "POST",
      headers: {
        Authorization: "Basic " + btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    if (!smsRes.ok) return err("SMS send failed: " + (await smsRes.text()), 502);
  } else {
    if (!env.RESEND_API_KEY) return err("Missing RESEND_API_KEY in Cloudflare.", 500);
    const mailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.FROM_EMAIL || "stickore <onboarding@resend.dev>",
        to: [contact],
        subject: "Your stickore 6-Digit Verification Code",
        html: `<div style="font-family:sans-serif;padding:20px;"><h2>stickore Login Code</h2><p>Your 6-digit code:</p><h1 style="letter-spacing:6px;">${code}</h1><p>Expires in 5 minutes. Never share this code.</p></div>`,
      }),
    });
    if (!mailRes.ok) return err("Email send failed: " + (await mailRes.text()), 502);
  }

  const payload = toB64Url(enc.encode(JSON.stringify({ jti, channel, contactHash, codeHash, exp: expiresAt })));
  const sig = await hmacB64Url(payload, env.APP_SECRET);

  // Generic response prevents account enumeration
  return json({
    ok: true,
    channel,
    challengeToken: `${payload}.${sig}`,
    message: "If valid, a 6-digit verification code has been sent.",
  });
}
