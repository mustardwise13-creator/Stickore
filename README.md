# stickore

Creator workspace, Guild servers, adaptive Guild Spaces, private Friendship/Family/School Circles, digital product marketplace, and browser-local HandScale & micro-tools.

## Stack
- **Frontend:** Vanilla HTML, CSS, JS deployed on **Cloudflare Pages**
- **API:** **Cloudflare Pages Functions** (`functions/api/*`)
- **Database:** **Cloudflare D1** (`STICKORE_DB`) — normalized relational SQL
- **File Storage:** **Cloudflare R2** (`STICKORE_R2`) — private bucket with short-lived signed downloads
- **Real-time:** Companion **Cloudflare Durable Object** Worker (`realtime-worker/`) with WebSocket Hibernation
- **Cache / Rate Limits:** **Cloudflare KV** (`STICKORE_KV`)

## First-Time Cloudflare Setup

1. **Create D1 database & apply migrations:**
   ```bash
   npx wrangler d1 create stickore-db
   # Copy database_id into wrangler.jsonc
   npx wrangler d1 migrations apply stickore-db --remote
