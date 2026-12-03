# Memento AI

Memento is a single Next.js App Router application for saving notes, links, files, item locations, and reminders. Its dashboard, authenticated REST API, Server Actions, and job handler ship together from the repository root.

For the full environment reference, Supabase and Vercel setup, authentication email templates, and administrator recovery procedures, follow the [configuration guide](docs/CONFIGURATION.md).

## Run locally

Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. With no account configuration, Memento opens in device mode. Setting any Supabase or database connection variable enables managed mode automatically. Set `MEMENTO_MODE=managed` to require accounts, or `MEMENTO_MODE=device` to explicitly use the local demo. The first visit creates an example workspace. Add a memory, attach a file up to 4 MiB, pin an entry, ask a question, or set a reminder. IndexedDB keeps records and attachment bytes together across reloads. Device mode identifies the workspace by browser origin and profile. Anyone with access to that browser profile can open it.

Local recall uses keyword matching. The bell shows due reminders while the workspace is open and catches up on the next visit. Clearing site data clears the workspace. Switching to managed mode opens a separate account workspace. Existing device records stay in the browser.

## Deploy one Vercel project

1. Push the contents of this directory to one GitHub repository.
2. Import that repository into Vercel. Select the repository root, Next.js preset, and Node.js 22.
3. Deploy with the committed lockfile and Vercel configuration. Use the standard Next.js output.
4. Configure managed mode below for sign-in, administration, AI connections, Gmail and background push. A credential-free preview can use `MEMENTO_MODE=device`.

Vercel's Git integration handles pull-request previews and production deployments from the production branch. The same build serves the pages, API, and Server Actions. Fonts and artwork are bundled. Runtime code uses browser storage or managed services and performs no filesystem writes.

## Configure account workspaces

Apply the migrations and set these variables before releasing an account-backed deployment. Set variables in the target Vercel environment and redeploy. Give Preview an isolated Supabase project and provider credentials. For multiple preview URLs, use a stable preview alias as the scheduled jobs origin. Keep Production connected to its own project.

