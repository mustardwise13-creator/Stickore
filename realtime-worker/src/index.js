const enc = new TextEncoder();

function fromB64UrlStr(str) {
  const b64 = String(str).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(str).length + 3) % 4);
  return atob(b64);
}

async function hmacB64Url(text, secret) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
  let bin = "";
  for (let i = 0; i < sig.length; i++) bin += String.fromCharCode(sig[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function safeEq(a, b) {
  const ha = await crypto.subtle.digest("SHA-256", enc.encode(String(a)));
  const hb = await crypto.subtle.digest("SHA-256", enc.encode(String(b)));
  return crypto.subtle.timingSafeEqual(ha, hb);
}

async function verifyTicket(token, secret) {
  const [payload, sig] = String(token || "").split(".");
  if (!payload || !sig || !secret) return null;
  if (!(await safeEq(sig, await hmacB64Url(payload, secret)))) return null;
  try {
    const data = JSON.parse(fromB64UrlStr(payload));
    if (!data?.room || !data?.uid || !data?.uname || typeof data.exp !== "number" || Date.now() >= data.exp) return null;
    return data;
  } catch { return null; }
}

export class ChatRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  getOnlineUsers() {
    const seen = new Map();
    for (const ws of this.ctx.getWebSockets()) {
      const att = ws.deserializeAttachment();
      if (att?.uid) seen.set(att.uid, { userId: att.uid, username: att.uname });
    }
    return Array.from(seen.values());
  }

  broadcast(payload, excludeWs = null) {
    const msg = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === excludeWs) continue;
      try { ws.send(msg); } catch {}
    }
  }

  async fetch(request) {
    const url = new URL(request.url);

    // Internal broadcast triggered by Pages Functions after D1 write
    if (url.pathname === "/broadcast" && request.method === "POST") {
      const sec = request.headers.get("X-Internal-Secret") || "";
      if (!this.env.REALTIME_INTERNAL_SECRET || !(await safeEq(sec, this.env.REALTIME_INTERNAL_SECRET))) {
        return new Response("Forbidden", { status: 403 });
      }
      const event = await request.json().catch(() => null);
      if (event) this.broadcast(event);
      return Response.json({ ok: true, online: this.getOnlineUsers().length });
    }

    // Client WebSocket upgrade authenticated by short-lived signed room ticket
    if (url.pathname === "/ws" && request.headers.get("Upgrade") === "websocket") {
      const ticket = await verifyTicket(url.searchParams.get("ticket"), this.env.APP_SECRET);
      if (!ticket || ticket.room !== url.searchParams.get("room")) {
        return new Response("Unauthorized", { status: 401 });
      }

      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ uid: ticket.uid, uname: ticket.uname });

      const online = this.getOnlineUsers();
      server.send(JSON.stringify({ type: "presence", online }));
      this.broadcast({ type: "presence", online }, server);

      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("Not Found", { status: 404 });
  }

  async webSocketMessage(ws, raw) {
    const att = ws.deserializeAttachment();
    if (!att?.uid) return;
    let data;
    try { data = JSON.parse(String(raw)); } catch { return; }

    if (data?.type === "typing") {
      this.broadcast({
        type: "typing",
        userId: att.uid,
        username: att.uname,
        isTyping: Boolean(data.isTyping),
      }, ws);
    } else if (data?.type === "ping") {
      try { ws.send(JSON.stringify({ type: "pong", ts: Date.now() })); } catch {}
    }
  }

  async webSocketClose(ws) {
    try { ws.close(); } catch {}
    this.broadcast({ type: "presence", online: this.getOnlineUsers() }, ws);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const room = String(url.searchParams.get("room") || "").slice(0, 120);
    if (!room) return new Response("Missing room", { status: 400 });
    const stub = env.CHAT_ROOM.get(env.CHAT_ROOM.idFromName(room));
    return stub.fetch(request);
  },
};
