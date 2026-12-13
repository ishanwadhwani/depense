# Depense 💸

A simple and intuitive expense tracker for individuals and groups.

- **Frontend:** Next.js + Tailwind
- **Backend:** Express.js + Prisma + PostgreSQL
- **Features:**
  - Track personal expenses
  - Create groups & add shared expenses
  - Balance settlements with simplified debts
  - Record manual payments between users

## Development

Both apps use **pnpm 10.15** (pinned via `packageManager`). Do not use npm.

### Frontend
Copy `frontend/.env.example` to `frontend/.env.local` (sets `BACKEND_URL`).
The browser only talks to the frontend: `/api/*` is proxied to the backend,
and login is an httpOnly cookie (no tokens in localStorage).
```bash
cd frontend
pnpm install
pnpm dev                     # http://localhost:3000
```

### Backend
Requires PostgreSQL. Copy `backend/.env.example` to `backend/.env` and fill in
`DATABASE_URL` and `JWT_SECRET` (32+ random characters; the server refuses to
start without it). Money is stored as whole paise in the database.
```bash
cd backend
pnpm install
pnpm prisma migrate deploy   # apply migrations
pnpm dev                     # http://localhost:4000
```

## Tests

Every push to `main` runs all checks first (`.githooks/pre-push`), and GitHub
Actions runs them on pull requests to `main` (`.github/workflows/ci.yml`).
Turn the hook on once per clone:
```bash
git config core.hooksPath .githooks
```

**Backend** tests use their own database, never the real one. Create an empty
database whose name contains `test`, copy `backend/.env.test.example` to
`backend/.env.test` and point `DATABASE_URL` at it. The tests wipe it on every run.
```bash
cd backend
pnpm typecheck
pnpm test
```

**Frontend** tests cover the money maths, the main components and the house
style for copy. That last test fails on em dashes, contractions ("don't"),
emoji and stock phrases like "seamless" anywhere in the UI text.
```bash
cd frontend
pnpm typecheck
pnpm lint
pnpm test
```
