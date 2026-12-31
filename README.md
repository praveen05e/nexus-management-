# NEXUS ID & TEAM MANAGEMENT SYSTEM

A production-ready Next.js (App Router) + TypeScript + Supabase + Google Sheets application for managing Nexus Leaders, immutable staking plans (`SWP`, `BVS`, `BVS-FD`), and per-Leader Google Drive spreadsheets.

## Architecture Highlights

- **Strict Role-Based Access Control:** Separate Admin (`/admin/login`) and Leader (`/login`) authentication using `bcryptjs` hashed credentials, signed HTTP-only JWT cookies, and IP + account lockout rate limiting.
- **Individual Leader Google Drive Ownership:** Each Leader connects their own Google account via OAuth 2.0 (`drive.file` + `userinfo.email` scopes). Refresh tokens are encrypted at rest with AES-256-GCM.
- **Direct Google Sheets Storage:** Nexus user records are written directly to each Leader's `NEXUS MANAGEMENT - [LEADER NAME]` spreadsheet with idempotency protection. Deleting a Leader's website account preserves their Google Drive spreadsheet and records.
- **Immutable Plan Versioning:** Plan percentage updates create a new `plan_versions` row for future registrations only—existing registrations are never recalculated.
- **Exact Financial Math:** Backend reward calculations use `decimal.js` (`ROUND_HALF_UP` to 2 decimal places).

## Setup Guide

### 1. Environment Variables
Copy `.env.example` to `.env.local` and configure:
- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `SESSION_SECRET`, `ENCRYPTION_KEY` (64-char hex strings)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD`

### 2. Supabase Database Migration
Run `supabase/migrations/0001_initial_schema.sql` in the Supabase SQL Editor. This creates all tables (`admin_users`, `leaders`, `google_connections`, `plans`, `plan_versions`, `submission_idempotency`, `audit_logs`) and seeds the 5 initial staking plans (`SWP Regular`, `BVS - 3 Years`, `BVS - 5 Years`, `BVS-FD - 3 Years`, `BVS-FD - 5 Years`).

### 3. Google Cloud OAuth 2.0 Setup
1. Enable **Google Drive API** and **Google Sheets API** in Google Cloud Console.
2. Create an OAuth 2.0 Web Application credential.
3. Add authorized redirect URI: `http://localhost:3000/api/leader/google/callback` (and your production Vercel URL).

### 4. Local Development & Verification
```bash
pnpm install
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
pnpm run dev
```

## Deployment (Vercel)
1. Push the repository to GitHub (GitHub Actions CI runs lint, typecheck, tests, and build).
2. Import the repository in Vercel and configure all environment variables from `.env.example`.
3. Update `GOOGLE_REDIRECT_URI` and `NEXT_PUBLIC_APP_URL` to your production domain.
