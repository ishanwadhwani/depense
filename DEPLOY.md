# Deploying Depense

Everything runs on free plans with no end date:

| Part | Where | Vercel project |
|---|---|---|
| Website (Next.js) | Vercel, https://depense-eight.vercel.app | `depense` |
| API (Express) | Vercel, https://depense-api.vercel.app | `depense-api` |
| Database (PostgreSQL) | Prisma Postgres, or Supabase | |

The browser only ever talks to the website. `frontend/middleware.ts` passes every
`/api/*` request on to the API and adds two headers: a shared secret
(`PROXY_SECRET`) and the visitor's IP. The API refuses any request without the
secret, so nobody can call it directly and get around the login limits.

## 1. Environment variables

All of these are set. The database is Prisma Postgres in Singapore, and the
API runs in Vercel's Singapore region (`sin1`, set in `backend/vercel.json`).

Set these in Vercel (Project > Settings > Environment Variables, or
`vercel env add NAME production` inside the folder). Use the Production
environment.

**`depense-api` (backend folder)**

| Name | Value |
|---|---|
| `DATABASE_URL` | Pooled connection string: host `pooled.db.prisma.io`, ending in `&pgbouncer=true` |
| `JWT_SECRET` | Long random string. Changing it logs everyone out. |
| `PROXY_SECRET` | Long random string, the same value as on `depense` |
| `ALLOWED_ORIGINS` | The website address: `https://depense-eight.vercel.app` |

Do not set `NODE_ENV` here. On Vercel it would stop the install from adding the
build tools that `prisma generate` needs. The login cookie is HTTPS-only on
Vercel anyway (the code checks `VERCEL=1`, which Vercel sets).

**`depense` (frontend folder)**

| Name | Value |
|---|---|
| `BACKEND_URL` | The API address: `https://depense-api.vercel.app` |
| `PROXY_SECRET` | The same value as on `depense-api` |

To make a random value: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`

After changing any variable, deploy again so it takes effect.

## 2. Database

### Option A: Prisma Postgres (recommended)

Free plan: 2 GB of storage and 200,000 queries a month, no end date. It sleeps
when nobody uses it and wakes up by itself on the next request.

1. Go to https://console.prisma.io and sign in with GitHub.
2. Create a project called `depense`, then create a Postgres database in it.
   Pick the region closest to your users. For India, choose Mumbai if it is
   listed, otherwise Singapore.
3. Open the database and choose **Connect**. Generate a connection string.
   It uses the host `db.prisma.io`: that is the **direct** string, for
   migrations. The **pooled** string for Vercel is the same with the host
   changed to `pooled.db.prisma.io` and `&pgbouncer=true` added at the end.
   Keep both private: they contain the password.
4. Create the tables. In PowerShell, from the `backend` folder:

   ```powershell
   $env:DATABASE_URL = "<direct connection string>&connect_timeout=60"
   $env:PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK = "1"
   pnpm prisma migrate deploy
   Remove-Item Env:DATABASE_URL, Env:PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK
   ```

   It should list the migrations it applied. The longer timeout helps when the
   connection is slow. Turning the lock off avoids a hang when an earlier
   attempt dropped while holding it; only do that when nobody else is
   migrating at the same time. Do not run the seed script here: it adds
   sample data.
5. In the backend folder, add the pooled string to Vercel:

   ```powershell
   vercel env add DATABASE_URL production
   ```

   Paste the string when it asks.
6. Put the API next to the database: set `regions` in `backend/vercel.json`
   to the same area as the database, for example Singapore (`sin1`) or
   Mumbai (`bom1`).
7. Deploy the API again: `vercel deploy --prod` in the backend folder.

### Option B: Supabase

Free plan: 500 MB per project, 2 projects. A project that gets no use for about
a week is paused. Your data stays, and you resume it from the dashboard with one
click.

1. Go to https://supabase.com/dashboard and create a project. Region: South
   Asia (Mumbai). Save the database password somewhere safe.
2. Click **Connect** at the top of the project, then choose **ORMs > Prisma**.
3. It shows two strings:
   - **Transaction pooler** (port 6543): this is `DATABASE_URL` in Vercel.
     Make sure it ends with `?pgbouncer=true&connection_limit=1`.
   - **Session pooler or direct** (port 5432): use this for migrations only.
4. Run the migrations with the port 5432 string, exactly as in step 4 above.
5. Add the port 6543 string to Vercel as `DATABASE_URL`, set `regions` in
   `backend/vercel.json` to Mumbai (`bom1`), and deploy the API again.

### Check that it works

Open https://depense-eight.vercel.app, sign up and create a group. If something fails, look at the
API logs: Vercel > `depense-api` > Logs, or `vercel logs` in the backend folder.

## 3. Deploying changes

From the command line, inside `backend` or `frontend`. The API needs Vercel
CLI 47.0.5 or newer (`npm i -g vercel@latest`; your global copy is 46):

```powershell
vercel deploy --prod
```

To deploy automatically on every push instead:

1. Add GitHub as a login method for your Vercel account first (Account
   Settings > Authentication > Login Connections). Without it, Vercel cannot
   link the repository.
2. Connect the repository in each project (Settings > Git) and set:

   - Root Directory: `backend` for `depense-api`, `frontend` for `depense`
   - Production Branch: `main`

Pushes to `main` then go live, and pushes to other branches get preview links
that only you can open. Merge `dev` into `main` through a pull request so CI
runs first.

## 4. Limits to keep in mind

- Vercel Hobby is for personal, non-commercial use. If Depense ever charges
  money, move to Vercel Pro.
- If Vercel usage goes over the free amount, that feature pauses until the
  next 30-day period. You are never billed on Hobby.
- The login attempt limits count per running copy of the API. Vercel may run
  a few copies at once, so the real limit is a little looser than the number
  in the code.
