# CLAUDE.md

Instructions for AI assistants and developers working on this project. This file is the single
place for the **route map** and the **demo credentials**. Keep it current whenever routes, roles or
the seed data change. Details live in `docs/`.

**Product:** Reservoir, a Treasury & Cash Flow Management system with built-in AI (auto-categorise, smart forecast,
shortfall alerts, unusual-payment detection). Single business, not multi-tenant.

## Stack and layout

- Frontend at the repo root: React 19, TypeScript, Vite 5, Tailwind 3, React Router 7, axios, recharts. Code in `src/`.
- Backend in `backend/`: Node, Express 4, TypeScript (CommonJS), Mongoose 8, MongoDB. Code in `backend/src/`.
- The two sides never import each other. They talk over HTTP only. Frontend axios uses `baseURL ''`
  and full `/api/...` paths (Vite proxies `/api` to port 5000 in development).
- The backend runs on AWS Lambda in preview. Read `docs/LAMBDA.md` before adding any library or feature.
- AI logic lives in `backend/src/services/ai/` (`categorize.ts`, `forecast.ts`, `alerts.ts`, `anomalies.ts`). It is rule and statistics based,
  needs no external API key, and runs inside the request (no cron, no queues).

## Commands

```
npm install                                  # frontend
npm install --prefix backend                 # backend
npm run dev                                  # frontend dev server
npx tsc --noEmit && npm run build            # frontend check + build
npm run dev --prefix backend                 # backend dev server (port 5000)
npm run typecheck --prefix backend && npm run build --prefix backend
```

Local run needs `MONGODB_URI`, `DB_NAME`, `JWT_SECRET`, `JWT_REFRESH_SECRET` in the environment or `backend/.env`
(the template `.env` only holds `PORT` and `NODE_ENV`). Do not run `npm run seed` to verify work; seeding is checked by reading the code.

## Rules

Backend
- `backend/src/app.ts` builds and default-exports the Express app and never calls `listen()`. `server.ts` starts it.
- All API routes live under `/api`. Every router is imported and mounted in `app.ts`, before the 404 handler and `errorHandler`.
- Success: `{ success: true, data, message? }`. Error: `{ success: false, message, statusCode }`. Lists use `data: { items, pagination }`.
- Auth is database-based with bcryptjs hashes and JWT. Roles are checked in backend middleware (401 no/expired token, 403 wrong role).
- Env names are fixed: `MONGODB_URI`, `DB_NAME`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `PORT`, `NODE_ENV`. Never put users or passwords in `.env`.
- `mongoose.connect` is called only in `config/database.ts`. No transactions (standalone MongoDB).
- No Swagger/OpenAPI packages. No hand-written types in backend files (use `bag()` from `utils/http.ts` for objects built step by step).
- Account balance is never stored: it is `openingBalance + inflows - outflows`, computed from transactions (`utils/balances.ts`).
- Paying a payment creates its outflow transaction. Payments need an admin approval and the creator can never approve their own.

Frontend
- TypeScript only (`.tsx` when there is JSX, else `.ts`). One `BrowserRouter`, in `App.tsx`.
- Components never call axios. All calls go through `src/services/`.
- Full-stack projects: no hard-coded or mock business data in the frontend. Every record shown on screen comes from the backend
  API, and the records come from `backend/src/scripts/seed.ts`.
- Token in `localStorage` key `authToken`, user in `auth_user`.
- Design: warm paper background, ink-teal primary, mint (inflow), coral (outflow), amber (AI). Instrument Sans for text,
  JetBrains Mono (`.num`) for every amount. Slim icon rail plus top command bar. Do not reuse another project's look.

## Seed data (compulsory)

Every full-stack project ships seed data in exactly one file, `backend/src/scripts/seed.ts`.
Rules and a tested example are in `docs/SEED.md`. Seeded data must show on screen on first run, loaded from the API.
The seed has: 11 categories, 3 demo users, 4 bank accounts, about 230 transactions over roughly 6 months (recurring salary, rent,
retainer, GST, utilities, software and weekly freight so the AI has patterns), 13 payments covering every status, 8 forecast items,
and 10 starting category rules. It plants a projected cash dip, one duplicate pair, one oversized payment and one new payee so every AI
feature has something to show.

## Panels and routes

One user type needs a panel here: Business staff. Roles only decide which menu items and routes they see inside `/admin`.

| User type | Roles | Login | Home |
|---|---|---|---|
| Public site | none | n/a | `/` |
| Business staff | `admin`, `treasurer`, `viewer` | `/admin/login` (shared) | `/admin` |

Staff routes (all under `/admin`): `/admin` Dashboard, `/admin/accounts`, `/admin/transactions`, `/admin/forecast`,
`/admin/payments`, `/admin/reports` (all roles) and `/admin/users` (`admin` only).

| Role | Can do |
|---|---|
| `admin` | Everything. Approves or rejects payments (never their own). Manages users and the safety line |
| `treasurer` | Manages accounts, transactions, forecast items and payments. Marks approved payments as paid. Cannot approve |
| `viewer` | Read-only |

The staff routes have no visible link in the public UI; they are opened by direct URL.
API prefixes: `/api/auth/*` (login, me, demo-credentials) and `/api/admin/*` (dashboard, accounts, categories, transactions,
forecast, payments, reports, users, settings, ai), each behind `requireRole`.

## Demo credentials

Demo accounts only (`isDemo: true`), never real people. This table mirrors `backend/src/scripts/seed.ts`
and must be updated in the same change as the seed. The seed file is removed from the repository after
it has run once on a preview build, so this table is the lasting record. Do not put these values in
`HANDOVER.md`, frontend source or `.env`.

| Role | Login route | Email | Password |
|---|---|---|---|
| admin | `/admin/login` | admin@reservoir.demo | Admin@12345 |
| treasurer | `/admin/login` | treasurer@reservoir.demo | Treasurer@12345 |
| viewer | `/admin/login` | viewer@reservoir.demo | Viewer@12345 |

## Docs

- `docs/README.md` index
- `docs/ROUTES.md` panels, guards, login rules
- `docs/SEED.md` seed rules and demo users
- `docs/LAMBDA.md` Lambda limits and library choices

## Languages
- English (default), Spanish (`es`), Portuguese Brazil (`pt-BR`) and Arabic Morocco (`ar-MA`, right to left, `dir` set on `<html>`, Noto Sans Arabic font). Es, pt-BR and ar-MA texts are AI-translated; have a native speaker review them.
- The list lives in `src/config/locales.json`. Texts live in `src/locales/<code>/<file>.json`, key = `<file>.<path>`, used with `const { t } = useT()` from `src/lib/i18n.tsx` (`tr()` outside components). The choice is saved in localStorage (`app.language`) and a dropdown sits in the top bar and on the public pages.
- Every user-facing text is a key. When you add or change a text, update every folder in `src/locales/`, then run `node check-locales.mjs` (same files, keys and `{{placeholders}}` in all languages). Write the app name as `{{app_name}}`.
- Dates go through `src/lib/format.ts` (Intl, active language); rupee amounts keep Indian grouping. Use logical Tailwind classes (`ms-`, `pe-`, `start-`, `text-start`), never `left/right`.
- Messages that the API returns (including AI alert and anomaly text) are English and shown as they come; database content (category, payee, account names) is not translated.
