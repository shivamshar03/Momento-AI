# Memento AI

Memento is a single Next.js App Router application for saving notes, links, files, item locations, and reminders. Its dashboard, authenticated REST API, Server Actions, and job handler ship together from the repository root.

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Device mode is the default and requires zero credentials. The first visit creates an example workspace. Add a memory, attach a file up to 4 MiB, pin an entry, ask a question, or set a reminder. IndexedDB keeps records and attachment bytes together across reloads. Device mode identifies the workspace by browser origin and profile. Anyone with access to that browser profile can open it.

Local recall uses keyword matching. The bell shows due reminders while the workspace is open and catches up on the next visit. Clearing site data clears the workspace. Switching to managed mode opens a separate account workspace. Existing device records stay in the browser.

## Deploy one Vercel project

1. Push the contents of this directory to one GitHub repository.
2. Import that repository into Vercel. Select the repository root, Next.js preset, and Node.js 22.
3. Deploy with the committed lockfile and Vercel configuration. Use the standard Next.js output.
4. Leave `MEMENTO_MODE` unset or set it to `device` for both Preview and Production. All other environment variables may stay empty.

Vercel's Git integration handles pull-request previews and production deployments from the production branch. The same build serves the pages, API, and Server Actions. Fonts and artwork are bundled. Runtime code uses browser storage or managed services and performs no filesystem writes.

## Connect managed services later

These steps activate the optional account-backed implementation. Set variables in the target Vercel environment and redeploy. Give Preview an isolated Supabase project and provider credentials. For multiple preview URLs, use a stable preview alias as the scheduled jobs origin. Keep Production connected to its own project.

1. Create a Supabase project with email/password authentication. In SQL Editor, apply `database/001_workspace.sql` once. It creates the PostgreSQL tables, pgvector index, owner-scoped policies, private attachment bucket, and durable work queue.
2. Set `MEMENTO_MODE=managed`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `DATABASE_URL`. Use the Supabase transaction pooler connection string with TLS and a database role that can switch to `authenticated` and process the job queue. Queries for signed-in users run in transactions with a verified user ID and the authenticated role. Drizzle supplies the queries.
3. Set the Supabase Auth Site URL to the deployed origin. Enable email confirmation and set the confirmation template link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}`. Sign-up, confirmation, sign-in, and sign-out use the Next.js server. Sessions use HTTP-only cookies with SameSite=Lax and the Secure flag in production.
4. For generated answers, set `GROQ_API_KEY` and `GROQ_MODEL`. For semantic retrieval, configure `EMBEDDING_URL` as a full HTTPS OpenAI-compatible embeddings endpoint, plus `EMBEDDING_API_KEY` and `EMBEDDING_MODEL`. Select a model with native 1,536-dimensional output. The index and query must use the same model. Changing the model requires clearing existing embeddings and requeuing the records. A memory's title, notes, collection, and link are indexed. File bytes stay in storage.
5. For background indexing and deleted-file cleanup, set `SUPABASE_SERVICE_ROLE_KEY` and a random `MEMENTO_JOB_SECRET` in Vercel. The service-role key is used only in the authorized cleanup handler. In Supabase Vault, add `memento_origin` with the HTTPS application origin and `memento_job_secret` with the matching job secret. A protected Vercel preview needs an allowed automation path or a preview-specific deployment-protection bypass credential in the scheduled request.
6. Enable Supabase Cron, pg_net, and Vault. Apply `database/002_schedule.sql`. One minute-based SQL job delivers due reminders to the user's in-app inbox even when the app is closed. Another invokes the bounded indexing and storage-cleanup handler in the same Vercel project. Pending work survives function termination and leases expire for retry.

Keep secrets in Vercel environment variables and use Supabase Vault for the scheduler's copy of its credential. See `.env.example` for the full variable list. After setup, verify an email-confirmed account, isolation between two accounts, attachment download, semantic retrieval after an indexing run, and delivery of a due reminder in the target environment.

## Project structure

- `src/app` contains App Router pages, HTTP endpoints, auth confirmation, and Server Actions.
- `src/components` contains the responsive dashboard, search, capture forms, and shadcn/ui button.
- `src/lib/memory.ts` defines shared Zod validation, types, and keyword retrieval.
- `src/lib/client` contains the Zustand workspace store and transactional IndexedDB adapter.
- `src/lib/server` contains authentication, Drizzle queries, and provider integrations.
- `database` contains the ordered Supabase migrations.

## Authenticated REST API

Managed-mode endpoints accept either the browser session cookie or a Supabase access token as an Authorization Bearer token. Mobile clients can obtain a user access token through Supabase Auth. Device-mode data is scoped to the browser and is never returned by these endpoints.

- `GET /api/session` returns the signed-in workspace name.
- `GET /api/memories` lists the user's records.
- `POST /api/memories` creates a memory using the shared input schema. For files, send multipart form fields named `data` (JSON) and `file` (binary).
- `GET /api/memories/:id`, `PATCH /api/memories/:id`, and `DELETE /api/memories/:id` read, update, and remove a record. PATCH accepts the complete editable form, retaining the original type and attachment.
- `GET /api/memories/:id/file` returns a download URL valid for 60 seconds.
- `GET /api/search?q=...` retrieves keyword and configured vector matches.
- `POST /api/assistant` accepts a JSON object with a `question` and returns an answer with source memories.
- `GET /api/notifications` lists delivered, incomplete reminders.
- `POST /api/jobs/index` requires the separate scheduler secret. Each invocation processes up to three leased jobs.

## Verification

```sh
npm test
npm run typecheck
npm run build
npm start
```

The production build includes all routes and runs with empty provider credentials.