1. Create a Supabase project with email/password authentication. In SQL Editor, apply `database/001_workspace.sql` once. It creates the PostgreSQL tables, pgvector index, owner-scoped policies, private attachment bucket, and durable work queue. Apply `database/003_accounts.sql` to create access policies, credential storage, subscriptions and delivery triggers. Existing accounts are provisioned by the migration. Existing managed deployments that already ran 001 and 002 only need 003.
2. Set `MEMENTO_MODE=managed`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. Memento selects the first non-empty database URL in the order `DATABASE_URL`, `SUPABASE_POSTGRES_URL`, then `POSTGRES_URL`, trimming surrounding whitespace. The Vercel Supabase integration's `SUPABASE_POSTGRES_URL` works directly. Configure just one of these variables, keeping any integration-provided value. For manual setup, set `DATABASE_URL` to the Supabase transaction pooler connection string with TLS and a database role that can switch to `authenticated` and process the job queue. Database URLs stay in server-only code. Queries for signed-in users run in transactions with a verified user ID and the authenticated role. Drizzle supplies the queries.
3. In Supabase **Authentication → URL Configuration**, set **Site URL** to the production origin (currently `https://momento-io.vercel.app`) and add `https://momento-io.vercel.app/auth/confirm` to **Redirect URLs**. Use the corresponding domain in each preview project's allowlist. Signup and password recovery use MEMENTO_SITE_URL when set, then the Vercel production domain in production or the deployment domain in previews. To select a specific public domain, set `MEMENTO_SITE_URL` in that environment and allow its `/auth/confirm` URL.
   Enable email confirmation. In the **Confirm signup** template, use `{{ .RedirectTo }}?token_hash={{ .TokenHash }}` as the link so it also works when opened in a different browser. The default `{{ .ConfirmationURL }}` link works in the browser that started signup on the same domain. Keep the password recovery template link as `{{ .RedirectTo }}?type=recovery&token_hash={{ .TokenHash }}`. Sessions use HTTP-only cookies with SameSite=Lax and the Secure flag in production.
   For invitations sent from the Supabase dashboard, set its **Site URL** to the production origin and set the **Invite user** email link to `{{ .SiteURL }}/auth/confirm?type=invite&token_hash={{ .TokenHash }}`. The app verifies the invitation, establishes its cookie session, and opens password setup. Supabase generates these emails using its own settings. Update the Site URL and invitation template there, then send a fresh invitation. See the [invitation setup](docs/CONFIGURATION.md#configure-invitations-from-the-supabase-dashboard) for the complete HTML template and recovery steps for an invitation already opened.
4. To offer a shared fallback model for accounts without a personal key, set `GROQ_API_KEY` and `GROQ_MODEL`. For semantic retrieval, configure `EMBEDDING_URL` as a full HTTPS OpenAI-compatible embeddings endpoint, plus `EMBEDDING_API_KEY` and `EMBEDDING_MODEL`. Select a model with native 1,536-dimensional output. The index and query must use the same model. Changing the model requires clearing existing embeddings and requeuing the records. A memory's title, notes, collection, and link are indexed. File bytes stay in storage.
5. For background delivery, indexing and deleted-file cleanup, set `SUPABASE_SERVICE_ROLE_KEY` and a random `MEMENTO_JOB_SECRET` in Vercel. The service-role key is used only in the authorized cleanup handler. In Supabase Vault, add `memento_origin` with the HTTPS application origin and `memento_job_secret` with the matching job secret. A protected Vercel preview needs an allowed automation path or a preview-specific deployment-protection bypass credential in the scheduled request.
6. Enable Supabase Cron, pg_net, and Vault. Apply `database/002_schedule.sql`. One minute-based SQL job delivers due reminders to the user's in-app inbox even when the app is closed. Another invokes the bounded delivery, indexing and storage-cleanup handler in the same Vercel project. Pending work survives function termination and leases expire for retry.

Keep secrets in Vercel environment variables and use Supabase Vault for the scheduler's copy of its credential. See `.env.example` for the full variable list. After setup, verify an email-confirmed account, isolation between two accounts, attachment download, semantic retrieval after an indexing run, and delivery of a due reminder in the target environment.

The Supabase integration supplies connection settings. Apply the SQL migrations separately to create the workspace schema. If login succeeds and workspace loading fails, use the displayed request reference to find `memento.server_error` in Vercel Runtime Logs. PostgreSQL `42P01` at `account.load` identifies a missing application table. See the [runtime diagnostics](docs/CONFIGURATION.md#find-the-failing-stage-in-vercel-runtime-logs) for the stage descriptions and repair procedure.

## Administrator setup

Have the first administrator register and confirm their email. In Supabase SQL Editor, use their verified UUID from Authentication → Users to grant the first administrator. The UUID identifies the intended account independently of its display name.

```sql
update memento_jobs.accounts set admin = true
where owner = 'REPLACE_WITH_VERIFIED_USER_UUID'::uuid;
```

Open **Administration** in the sidebar to grant or revoke administrative rights, suspend or restore an account, edit a user’s personal preferences, enable read-only access, and manage AI, Gmail and mobile notifications independently. Feature changes apply on the next server request. Memory and file restrictions also apply through Supabase row-level security. The panel lists accounts and permissions. Each user's notes and integration credentials stay private.

## Personalization and integrations

- **Settings → Preferences** saves the workspace name, start page, default collection and compact list layout. Managed preferences follow the account across devices. Device-mode preferences stay in the browser.
- **Settings → Connections → AI provider** accepts a provider, model ID and personal API key for Groq, OpenAI, Gemini, Hugging Face, OpenRouter or Mistral. To offer another OpenAI-compatible chat provider, set `MEMENTO_LLM_PROVIDERS` to a JSON object such as `{"Company AI":"https://llm.example.com/v1"}`. Users choose registered endpoints by name. Ask Memento sends the question and matching memories to the selected model. **Generate workspace briefing** summarizes up to eight recent, incomplete records.
- Generate `MEMENTO_ENCRYPTION_KEY` with `openssl rand -hex 32` before connecting accounts. Keep it stable and backed up in your secret manager. Replacing it requires reconnecting saved credentials. Server-side AES-256-GCM protects personal provider keys and Gmail app passwords. The settings API returns connection metadata.
- **Settings → Connections → Gmail updates** verifies a Gmail or Google Workspace address and a Google app password over SMTP with TLS. Enable 2-Step Verification for the Google account. The deployment needs outbound connectivity to `smtp.gmail.com:465`. Once connected, new memory and task changes and due reminders go to that mailbox. Users can toggle activity and due email separately or disconnect the account. Email includes the title, notes, collection, link, attachment name and due time when present. [Google app passwords](https://support.google.com/accounts/answer/185833)
- **Settings → Mobile** offers installation or browser-specific instructions. Serve over HTTPS in production. Generate a VAPID key pair with `npx web-push generate-vapid-keys`. Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` (for example `mailto:ops@example.com`). Keep the key pair stable. Open the installed app on the phone, sign in, choose **Enable notifications**, and grant permission. On iOS and iPadOS, Web Push requires a Home Screen installation on version 16.4 or later. [WebKit mobile push support](https://webkit.org/blog/13966/webkit-features-in-safari-16-4/)
- After enabling notifications, choose **Send test notification** on the phone and check its notification panel. This checks push delivery independently of the reminder scheduler; a scheduled reminder also requires the database scheduler and worker to be configured.
- The minute scheduler in migration 002 drives email and push when the app is closed. Push uses a private reminder preview on the lock screen and opens the reminders list. Each subscribed device receives its own delivery. The worker retries failed deliveries with backoff and drops expired push subscriptions. Delivery is at least once. A worker interruption after the provider accepts a message can result in a duplicate.

## Project structure

- `src/app` contains App Router pages, HTTP endpoints, auth confirmation, and Server Actions.
- `src/components` contains the responsive dashboard, search, capture forms, and shadcn/ui button.
- `src/lib/memory.ts` defines shared Zod validation, types, and keyword retrieval.
- `src/lib/client` contains the Zustand workspace store and transactional IndexedDB adapter.
- `src/lib/server` contains authentication, Drizzle queries, and provider integrations.
- `database` contains the ordered Supabase migrations.

## Authenticated REST API

Managed-mode endpoints accept either the browser session cookie or a Supabase access token as an Authorization Bearer token. Mobile clients can obtain a user access token through Supabase Auth. Device-mode data is scoped to the browser and is never returned by these endpoints.

- `GET /api/session` returns the signed-in workspace preferences, permissions and connection metadata.
- `PATCH /api/settings` updates personal preferences, connections or delivery options.
- `GET /api/admin?page=0` lists accounts for administrators. `PATCH /api/admin` changes a single permission or updates account preferences.
- `POST /api/push` and `DELETE /api/push` register or remove the current browser subscription.
- `GET /api/memories` lists the user's records.
- `POST /api/memories` creates a memory using the shared input schema. For files, send multipart form fields named `data` (JSON) and `file` (binary).
- `GET /api/memories/:id`, `PATCH /api/memories/:id`, and `DELETE /api/memories/:id` read, update, and remove a record. PATCH accepts the complete editable form, retaining the original type and attachment.
- `GET /api/memories/:id/file` returns a download URL valid for 60 seconds.
- `GET /api/search?q=...` retrieves keyword and configured vector matches.
- `POST /api/assistant` accepts a JSON object with a `question` and optional `mode` (`recall` or `brief`) and returns an answer with source memories.
- `GET /api/notifications` lists delivered, incomplete reminders.
- `POST /api/jobs/index` requires the separate scheduler secret. Each invocation processes up to three leased jobs.

## Verification

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

The production build includes all routes and runs with empty provider credentials.

## Intelligent foundation progress

See [implementation progress](IMPLEMENTATION_PROGRESS.md) for the audited feature gaps, phased plan, and current limitations. Managed search uses PostgreSQL full-text ranking and, when configured, optional semantic retrieval. Apply `database/004_search.sql` for its search index; it does not modify existing data. Use Quick capture or press Ctrl/⌘ + Shift + K to prepare and review a note or link before saving.

In Ask Memento, use **Save answer** to retain a response for later search, renaming or deletion. Managed accounts require `database/005_assistant_history.sql`; device mode stores saved answers in the browser. Saved answers do not currently form multi-turn AI conversation memory.

Managed workspaces can create multi-turn conversations under Ask Memento after migration `006_conversations.sql`. Follow-up questions send up to eight previous exchanges to the configured AI provider. The existing saved-answer list is separate. Device-mode conversations persist in the browser and use local keyword matching without an AI model.

Managed accounts can manually maintain AI memories after `database/007_ai_memories.sql` is applied. Each memory has provenance, confidence and importance and is excluded from AI requests unless individually approved and enabled in workspace preferences. Automatic extraction is not implemented. Limited sensitive-term warnings require extra acknowledgment, but cannot detect every sensitive detail; review information before sharing it with a provider. This setting covers AI-memory records, not existing workspace search or conversation context.

In a connected writable workspace, Quick Capture can request an AI preview from the configured provider. Review, edit or remove suggested records and explicitly save the batch. Only text is supported; AI preview sends your text and browser time zone to the provider. Device mode continues to offer manual capture.

The People page stores names, relationships, contact details, birthdays and notes. Connected accounts require migration `012_people.sql`; device-mode records remain in the browser. Automatic reminders are not yet available. With migration `015_people_ai_consent.sql`, users may separately opt in individual people and account-level AI recall.

A saved birthday can be used to prepare a one-time reminder for user review. It defaults to 9:00 AM in the device time zone and uses February 28 for a February 29 birthday in non-leap years; it does not repeat automatically.

A person can also be used to prepare a one-time follow-up reminder for review; no message is sent and the reminder does not repeat automatically.

People profiles can also hold occupation, interests and an anniversary after migration `014_people_profile.sql` is applied. Existing contacts and old clients remain supported; these fields are still private and are not currently sent to the AI provider or used in automatic reminders.

Anniversary dates can also prepare reviewed one-time reminders using the same local-time and leap-day rules; they do not recur automatically.

Open an Item to add structured location, purchase, INR price, serial number and warranty details. Connected workspaces require `database/017_inventory_details.sql`; the fields are separate from notes and not currently used in AI search. Device mode stores them locally.
