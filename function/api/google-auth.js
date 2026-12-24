const enc = new TextEncoder();

function toB64Url(bytes) {
  let bin = "";
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(text, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toB64Url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

export async function onRequestGet({ env }) {
  return Response.json({
    ok: true,
    googleClientId: String(env.GOOGLE_CLIENT_ID || "").trim(),
  });
}

export async function onRequestPost({ request, env }) {
  const expectedAud = String(env.GOOGLE_CLIENT_ID || "").trim();
  if (!expectedAud) {
    return Response.json({ ok: false, error: "Google login is disabled: GOOGLE_CLIENT_ID is not configured." }, { status: 503 });
  }
  if (!env.APP_SECRET) {
    return Response.json({ ok: false, error: "Missing APP_SECRET in Cloudflare." }, { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const credential = String(body?.credential || "").trim();
  if (!credential) {
    return Response.json({ ok: false, error: "Missing Google credential token." }, { status: 400 });
  }

  const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!verifyRes.ok) {
    return Response.json({ ok: false, error: "Google token verification failed." }, { status: 401 });
  }

  const info = await verifyRes.json();
  if (info.aud !== expectedAud) {
    return Response.json({ ok: false, error: "Google Client ID mismatch." }, { status: 401 });
  }
  if (info.iss !== "https://accounts.google.com" && info.iss !== "accounts.google.com") {
    return Response.json({ ok: false, error: "Invalid Google token issuer." }, { status: 401 });
  }
  if (Number(info.exp) * 1000 <= Date.now()) {
    return Response.json({ ok: false, error: "Google token expired." }, { status: 401 });
  }
  if (info.email_verified !== "true" && info.email_verified !== true) {
    return Response.json({ ok: false, error: "Google email is not verified." }, { status: 403 });
  }

  const email = String(info.email || "").trim().toLowerCase();
  const now = Date.now();
  const sessionExp = now + 7 * 24 * 60 * 60 * 1000;

  const sessPayload = toB64Url(enc.encode(JSON.stringify({
    sub: `google:${email}`,
    channel: "google",
    email,
    phone: "",
    verified: true,
    iat: now,
    exp: sessionExp,
  })));
  const sessSig = await hmac(sessPayload, env.APP_SECRET);

  return Response.json({
    ok: true,
    email,
    name: String(info.name || ""),
    verified: true,
    sessionExp,
    sessionToken: `${sessPayload}.${sessSig}`,
  });
}
