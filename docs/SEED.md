# Seed data (compulsory)

## Where demo data comes from

All demo and sample data comes from `backend/src/scripts/seed.ts`. The screens load it from the backend API. Never hard-code lists,
cards, tables, charts, users or amounts in the frontend. `src/data/` is only for UI configuration.

## Completeness check (no blank screens)

Before finishing, walk every route and every role panel and confirm the seed fills each thing the screen shows:
1. Every page, tab, table, dropdown, filter option and detail view has seeded records behind it.
2. Every status, type or category value in the schema enums appears in at least one record.
3. Every role's panel has data. Dashboard totals and charts are computed from seeded records spread over the last 90 days.
4. Every field a screen renders is filled. No `null` or `undefined` reaches the JSX.
5. Lists with pagination have more records than one page.
6. Seed order: settings and categories, then users, then accounts, then records that reference them.

## Rules

- Exactly one seed file: `backend/src/scripts/seed.ts`. No `seed*.ts` siblings.
- Additive or upsert only. Never `deleteMany`, `deleteOne`, `remove`, and never `insertMany` for demo users.
- One demo user per role. The seed sets `isDemo: true`, a plain `demoPassword` and `password: bcrypt.hashSync(demoPassword, 10)` (bcryptjs).
- Upsert with `findOneAndUpdate({ role, isDemo: true }, { $set }, { upsert: true, new: true })` (Mongoose 8).
- Keep the demo users in an array named `demoUsers` with literal `role`, `email` and `demoPassword` strings.
- Keep the runner block at the bottom of the file unchanged.
- Dev-only `GET /api/auth/demo-credentials` (403 in production).

## How seeding runs

- Local: `npm run seed --prefix backend` (needs `MONGODB_URI` and `DB_NAME` in `backend/.env`).
- Lambda preview: CodeBuild runs the seed once after the build (120 s limit), then the seed file is deleted from the repository.
  Copy the demo accounts into the table in `CLAUDE.md` when you write the seed.
