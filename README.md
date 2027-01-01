# Milan Textile — Inventory OS

Mobile-first inventory for **Milan Textile, GIDC Anand**: record incoming mesh purchases, outgoing sales, and corrections through a normal form or a conversational **Milan Copilot** (text or voice, English – India), with role-based login and an append-only audit trail.

All inventory quantities and rates are recorded in **metres (Mtr)** — `qtyMtr` in the API, `Mtr` in the UI, and Copilot understands `mtr / mtrs / meter / meters / metre / metres`.

```
┌──────────────────────────────────────────────────────────────────────┐
│  Incoming  300 Mtr   Nylon 250 mesh   ← Shree Ram Polymers           │
│  Outgoing  sold as 180 mesh  ──►  stock deducted from 150 mesh       │
└──────────────────────────────────────────────────────────────────────┘
```

## The source-mesh rule

A customer can be billed for **180 mesh** while the goods physically come from the mill's **150 mesh** lot. Every outgoing dispatch stores two meshes:

| Field | Meaning | Stock impact |
| --- | --- | --- |
| `soldAsMesh` | What the customer is billed for / what the invoice says | **None** |
| `sourceMesh` | The mesh lot that physically leaves the godown | **Deducted** (or restored on correction/void) |

- `isSubstitution = sourceMesh !== soldAsMesh`.
- The stock check, deduction, correction delta and void restore all run against **material + `sourceMesh`** on the server.
- The outgoing form shows the live impact before saving, offers in-stock alternatives when an exact mesh is short (never silently swaps), and marks substitutions in lists and detail sheets.
- Copilot drafts a substitution from phrases like *“Sold 80 Mtr Nylon 150 mesh as 180 mesh to Kiran Traders at 310 per Mtr”*, shows exactly which mesh will move, and saves only after **Confirm & save**.

## Features

- **Dashboard** — stock on hand, today's incoming/outgoing, monthly substitution volume, low-stock and out-of-stock alerts, top customers, recent activity.
- **Stock on hand** — every material × mesh specification with on-hand Mtr, purchase-weighted average rate (`₹/Mtr`), value, reorder level (editable inline), and a movement ledger per spec.
- **Incoming (GRN-YYYY-NNNN)** — supplier, material, mesh 40–600, quantity Mtr, rate per Mtr, invoice, date, notes; post, correct with before/after diff and reason, or void (blocked if that stock has since been sold).
- **Outgoing (DSP-YYYY-NNNN)** — customer, material, sold-as mesh, source mesh, quantity Mtr, rate per Mtr, invoice, date, notes; same correction/void rules.
- **Suppliers & Customers** — auto-created from Copilot entries, with totals and history.
- **Milan Copilot** — deterministic natural-language + voice interface (Web Speech API, `en-IN`) to record receipts and dispatches, correct or void entries, and answer stock questions. Drafts stay pending until confirmed; nothing is saved on a partial command.
- **Audit trail** (admin) — append-only log of sign-ins, failed logins, throttling, stock/document changes, corrections, voids, party creation, reorder changes, password changes and Copilot confirmations, with JSON before/after snapshots, reasons and source (`manual`, `assistant_text`, `assistant_voice`, `web`).
- **Settings** — change password, team accounts (admin), demo data notes.
- **Search** — `Ctrl+K` command palette over stock, receipts, dispatches, suppliers and customers.
- **Security** — scrypt password hashes, opaque session tokens stored only as SHA-256 hashes, `HttpOnly; SameSite=Lax` cookie (`Secure` behind HTTPS), login throttling (5 failed attempts / 10 minutes), CSRF guard (`X-Requested-With` + same-origin check), CSP and security headers.

## Demo accounts

