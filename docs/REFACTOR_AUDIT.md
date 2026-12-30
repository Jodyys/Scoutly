# Scoutly — Phase 0 Refactor Audit

> **Status:** Phase 0 Audit Complete (no application code modified)  
> **Baseline repo:** `AutoApply` (monorepo `apps/web` + `apps/extension` + `supabase`)

---

## 1. Current Baseline

| Aspect | Observed State |
|---|---|
| **Git state** | Branch `main` has **no commits yet** (`??` untracked files across repo). No backup/refactor branch exists yet. |
| **Runtime** | Local `node -v` is `v20.18.0`, `npm -v` is `10.8.2`. Root `package.json` requires `node >= 22.13.0`. |
| **Web stack** | Next.js `^16.4.6` (App Router, Server Actions), React `19.2.0`, TypeScript `~5.9.0`, Tailwind CSS `^4.1.0`, Zod `^4.1.0`, `pdfjs-dist ^6.5.438`. |
| **Extension stack** | Chrome MV3 (`apps/extension`), TypeScript + esbuild (`build.mjs`), `activeTab` + `scripting`, scoped to local demo (`localhost:3000` / `127.0.0.1:3000`). |
| **Database & Auth** | Supabase (PostgreSQL 17, Supabase Auth with 6-digit OTP email templates, private Storage bucket `resumes`, RLS + SQL RPCs). 6 migrations in `supabase/migrations/`. |
| **Env vars** | `.env.example` defines `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `TELEGRAM_ACCOUNT_EMAIL`. |
| **Deployment** | Local Docker via `npx supabase start` + `npm run dev`. No `Dockerfile` or `docker-compose.yml` for the app yet. |

### Baseline Verification Results

- `npm run typecheck` (`next typegen && tsc --noEmit`): **PASS**
- `npm run typecheck:extension` (`tsc --noEmit`): **PASS**
- `npm run lint:extension` (`eslint src build.mjs --max-warnings 0`): **PASS**
- `npm test` (`vitest run`): **FAIL** on Node `v20.18.0` (`ERR_REQUIRE_ESM` loading `std-env/dist/index.mjs` from `vitest/dist/config.cjs`; requires Node 22+ `require(esm)`).
- `npm run lint` (`eslint . --max-warnings 0` on `apps/web`): **Timed out / hung >45s** in local shell, cancelled.
- `npm run build` & `npm run test:e2e`: **Not run** in this audit.

---

## 2. Existing Working Features (Preserve)

1. **Auth & Account Security** (`apps/web/src/app/(auth)/*`, `src/features/auth/*`): Email sign-up, login, OTP verification, password reset, RLS on all tables.
2. **Candidate Profile** (`src/features/profile/*`, `20261126000100_candidate_profile.sql`): Optimistic locking (`updated_at` version), educations, experiences, skills, languages, certifications via `get_candidate_profile` / `save_candidate_profile` RPCs.
3. **CV Manager** (`src/features/resumes/*`, `20261126000200_resume_manager.sql`): Private `resumes` bucket (3 MB PDF limit), multiple versions, single default via advisory lock, cleanup queue trigger, server-side PDF.js text extraction (`pdf.ts`, max 25 pages / 20k chars).
4. **Job Inbox** (`src/features/jobs/*`, `20261126000300_job_inbox.sql`): Manual add, search RPC (`search_job_inbox`), filters (location, work mode, employment type, experience, salary overlap), save/bookmark, URL & `(company, title, location)` deduplication.
5. **Rule-Based Matching** (`src/features/matching/*`): Configurable weights (`weight_skills`, `title`, `experience`, `location`, `education`), keyword checks, transparent factor breakdown (`score.ts`).
6. **Application Tracker** (`src/features/applications/*`, `20261126000400_matching_tracker.sql`): Status enum (`saved`, `ready`, `applied`, `interview`, `rejected`, `offer`, `accepted`, `withdrawn`), automatic `application_events` audit trigger, 7-day follow-up dashboard, WhatsApp draft link (`src/features/whatsapp/*`).
7. **Telegram One-Way Push** (`src/features/telegram/notifications.ts`, `20261127000200_telegram_preferences.sql`): Sends message when a newly created job meets `minimum_score`, gated by `TELEGRAM_ACCOUNT_EMAIL` + `TELEGRAM_CHAT_ID`.
8. **Chrome Extension** (`apps/extension/*`, `src/app/api/extension/*`): Local demo scraping & form autofill with rate limiting (`15/min`).

---

## 3. Target Architecture Mapping

| Target Scoutly Component | Current Module | Gap / Migration Path |
|---|---|---|
| **Web UI** | `apps/web` (Next.js 16, light theme, Indonesian UI) | Rebrand/retheme to dark navy/charcoal SaaS UI; add AI Gateway, Sources & Automation, Logs, and Job Detail match/document views. |
| **API Backend** | Next.js Server Actions + `/api/extension/*` | Blueprint proposes FastAPI (`apps/api`), OR keep Next.js API/Server Actions + add Python worker service. **Decision needed.** |
| **Scheduler & Collectors** | None (manual entry + local demo extension only) | Build permitted source collectors (RSS/API/career pages), scan schedule, backoff retries, and collector health tracking. |
| **Normalizer & Deduplicator** | Partial (`jobs` table unique indexes + `write.ts`) | Extend schema for `job_sources`, `source_job_id`, `first_seen_at`, `last_seen_at`, `skills[]`, `requirements[]`, canonical URL + similarity dedup. |
| **Matching Worker & LLM Gateway** | Deterministic `score.ts` only (no LLM) | Keep `score.ts` as fast pre-filter/baseline; add FreeLLMAPI adapter (`llm_gateway`), structured JSON match evaluations, model/prompt versioning, and fallback. |
| **Telegram Bot** | One-way `sendMessage` in `notifications.ts` | Upgrade to two-way bot (webhook/polling): `/status`, `/jobs`, `/matches`, `/applications`, `/pause`, `/resume`, inline actions (`Prepare`, `Skip`, `Save`, `Confirm Submitted`), idempotent callbacks. |
| **Application Prep & Policy Engine** | Tracker + manual apply only | Add tailored CV/cover letter generation (grounded in verified profile), diff preview, `platform_policies` (`AUTO_APPLY_ALLOWED`, `ASSISTED_APPLY`, `MANUAL_ONLY`, `DISABLED`), and `AWAITING_USER_SUBMISSION` state. |
| **PostgreSQL & Storage** | Supabase Postgres 17 + Supabase Storage | Add tables: `job_sources`, `match_evaluations`, `telegram_notifications`, `application_documents`, `platform_policies`, `llm_requests`, `system_events`. |
| **Deployment** | Local `npx supabase start` + `npm run dev` | Add `docker-compose.yml` for VPS (Web, Worker, Postgres/Supabase, optional Redis, reverse proxy). |

---

## 4. Key Gaps, Tech Debt & Risks

1. **No Git Baseline:** `main` has 0 commits. Must create initial baseline commit and `refactor/scoutly` branch before editing code.
2. **Node Version Mismatch:** Local Node is `v20.18.0` while `engines` and `vitest` require `>=22.13.0` (blocks `npm test` locally).
3. **Single-User Hardcoding in Telegram:** `TELEGRAM_CHAT_ID` and `TELEGRAM_ACCOUNT_EMAIL` live in `.env.local` instead of a `telegram_accounts` table; no callback verification or bot command handler exists.
4. **No Background Worker / Queue:** Next.js Server Actions run synchronously per request; periodic job discovery, LLM matching, and document generation need a background worker/scheduler.
5. **UI / Brand Mismatch:** Current UI is light-mode (`#f6f8fc`) in Indonesian ("AutoApply"); blueprint targets dark navy/charcoal SaaS ("Scoutly").
6. **Missing Observability:** No structured logging, correlation IDs, `system_events`, or `llm_requests` audit table.

---

## 5. Decisions to Confirm Before Phase 1

1. **Backend Stack:** Keep Next.js + Supabase (adding a lightweight Node/TS or Python worker for scheduler/LLM/Telegram), OR introduce a separate FastAPI (`apps/api`) backend? *(Keeping Next.js + Supabase avoids rewriting working Auth, RLS, Storage, and Tracker).*
2. **Node.js Environment:** Upgrade local Node to `>=22.13.0` (or nvm) so `vitest` and CI match?
3. **Initial Job Sources:** Which 1–2 permitted sources (RSS, official API, or specific career page) should Phase 2 target first?
4. **FreeLLMAPI Setup:** Is FreeLLMAPI already running on your VPS/local, and which version/models are available?
5. **Language:** Keep UI in Indonesian, switch to English (as in blueprint), or bilingual?
6. **Git Baseline:** Approve committing the current working state to `main` and branching `refactor/scoutly`?
