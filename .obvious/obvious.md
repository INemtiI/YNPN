# YNPN — «Азариометрия» (INemtiI/YNPN)

Educational stereometry web app (Russian): builds polyhedron cross-sections from three
points, walks through the trace method step by step, and renders a pseudo-hologram
(Pepper's pyramid). Vanilla JS, zero dependencies, zero build step. Rooms (multi-device
scene sync over WebSocket) run on a Cloudflare Worker with Durable Objects in production,
or on the bundled Node server (`local-server/server.js`) offline in a classroom.

## Stack

- **Language/runtime:** plain JavaScript (ES5-compatible style), Node.js 18+ for the local rooms server; Node 20 present in sandbox
- **Frameworks:** none — hand-rolled 3D engine on Canvas 2D (no three.js), no bundler, no package.json
- **Services:** rooms relay = Cloudflare Worker + Durable Object `RoomServer` (`worker.js`, `wrangler.toml`, prod); locally the bundled Node server serves both the site and the rooms WebSocket
- **Database:** none (Durable Object holds last scene per room in memory; room dies with last client)
- **Env vars:** none required. Optional for local server: `PORT` (default 8080), `MAX_CLIENTS` (default 40)

## Commands

```bash
# Run local dev (serves the site AND rooms WebSocket on one port):
node local-server/server.js            # → http://localhost:8080
# Windows-only convenience wrapper: local-server/start.bat

# Alternative static-only serving (rooms/QR won't work over plain file://):
python -m http.server 8000

# Cloudflare Worker (prod rooms relay) — deploy only, not needed for local dev:
# wrangler (via wrangler.toml); no deploy was exercised during onboarding TODO(confirm)
```

- Health check: `curl http://localhost:8080/health` → `Azariometriya local rooms: ok`
- Parse the actual port from server startup output (`http://localhost:8080` line).

## Local verification

1. Start `node local-server/server.js` in the background.
2. `curl /health` → ok; `curl /` and each `js/*.js` asset → 200.
3. `node --check` on every file in `js/`, plus `worker.js` and `local-server/server.js` — all parse.
4. Primary flow (verified end-to-end during onboarding): open a room WebSocket
   `/room/<12-char code>?create=1` as host (code alphabet excludes I/O/0/1), join as a
   second client on `/room/<code>`, both receive `welcome` + `peers` counts; host sends a
   `{type:"scene", v:3, ...}` message and the guest receives `{kind:"scene"}` broadcast.
   Client→server frames MUST be masked (standard WebSocket requirement).
5. There are no lint/typecheck/test suites — `node --check` plus the room flow is the whole verification story.

## Codebase map

See [codebase-map.md](codebase-map.md).

## Snapshot

- Sandbox snapshot captured after a verified healthy local-dev run.
- Snapshot ID: `9d8ih82u68e94ooi01tm:default` (built 2026-12-13T14:51:06.371Z)
- Snapshot state: repo at `f9eb0ff`, local rooms server running on port 8080.

## Gotchas

- No `.gitignore` in the repo; `.obvious/` must be added to tracking carefully (or a `.gitignore` introduced) TODO(confirm with owner).
- Room codes: 12 chars from an alphabet without `I O 0 1`; regex `^\/room\/([A-HJ-NP-Z2-9]{12})$`.
- Room exists only while ≥1 client is connected; scene is wiped when the last client leaves. Max 8 devices in prod worker; 40 in local server (env-tunable).
- Scene messages are versioned (`v: 3`) and validated server-side: ≤64 KB, ≤500 points, requires `spec`, `points`, `secIds`.
- `index.html` still loads PeerJS — legacy leftover, unused (per README «Ограничения»).
- The local server refuses to serve paths under `local-server/` and hidden dirs (`.git` etc.).

## Validation Summary

- **dev_stack_healthy: true** — local rooms server started from `node local-server/server.js`, port 8080 parsed from startup output.
- **Health:** `GET /health` → `Azariometriya local rooms: ok`; `/`, all `js/*.js`, `css/style.css` → HTTP 200.
- **Syntax:** `node --check` clean on `js/` (9 files), `worker.js`, `local-server/server.js`.
- **Primary flow evidence:** raw-socket WebSocket client created room `?create=1` (welcome, count 0), second client joined (welcome, count 1; peers 2 on both), host broadcast `{type:"scene",v:3,…}` and guest received `{kind:"scene"}` — `ROOM_FLOW_OK`, exit 0. Test client preserved at `/tmp/ynpn-ws-test3.js` in the snapshot.
- **Lint/typecheck/tests:** none exist in the repo (no package.json) — `node --check` + room flow is the verification story; noted as an explicit omission, not a blocker.
- **Snapshot:** `9d8ih82u68e94ooi01tm:default` at 2026-12-13T14:51:06.371Z.