With demo data enabled (`SEED_DEMO=true`, the default on a fresh database):

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@milan.in` | `Milan@2027` |
| Operator (staff) | `staff@milan.in` | `Staff@2027` |

Operators can work inventory and use Copilot; the audit trail and team accounts are admin-only on both the client and the API. **Change these passwords before any real use.**

## Quick start

Requirements: Node.js **≥ 22.5** (developed on Node 26; uses the built-in `node:sqlite` module — no native build step).

```bash
npm install
npm run build
npm start          # http://localhost:8787  (production build + API)
```

Development with hot reload (API on :8787, Vite on http://127.0.0.1:5173):

```bash
npm run dev
```

Reset to a clean seeded database (stop the server first):

```bash
npm run db:reset
```

### Environment

Copy `.env.example` to `.env` as needed:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8787` | HTTP port |
| `HOST` | `0.0.0.0` | Bind host (`127.0.0.1` on a single-machine setup) |
| `DATABASE_PATH` | `./data/milan-textile.db` | SQLite file; point at persistent disk in production |
| `SEED_DEMO` | `true` | Seed demo stock, parties, documents and accounts on an empty DB |
| `NODE_ENV` | — | `production` serves the built `dist/` from the same server |

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | API + Vite dev server together |
| `npm run build` | Type-check (`tsc --noEmit`) and build the SPA into `dist/` |
| `npm start` | Serve API + `dist/` in production mode |
| `npm run typecheck` | TypeScript only |
| `npm test` | 33 unit/API tests (`node --test` + `tsx`): stock rules, corrections, voids, parser, assistant state machine, HTTP contract |
| `npm run db:reset` | Delete and re-seed the SQLite database |
| `npm run e2e` | Browser smoke test (19 checks) with `playwright-core` driving system Chrome/Edge; needs a built, running server |

### End-to-end browser test

```bash
npm run build && npm start          # terminal 1 (fresh DB recommended: npm run db:reset)
npm run e2e                         # terminal 2
```

Override `BASE_URL`, `CHROME_PATH`, or set `E2E_KEEP=1` to keep screenshots. The suite runs the real UI at 390×844 and 1440×900: mobile login, substitution dispatch through the form, Copilot receipt → correction → substitution sale → stock question with confirmation, mobile drawer, stock and audit detail sheets, desktop search palette, staff role guard and settings.

## Milan Copilot

Open **Milan Copilot** from the sidebar or the centre mic button on mobile. Type or tap the mic; everything is parsed locally by a deterministic parser and state machine — no external AI service or API key is involved.

Try:

- `Received 300 Mtr Nylon 150 mesh from Shree Ram Polymers at 205 per Mtr, invoice SRP-9010`
- `Sold 80 Mtr Nylon 150 mesh as 180 mesh to Kiran Traders at 310 per Mtr`
- `Correct the last receipt: quantity 280 Mtr because the supplier invoice said 280`
- `Correct the last dispatch: quantity 60 Mtr because the customer returned 20 Mtr`
- `Void GRN-2027-0002 because the lot was rejected`
- `How much Nylon 150 mesh do we have?` / `What is low on stock?` / `Show Polyester`

How it behaves:

1. Each message updates a server-side session (`assistant_sessions`). Missing or ambiguous details are asked for, or listed as issues on the draft.
2. A draft card shows the parsed fields, stock impact, source alternatives (when the exact mesh is short), and warnings. **Nothing is written until “Confirm & save”.**
3. Follow-up messages such as `qty 70 Mtr`, `rate 315`, `sold as 200 mesh`, `from 150 mesh`, `customer is Shah Filtration`, `invoice INV-2054` edit the pending draft. `Cancel draft` discards it.
4. On confirmation the same core inventory functions used by the forms run inside a transaction; insufficient stock returns an error and leaves the draft pending. Confirmed Copilot actions log an extra `assistant.*_confirmed` audit event.
5. If voice was used at any point for a draft, the saved documents are marked `assistant_voice`; otherwise `assistant_text`. Party names not yet on file are created automatically and audited.

Voice input uses the browser Web Speech API (`en-IN`, one utterance at a time, interim transcript shown). It needs microphone permission and a secure context — `https://` or `localhost`. Chrome/Edge currently provide the best support. When speech recognition is unavailable the mic button explains that and typing still works.

## Architecture

```
React 19 + Vite 6 + TypeScript SPA (src/)
        │  fetch /api, cookie session, X-Requested-With: milan-web
        ▼
Node + Express 4 API (server/app.ts)
  ├─ auth.ts        scrypt passwords, sessions, throttling
  ├─ inventory.ts   transactional stock, receipts, dispatches, corrections, voids
  ├─ reports.ts     dashboard, search, parties
  ├─ audit.ts       append-only audit log
  └─ assistant/     parse.ts (deterministic NLP), engine.ts (draft state machine), preview.ts
        │
        ▼
SQLite via node:sqlite  (data/milan-textile.db, WAL mode)
```

