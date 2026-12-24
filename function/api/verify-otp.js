  const enc = new TextEncoder();
  const memUsed = new Set();
  const memGuesses = new Map();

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

  async function hmac(text, secret) {
    const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return toB64Url(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
  }

  async function safeEq(a, b) {
    const ha = await crypto.subtle.digest("SHA-256", enc.encode(String(a)));
    const hb = await crypto.subtle.digest("SHA-256", enc.encode(String(b)));
    return crypto.subtle.timingSafeEqual(ha, hb);
  }

  async function isChallengeUsed(env, jti) {
    if (env.STICKORE_KV) {
      return Boolean(await env.STICKORE_KV.get(`otp_used:${jti}`));
    }
    return memUsed.has(jti);
  }

  async function markChallengeUsed(env, jti) {
    if (env.STICKORE_KV) {
      await env.STICKORE_KV.put(`otp_used:${jti}`, "1", { expirationTtl: 600 });
    } else {
      memUsed.add(jti);
    }
  }

  async function getGuessState(env, key) {
    const now = Date.now();
    if (env.STICKORE_KV) {
      const v = await env.STICKORE_KV.get(key, "json");
      return v && v.resetAt > now ? v : null;
    }
    const v = memGuesses.get(key);
    return v && v.resetAt > now ? v : null;
  }

  async function setGuessState(env, key, val, ttlSeconds) {
    if (env.STICKORE_KV) {
      await env.STICKORE_KV.put(key, JSON.stringify(val), { expirationTtl: Math.max(60, ttlSeconds) });
    } else {
      memGuesses.set(key, val);
    }
  }

  export async function onRequestPost({ request, env }) {
    if (!env.APP_SECRET) return Response.json({ ok: false, error: "Missing APP_SECRET." }, { status: 500 });

    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
    }

    const channel = body?.channel === "phone" || body?.phone ? "phone" : "email";
    const rawContact = String(body?.contact || body?.phone || body?.email || "").trim();
    const contact = channel === "phone" ? rawContact.replace(/[^\d+]/g, "") : rawContact.toLowerCase();
    const code = String(body?.code || "").trim();

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const now = Date.now();
    const ipGuessKey = `otp_guess_ip:${ip}`;
    const ipGuess = (await getGuessState(env, ipGuessKey)) || { count: 0, resetAt: now + 15 * 60 * 1000 };
    if (ipGuess.count >= 12) {
      return Response.json({ ok: false, error: "Too many wrong OTP attempts. Wait 15 minutes." }, { status: 429 });
    }

    const [payload, sig] = String(body?.challengeToken || "").split(".");
    if (!payload || !sig) return Response.json({ ok: false, error: "Invalid challenge." }, { status: 400 });

    const expectedSig = await hmac(payload, env.APP_SECRET);
    if (!(await safeEq(sig, expectedSig))) return Response.json({ ok: false, error: "Tampered token." }, { status: 401 });

    let data;
    try {
      data = JSON.parse(fromB64UrlStr(payload));
    } catch {
      return Response.json({ ok: false, error: "Malformed challenge." }, { status: 400 });
    }

    if (!data?.jti || data.channel !== channel || data.contact !== contact) {
      return Response.json({ ok: false, error: "Contact mismatch." }, { status: 400 });
    }
    if (now > data.exp) {
      return Response.json({ ok: false, error: "OTP expired. Please request a new code." }, { status: 400 });
    }
    if (await isChallengeUsed(env, data.jti)) {
      return Response.json({ ok: false, error: "This OTP has already been used or invalidated. Request a new code." }, { status: 401 });
    }

    const jtiGuessKey = `otp_guess_jti:${data.jti}`;
    const jtiGuess = (await getGuessState(env, jtiGuessKey)) || { count: 0, resetAt: now + 10 * 60 * 1000 };
    if (jtiGuess.count >= 5) {
      await markChallengeUsed(env, data.jti);
      return Response.json({ ok: false, error: "Too many wrong guesses. Request a new code." }, { status: 429 });
    }

    const enteredHash = await hmac(`${data.jti}:${channel}:${contact}:${code}`, env.APP_SECRET);
    if (!(await safeEq(enteredHash, data.otpHash))) {
      jtiGuess.count += 1;
      ipGuess.count += 1;
      await setGuessState(env, jtiGuessKey, jtiGuess, 600);
      await setGuessState(env, ipGuessKey, ipGuess, Math.ceil((ipGuess.resetAt - now) / 1000));
      if (jtiGuess.count >= 5) {
        await markChallengeUsed(env, data.jti);
        return Response.json({ ok: false, error: "Too many wrong guesses. Request a new code." }, { status: 429 });
      }
      return Response.json({ ok: false, error: `Incorrect 6-digit OTP (${5 - jtiGuess.count} tries left).` }, { status: 401 });
    }

    await markChallengeUsed(env, data.jti);

    const sessionExp = now + 7 * 24 * 60 * 60 * 1000;
    const sessPayload = toB64Url(enc.encode(JSON.stringify({
      sub: `${channel}:${contact}`,
      channel,
      email: channel === "email" ? contact : "",
      phone: channel === "phone" ? contact : "",
      verified: true,
      iat: now,
      exp: sessionExp,
    })));
    const sessSig = await hmac(sessPayload, env.APP_SECRET);

    return Response.json({
      ok: true,
      channel,
      contact,
      email: channel === "email" ? contact : "",
      phone: channel === "phone" ? contact : "",
      verified: true,
      sessionExp,
      sessionToken: `${sessPayload}.${sessSig}`,
    });
  }
