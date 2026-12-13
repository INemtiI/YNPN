---
name: local-dev
---

# local-dev — YNPN «Азариометрия»

Durable record of the LOCAL-DEV onboarding run (2026-12-13, sandbox snapshot `9d8ih82u68e94ooi01tm:default`, repo at `f9eb0ff`).

## What the app is

Zero-dependency vanilla JS web app. No package.json, no bundler, no lint/typecheck/test
tooling of any kind. Two run modes for rooms sync: Cloudflare Worker (prod) and a bundled
Node server (offline classroom) that also serves the static site.

## How to bring the stack up (verified steps)

1. **No dependency install step exists or is needed.** Node.js 18+ is the only runtime
   requirement (sandbox has Node 20.20.2). Do not run `npm install` — there is no manifest.
2. **Start the canonical dev server:**
   ```bash
   node local-server/server.js
   ```
   Background it (`nohup … &`), it prints `http://localhost:8080` (IP line is for LAN
   classmates). Port comes from `PORT` env, default 8080. No lock files to check (no package manager).
3. **Health checks:**
   - `curl http://localhost:8080/health` → `Azariometriya local rooms: ok`
   - `curl -o /dev/null -w '%{http_code}' http://localhost:8080/` → 200; same for each `js/*.js`, `css/style.css`.
4. **Primary user flow (rooms sync), exercised end-to-end with a raw-socket WebSocket client:**
   - Host: `GET /room/<CODE>?create=1` Upgrade: websocket → `welcome {count:0}`.
   - Guest: `GET /room/<CODE>` → `welcome {count:1}`; both sides get `peers` broadcasts.
   - Host sends `{type:"scene", v:3, spec:{...}, points:[...], secIds:[]}` → guest receives `{kind:"scene", scene:{...}}`.
   - Room code regex: `^\/room\/([A-HJ-NP-Z2-9]{12})$` — alphabet excludes I, O, 0, 1.
   - Pitfalls hit during onboarding: (a) client→server frames must be masked (mask bit in
     frame header), the server drops the connection otherwise; (b) `peers` broadcasts race
     with `welcome`/`scene` — filter by `kind`; (c) reuse of a live room code gets `409
     Conflict`, an unknown code without `create=1` gets `404`.
5. **Syntax gate (substitute for lint/typecheck/tests):** `node --check` on all of
   `js/*.js`, `worker.js`, `local-server/server.js`.

## Env vars / secrets

None required. Optional: `PORT`, `MAX_CLIENTS` for the local server. No `.env.example` in repo.

## Definition of done used

`/health` ok + static assets 200 + `node --check` clean on all JS + room create/join/scene-sync
flow passing (`ROOM_FLOW_OK`) + sandbox snapshot captured.