- **Stock** lives in `stock(material, mesh, qty_mtr, reorder_level_mtr)`; every change also writes a row to `stock_movements`.
- **Receipts/dispatches** keep their status (`posted` / `void`), source, and full audit snapshots. Average purchase rate is purchase-weighted over posted receipts.
- **Schema** is created/migrated by `server/db.ts` on start. Databases from the earlier kilogram-based build have their unit columns renamed in place (`qty_kg` → `qty_mtr`, `rate_per_kg` → `rate_per_mtr`) so existing numeric values are read as metres.
- **Frontend** pages live in `src/pages/`; styling is split across `src/styles/*.css`; API and auth helpers in `src/lib/`. Design language: warm paper/ink/blue/lime palette, Instrument Sans + Instrument Serif italic + JetBrains Mono, dark sidebar, bottom mobile navigation with a centre voice button.

### API summary

All responses are JSON. Mutating requests require the session cookie, same-origin, and the `X-Requested-With: milan-web` header.

| Method & path | Notes |
| --- | --- |
| `GET /api/health` | Liveness |
| `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password` | Session lifecycle |
| `GET /api/dashboard`, `GET /api/search?q=` | Read models |
| `GET /api/stock`, `GET /api/stock/movements`, `PATCH /api/stock/reorder` | Stock specs, ledger, reorder level |
| `GET/POST /api/receipts`, `PATCH /api/receipts/:id`, `POST /api/receipts/:id/void` | Incoming |
| `GET/POST /api/dispatches`, `PATCH /api/dispatches/:id`, `POST /api/dispatches/:id/void` | Outgoing (source-mesh enforced) |
| `GET/POST /api/suppliers`, `PATCH /api/suppliers/:id`, `GET/POST /api/customers`, `PATCH /api/customers/:id` | Parties |
| `GET /api/audit` (admin); `GET/POST /api/users`, `PATCH /api/users/:id`, `POST /api/users/:id/reset-password` (admin) | Governance |
| `GET /api/assistant/current`, `POST /api/assistant/message`, `POST /api/assistant/confirm`, `POST /api/assistant/cancel`, `POST /api/assistant/reset` | Copilot |

See `shared/types.ts` for payload shapes and `tests/api.test.ts` for request/response examples.

## Deployment

SQLite needs a **persistent disk**. The simplest permanent option is a small VPS or any container host with a volume mounted at `/data`:

```bash
docker build -t milan-textile .
docker run -d --name milan-textile \
  -p 8787:8787 \
  -v milan-textile-data:/data \
  -e SEED_DEMO=true \
  milan-textile
```

The image sets `NODE_ENV=production`, `HOST=0.0.0.0` and `DATABASE_PATH=/data/milan-textile.db`. Put it behind a TLS-terminating reverse proxy (Caddy, Nginx, Traefik, a cloud load balancer). The app trusts one proxy hop (`trust proxy = 1`), reads `X-Forwarded-Proto`/`X-Forwarded-For` and marks the session cookie `Secure` for HTTPS requests.

Serverless platforms with an ephemeral filesystem (default Vercel/Netlify functions) are **not** suitable without swapping SQLite for a hosted database. For a quick temporary demo from a laptop, any HTTPS tunnel to port 8787 works:

```bash
cloudflared tunnel --url http://localhost:8787
```

Back up the database by copying `data/milan-textile.db` (plus `-wal`/`-shm` while running, or use `sqlite3 ... ".backup"`). Before going live: change the demo passwords, disable or replace demo data (`SEED_DEMO=false` and start from an empty database), and keep the database file off public web roots.

## Project layout

```
server/            Express API, SQLite schema, inventory, auth, audit, assistant engine
shared/types.ts    Types shared by browser and server
src/               React SPA (pages, components, lib, styles)
tests/             node:test suites (core rules, parser, assistant, HTTP API)
scripts/           e2e.mjs (browser smoke), reset-db.ts
public/            Static assets
```

## License

MIT — see [LICENSE](LICENSE).
