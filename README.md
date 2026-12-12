# AKTU Study Hub

Production-ready educational SaaS platform for Dr. A.P.J. Abdul Kalam Technical University (AKTU) B.Tech students — combining structured academic resources (Unit Notes, PYQs, Short Notes, Important Questions), Razorpay + Manual UPI access verification, private signed document delivery, and Google Gemini AI exam summarization.

---

## Architecture Overview

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Light/Dark theme support
- **Backend**: Next.js Route Handlers (`src/app/api/*`), Zod validation (`src/lib/validations.ts`), Modular Services (`src/services/*`)
- **Database**: PostgreSQL + Prisma ORM (`prisma/schema.prisma`, 20 normalized tables)
- **Authentication**: Database-backed opaque sessions (`sessions` table) stored in HTTP-only `SameSite=Lax` cookies, bcryptjs (12 rounds), server-side RBAC (`STUDENT` / `ADMIN`), CSRF origin validation, sliding-window rate limiting
- **Private Storage**: Supabase private storage bucket (`@supabase/supabase-js`) with short-lived signed URLs, plus an HMAC-SHA256 local private storage fallback (`.private-storage/`, outside `/public`) for local development
- **Payments**: Razorpay Orders API + HMAC-SHA256 signature verification + idempotent webhook handler (`POST /api/payments/webhook`) + Manual UPI proof upload & admin review workflow
- **AI Summarizer**: Server-side Google Gemini API (`GEMINI_API_KEY`) with 7 AKTU exam modes, atomic `Serializable` free-attempt reservation (4 free summaries; failed calls never consume attempts), token & cost tracking

---

## Local Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Fill in `DATABASE_URL` (PostgreSQL connection string), `AUTH_SECRET`, `FILE_SIGNING_SECRET`, `GEMINI_API_KEY`, and optionally `RAZORPAY_*` and `SUPABASE_*`.

3. **Generate Prisma Client & Run Database Migrations**:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

4. **Seed Admin Account, Academic Hierarchy & Settings**:
   Set `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` in `.env`, then run:
   ```bash
   npm run db:seed
   ```
   > **Security Note**: Public admin registration is strictly disabled. Admin accounts are provisioned solely through `prisma/seed.ts` or controlled administrative scripts.

5. **Run Development Server**:
   ```bash
   npm run dev
   ```
   - Landing page: `http://localhost:3000`
   - Student Login / Register: `/login`, `/register`
   - Admin Login: `/admin/login`

---

## Deployment Instructions

### Option 1: Deploy Backend + Frontend + PostgreSQL on Render (1-Click Blueprint)

This repository includes [render.yaml](render.yaml) which provisions both the **Render Web Service** (`aktu-study-hub`) and **Render Managed PostgreSQL** (`aktu-study-hub-db`), and automatically runs Prisma migrations and database seeding on startup.

1. Push this repository to GitHub/GitLab.
2. In the **Render Dashboard**, click **New + → Blueprint** and connect your repository.
3. Render detects `render.yaml` and asks for the `sync: false` secrets:
   - `ADMIN_SEED_PASSWORD` (your admin login password)
   - `GEMINI_API_KEY` (server-side Gemini AI key)
   - Optional: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`
   - Optional: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (or attach a Render Persistent Disk and set `PRIVATE_STORAGE_DIR=/var/data`)
4. Click **Apply** — Render will build the app, run `npx prisma migrate deploy`, seed the admin account & AKTU curriculum, and expose your live URL with health checks at `/api/health`.

### Option 2: Vercel + Managed PostgreSQL + Supabase Storage

1. **Managed PostgreSQL** (Neon / Supabase / RDS):
   - Create a PostgreSQL database and copy the pooled & direct connection URL into `DATABASE_URL`.
   - Run `npx prisma migrate deploy` and `npm run db:seed` against the production database.

2. **Supabase Private Storage**:
   - Create a **private** bucket named `aktu-private-files` (do **not** make it public).
   - Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET` to Vercel Environment Variables.

3. **Razorpay Webhooks**:
   - In Razorpay Dashboard → Webhooks, register `https://your-domain.com/api/payments/webhook` for `payment.captured`.
   - Set `RAZORPAY_WEBHOOK_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `NEXT_PUBLIC_RAZORPAY_KEY_ID`.

4. **Deploy to Vercel**:
   - Connect repository to Vercel, configure all variables from `.env.example`, and deploy (`npm run build` automatically runs `prisma generate && next build`).

---

## Automated Tests

Run the full Vitest suite (PostgreSQL migration verification via PGlite + RBAC, payment verification, webhook idempotency, AI quota enforcement, concurrency safety, and signed file URL security):
```bash
npm test
```
