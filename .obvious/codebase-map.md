# Codebase map — YNPN «Азариометрия»

Depth cap 2. Single table; responsibilities sourced from README «Как устроено» and file headers.

| Path | What it is |
| --- | --- |
| `index.html` | App shell: markup, panels, trace-method step player, hologram overlay. Loads PeerJS (legacy, unused). |
| `css/style.css` | Styling and responsive layout. |
| `js/vec.js` | Vector math, number parsing, fractions and √-roots ("pretty" values). |
| `js/figures.js` | Solids, parametric solids, convex hull from vertex list, task library. |
| `js/section.js` | Cross-sections, plane trace, trace-method step generation. |
| `js/render.js` | Canvas 2D scene rendering and object picking (own 3D engine). |
| `js/app.js` | App state, UI wiring, events, scene sync client logic. |
| `js/holo.js` | Hologram mode (4/3/1 projections) and projection calibration. |
| `js/room.js` | Rooms WebSocket client: reconnect, throttling (protocol v: 3). |
| `js/qr.js` | QR-code generator for room join links. |
| `js/undo.js` | Undo support for edits. |
| `worker.js` | Production rooms relay: WebSocket + Durable Object `RoomServer` (SQLite-backed class), 8-device cap. Deployed via `wrangler.toml` to `ynpn-sync`. |
| `wrangler.toml` | Cloudflare Worker config: `ynpn-sync`, Durable Object binding `ROOMS`, migration `v1`. |
| `assets/` | Logo, favicons, app icons (SVG/PNG). |
| `local-server/` | Offline classroom alternative: `server.js` — zero-dependency Node HTTP + raw-WebSocket server that serves the site and relays rooms (40 devices, `PORT`/`MAX_CLIENTS` env); `start.bat` for Windows. Not served by itself; needs Node 18+. |
