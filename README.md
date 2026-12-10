# FitTrack: private fitness & diet tracker

A small, self-hosted workout and nutrition tracker for a handful of friends.
Built with Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, Drizzle ORM, and Neon PostgreSQL.

**Features:** Push/Pull/Legs templates and a weekly split. Live workout logging with autosave, a rest timer, history, and PRs. A food diary with search over 61 starter foods (Indian and international), custom foods, saved meals, and quick add. Water, steps, and daily habits. Weight, measurements, and progress photos, with charts. Each user's data is separate.

---

## 1. Requirements

- Node.js 20.9+ (22 or newer recommended)
- A free [Neon](https://neon.tech) Postgres database

## 2. Neon database setup

1. Create a project at <https://console.neon.tech>. The free tier is plenty.
2. Open **Connect** and copy the **pooled** connection string. Its host contains `-pooler`, for example:
   `postgresql://neondb_owner:xxxx@ep-cool-name-123456-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`
3. Put it in `DATABASE_URL` (see below).

## 3. Environment variables

Copy the example file and fill it in:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | Neon pooled connection string |
| `APP_USERS_JSON` | yes | The people allowed to log in (see below) |
| `SESSION_SECRET` | yes | ≥ 32 random characters for signing session cookies. Generate one with `openssl rand -base64 48` |
| `BLOB_READ_WRITE_TOKEN` | production | Vercel Blob token for progress photos. Without it, photos are saved to `./.data/uploads`, which only works locally |
| `DEFAULT_TIMEZONE` | no | Fallback timezone before the browser reports one (default `UTC`), e.g. `Asia/Kolkata` |

```env
APP_USERS_JSON='[{"username":"user1","password":"password1","name":"User One"},{"username":"user2","password":"password2","name":"User Two"}]'
```

## 4. Install, migrate, run

```bash
npm install
npm run db:setup   # applies migrations + seeds the shared starter food database
npm run dev        # http://localhost:3000
```

Other database commands:

| Command | What it does |
|---|---|
| `npm run db:migrate` | Apply pending migrations in `./drizzle` |
| `npm run db:seed` | Insert any missing starter foods (safe to re-run; never overwrites your edits) |
| `npm run db:generate` | After changing `lib/db/schema.ts`, generate a new migration |
| `npm run db:studio` | Browse the database in Drizzle Studio |

Each user gets default Push/Pull/Legs templates and a Mon–Sat PPL split on their **first login**.

## 5. Adding or removing users

Users are defined only in `APP_USERS_JSON`. There is no sign-up page.

- **Add a user:** append `{"username":"sam","password":"a-strong-password","name":"Sam"}` to the array, then restart or redeploy. Their data is created on first login.
- **Change a password:** edit it in the JSON. Existing sessions for that user are invalidated automatically.
- **Remove access:** delete the entry. They're logged out immediately, but their data stays in the database. To delete the data too, delete their row from the `users` table; all their data is removed by cascade.

Usernames are case-insensitive. Passwords are never stored in the database.

## 6. Deploying to Vercel

1. Push the repo to GitHub and import it at <https://vercel.com/new>.
2. In **Settings → Environment Variables**, add `DATABASE_URL`, `APP_USERS_JSON`, `SESSION_SECRET`, and optionally `DEFAULT_TIMEZONE`.
3. For photos: **Storage → Create → Blob**, choose **Private** access, and connect it to the project. This adds `BLOB_READ_WRITE_TOKEN`.
4. Run migrations against the production database once, from your machine:
   ```bash
   DATABASE_URL="<neon pooled url>" npm run db:setup
   ```
5. Deploy. Session cookies are `Secure` automatically in production.

The app also runs on any Node host: `npm run build && npm start`. There, local photo storage works as long as the `.data/` directory persists.

## 7. How it works

- **Auth:** credentials are checked against `APP_USERS_JSON` with a constant-time comparison. On success, an HMAC-SHA256-signed session token is set as an `HttpOnly`, `SameSite=Lax` cookie (also `Secure` in production). `proxy.ts` only redirects visitors without a cookie. Every page, Server Action, and API route re-verifies the signature and derives the user ID from the session (`lib/auth/index.ts`). Client-supplied IDs are never trusted for ownership.
- **Rate limiting:** 5 failed logins per username+IP and 20 per IP, per 15 minutes. It's kept in memory, so it resets on redeploy, which is fine for a few users.
- **Dates:** the browser's timezone is stored in a `tz` cookie, and every "daily" record is keyed by the user's local date (`YYYY-MM-DD`), so late-night meals never land on the wrong day.
- **Nutrition:** foods store values per reference serving (e.g. per 100 g or per piece), plus an optional household unit (e.g. "medium banana = 118 g"). Diary entries store a nutrition **snapshot**, so editing a food never changes past logs. Each entry is labelled Reference, Custom, Manual, Saved meal, or Edited, so approximate database values stay distinct from your own corrections.
- **Starter food values** are approximate and come from USDA FoodData Central and IFCT 2017. Home-cooked dishes are marked "Recipe-dependent estimate". Everything is editable. Starter foods are shared, so an edit applies for every user.
- **Workouts** are saved to the database as you type (debounced), so a refresh or closed tab never loses an active session. The rest timer survives refreshes too.
- **AI food recognition** isn't enabled. The hook point and the intended confirm-before-save flow are documented in `lib/ai/food-recognition.ts`. Entries already support an `ai_estimate` source and badge.

## Project structure

```
app/(app)/        protected pages: dashboard, workout, diet, progress, profile
app/login/        login page
app/api/photos/   ownership-checked photo serving
components/       layout, dashboard, workout, diet, progress, shared, ui (shadcn)
lib/auth/         env users, signed sessions, rate limiting, login/logout actions
lib/db/           Drizzle schema, client, starter foods, per-user defaults
lib/data/         server-only read queries (always scoped by user ID)
lib/actions/      Server Actions (validated with Zod, scoped by session user)
lib/validations/  Zod schemas
drizzle/          SQL migrations
scripts/          migrate + seed
```
