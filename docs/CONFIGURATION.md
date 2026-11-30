# Memento AI configuration and deployment guide

Configure an account workspace with Supabase, deploy it on Vercel, and enable administrator controls, AI connections, Gmail updates, and mobile reminders. Complete the verification steps before opening registration to users.

The examples use `https://momento-io.vercel.app`, the production origin recorded in this project's README. Substitute your actual application origin wherever it appears. An origin includes the scheme and hostname, with an optional port. Use HTTPS in production and omit a trailing slash in the origin settings below.

Application-specific behavior follows the files linked in this guide. Authentication and database platform instructions were checked against official documentation on 29 November 2026.

## Contents

- [Setup sequence](#setup-sequence)
- [Environment variables](#environment-variables)
- [Supabase database and storage](#supabase-database-and-storage)
- [Supabase authentication](#supabase-authentication)
- [Vercel deployment](#vercel-deployment)
- [Administrator configuration](#administrator-configuration)
- [Scheduled jobs and Supabase Vault](#scheduled-jobs-and-supabase-vault)
- [AI Gmail and mobile configuration](#ai-gmail-and-mobile-configuration)
- [Acceptance checks](#acceptance-checks)
- [Troubleshooting authentication and authorization](#troubleshooting-authentication-and-authorization)
- [Troubleshooting integrations and schedules](#troubleshooting-integrations-and-schedules)
- [Updating domains credentials and deployments](#updating-domains-credentials-and-deployments)

## Setup sequence

1. Create or select the Supabase project for this environment and collect its URL, API keys, and transaction pooler connection string.
2. Apply `001_workspace.sql`, then `003_accounts.sql` to that project.
3. Set the application environment variables in Vercel. Use the integration-provided `SUPABASE_POSTGRES_URL` directly, or configure one of the database URL alternatives below.
4. Configure Supabase email/password authentication, redirect URLs, email templates, and an authentication email sender.
5. Deploy the application and verify registration, confirmation, sign-in, and password recovery.
6. Grant the first administrator access using a verified user UUID.
7. Configure Vault and activate the two scheduled jobs with `002_schedule.sql`.
8. Connect AI and Gmail, enable mobile push, and complete the acceptance checks.

These SQL files are executed manually in Supabase SQL Editor. The Vercel build runs `npm run build`. Database migration execution is a separate setup step.

Use a dedicated Supabase project for Production and a separate project for Preview or development. Each project's Auth users, database, Storage, keys, email settings, Vault entries, and schedules form one environment.

## Environment variables

### Where to save values

For Vercel, open the application project, then **Settings → Environment Variables**. Add the exact variable name and its value, choosing Production, Preview, or Development as appropriate. Paste the value into the value field. For JSON values, paste the JSON object directly.

For local development, copy `.env.example` to `.env.local` in the repository root, fill in the values, and restart `npm run dev`. The repository ignores `.env.local`. Keep real credentials in local environment files and the deployment secret store.

```sh
cp -n .env.example .env.local
npm ci
npm run dev
```

Use the variable names in this guide exactly. This app reads its Supabase and integration credentials on the server. Store the database password, service credential, encryption key, job secret, provider keys, and VAPID private key as secrets. Vercel environment changes take effect in a new deployment. Redeploy after saving them. [Vercel environment variables](https://vercel.com/docs/environment-variables)

### Account and database settings

For the core account workspace, configure `MEMENTO_MODE=managed`, `MEMENTO_SITE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and one supported database URL. The official Vercel integration supplies the Supabase values. Additional credentials below are required when enabling their corresponding AI, Gmail, cleanup, scheduling, or push features.

- **`MEMENTO_MODE`** — Set to `managed` for authentication and account workspaces. The exact value `device` selects browser storage. Set this explicitly for every deployment. When it is omitted, the current workspace code detects a managed configuration from the Supabase or database settings.
- **`MEMENTO_SITE_URL`** — Set to the full public origin, such as `https://momento-io.vercel.app`. This determines the signup and password-recovery email callback origin. For a stable preview use its HTTPS origin. For local development use `http://localhost:3000`. Dashboard invitation links use the Supabase Site URL configured later. Set that value separately in Supabase Authentication.
- **`SUPABASE_URL`** — Required in managed mode. Copy the project's API URL, normally `https://PROJECT_REF.supabase.co`, from Supabase's Connect dialog or API settings.
- **`SUPABASE_PUBLISHABLE_KEY`** — Required in managed mode. Copy the publishable key from the same project. A legacy `anon` key is also supported by the Supabase client. This credential identifies the project, while a signed-in user's session establishes their identity. [Supabase API keys](https://supabase.com/docs/guides/api/api-keys)
- **`DATABASE_URL`** — Optional explicit database connection override with the highest priority. For manual setup, set this to the complete PostgreSQL transaction pooler URI for the same Supabase project, with the database password and TLS enabled.
- **`SUPABASE_POSTGRES_URL`** — The database connection supplied by the Vercel Supabase integration. The app uses it directly when `DATABASE_URL` is empty or absent. Keep the existing integration value and use it as the deployment's database configuration.
- **`POSTGRES_URL`** — Supported fallback when both `DATABASE_URL` and `SUPABASE_POSTGRES_URL` are empty or absent. It must point to this application's Supabase transaction pooler with TLS and the required database privileges.
- **`SUPABASE_SERVICE_ROLE_KEY`** — Required by the background worker to remove deleted attachments from Supabase Storage. Copy the server-side `service_role` credential for the same project. It has elevated access and belongs in the server environment. [Supabase API keys](https://supabase.com/docs/guides/api/api-keys)

Configure one database URL variable. The app trims surrounding whitespace and selects the first non-empty value in the order `DATABASE_URL`, `SUPABASE_POSTGRES_URL`, then `POSTGRES_URL`. If a connection fails, correct or clear the selected variable before using a lower-priority value. Keep database URLs in server-side environment variables. Any `NEXT_PUBLIC_` variable is exposed to the browser and must contain only public configuration.

The SQL connection needs access to `auth.users`, `public.memories`, and `memento_jobs`, and the ability to `SET LOCAL ROLE authenticated`. For the documented setup, use the Supabase `postgres` connection supplied by the Connect dialog. A custom database role needs equivalent app privileges. User-facing memory queries switch to `authenticated` within a transaction and set the verified user UUID, allowing row-level security to enforce ownership.

URL resolution and pool creation are implemented in [db.ts](../src/lib/server/db.ts). The raw SQL connection and Drizzle repository share one lazily initialized server-only pool with at most two connections per application process, prepared statements disabled, a 10-second connection timeout, and a 20-second idle timeout. TLS follows the selected connection URL. Multiple Vercel instances each have their own bounded pool. Session validation and managed-mode detection use the same URL resolution through [auth.ts](../src/lib/server/auth.ts).

### Encryption and provider settings

- **`MEMENTO_ENCRYPTION_KEY`** — Required before users save a personal AI API key or Gmail app password. Use exactly 64 hexadecimal characters, representing 32 random bytes. Generate it once per database environment with the command below. Preserve the same key across redeployments and application instances that use that database.
- **`MEMENTO_LLM_PROVIDERS`** — Optional. Use `{}` for the built-in provider list. To add providers, supply a valid JSON object mapping a provider label to an HTTPS OpenAI-compatible API base URL. Each additional name must contain 1–50 letters, digits, underscores, spaces, or hyphens. Built-in names retain their built-in endpoints.
- **`GROQ_API_KEY`** — Optional shared server fallback for accounts without a saved personal AI connection. Shared requests consume this key's provider quota.
- **`GROQ_MODEL`** — Model ID for the shared Groq fallback. The code defaults to `llama-3.3-70b-versatile`. Confirm availability for your Groq account and set a supported model ID.
- **`EMBEDDING_URL`** — Optional full embeddings request URL, including its endpoint path, such as `https://YOUR_PROVIDER/v1/embeddings`.
- **`EMBEDDING_API_KEY`** — Credential for that embeddings endpoint.
- **`EMBEDDING_MODEL`** — Model ID that returns 1,536 numbers per input with the request format implemented in `embed()`.

```sh
openssl rand -hex 32
```

Copy the generated value to `MEMENTO_ENCRYPTION_KEY` and your secret manager. The app encrypts personal integration credentials using AES-256-GCM with this key. Changing the key requires a credential migration or users reconnecting their accounts.

For an additional provider, a Vercel value can be the following JSON. Substitute the provider's real base URL.

```json
{ "Company AI": "https://llm.example.com/v1" }
```

The app appends `/chat/completions` to that base URL. It requires a valid HTTPS URL with no embedded credentials, query, or fragment. A malformed JSON object or malformed URL can prevent `/api/session` from loading, because the session response includes the provider list.

All three embedding variables must be set to enable semantic search. Personal chat model selection and the server embeddings model are independent settings. The database uses a 1,536-dimensional vector column, and the app validates that exact output length. The embedding request supplies `model` and `input`. Choose an endpoint and model whose response already has the required dimension. [AI implementation](../src/lib/server/ai.ts)

### Background delivery and push settings

- **`MEMENTO_JOB_SECRET`** — Required for the scheduled worker. Generate a separate random value with `openssl rand -hex 32`. Save the identical value under `memento_job_secret` in Supabase Vault. The worker accepts `Authorization: Bearer <value>`.
- **`VAPID_PUBLIC_KEY`** — Required for mobile push. Generate together with the private key using the command below. The app supplies this public key to signed-in browsers during subscription.
- **`VAPID_PRIVATE_KEY`** — Required for mobile push. Save the matching generated private key as a server secret.
- **`VAPID_SUBJECT`** — Required for mobile push. Use a real operator contact URI, for example `mailto:ops@your-domain.example`.

Run this after `npm ci` to use the package installed with the project.

```sh
npm exec -- web-push generate-vapid-keys
```

Preserve the key pair across deployments. If you replace it, users must renew their browser push subscriptions against the new public key.

### Vercel-provided values used by signup

Vercel supplies `VERCEL_ENV`, `VERCEL_PROJECT_PRODUCTION_URL`, and `VERCEL_URL`. In this app, signup selects its origin in this order.

1. `MEMENTO_SITE_URL`, when present.
2. `https://` plus `VERCEL_PROJECT_PRODUCTION_URL` in the Production environment.
3. `https://` plus `VERCEL_URL` for the deployment.
4. The incoming request's `Origin` header when the previous values are absent.

Vercel's hostname variables contain a hostname without the URL scheme. Set `MEMENTO_SITE_URL` explicitly when choosing a canonical domain. [Vercel system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables), [signup implementation](../src/app/actions.ts)

The framework supplies `NODE_ENV`. This app uses `NODE_ENV=production` to mark session cookies Secure. Let Next.js and Vercel manage that value for their execution mode.

### Complete configuration example

Replace each `REPLACE_...` value with the corresponding value for one environment. The empty provider and embedding fields can stay empty until those features are configured. For local development, use the local origin and the development Supabase project.

This example uses `SUPABASE_POSTGRES_URL`, matching the Vercel Supabase integration. Keep values already supplied by the integration. For a manual connection, choose one supported database URL variable and set its value.

```dotenv
MEMENTO_MODE=managed
MEMENTO_SITE_URL=https://momento-io.vercel.app
SUPABASE_URL=https://REPLACE_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=REPLACE_PROJECT_PUBLISHABLE_KEY
SUPABASE_POSTGRES_URL=postgresql://postgres.REPLACE_PROJECT_REF:REPLACE_ENCODED_DATABASE_PASSWORD@REPLACE_POOLER_HOST:6543/postgres?sslmode=require
SUPABASE_SERVICE_ROLE_KEY=REPLACE_PROJECT_SERVICE_ROLE_KEY

MEMENTO_ENCRYPTION_KEY=REPLACE_64_HEX_CHARACTER_ENCRYPTION_KEY
MEMENTO_LLM_PROVIDERS={}

GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
EMBEDDING_URL=
EMBEDDING_API_KEY=
EMBEDDING_MODEL=

VAPID_PUBLIC_KEY=REPLACE_GENERATED_PUBLIC_KEY
VAPID_PRIVATE_KEY=REPLACE_GENERATED_PRIVATE_KEY
VAPID_SUBJECT=mailto:REPLACE_OPERATOR_EMAIL
MEMENTO_JOB_SECRET=REPLACE_GENERATED_JOB_SECRET
```

## Supabase database and storage

### Collect the connection details

If the Vercel Supabase integration has already supplied `SUPABASE_POSTGRES_URL` for the intended environment, use that connection directly and proceed to the schema setup. Check that its Supabase project matches the application's Auth settings and that any higher-priority `DATABASE_URL` value is intentional. Follow these steps when configuring a connection manually.

1. Open the target Supabase project and select **Connect**.
2. Choose **Transaction pooler** and copy its connection string. The typical port is `6543`. Copy the actual host and username supplied for your project.
3. Replace the database-password placeholder. Percent-encode reserved characters in the password component, including `@`, `:`, `/`, `?`, `#`, `%`, and `$` when present. Encode the password component once.
4. Enable TLS using `sslmode=require` in the connection URL. If the URL already contains a query string, append the option with `&`.
5. Save the resulting URI as `DATABASE_URL` in the intended Vercel environment.

Transaction pooling supports the application's short-lived serverless database usage. The app sets `prepare: false` for compatibility. Use the shared pooler when the direct database hostname is unreachable over the deployment's network. [Supabase database connections](https://supabase.com/docs/guides/database/connecting-to-postgres)

Keep the project URL, publishable key, service credential, and SQL connection pointed at the same Supabase project. A valid Auth login against one project followed by database access to another project can appear as a missing or suspended workspace.

### Apply the schema

In Supabase SQL Editor, execute each complete file using the project's administrative database connection.

1. Run [001_workspace.sql](../database/001_workspace.sql).
2. Run [003_accounts.sql](../database/003_accounts.sql).
3. Configure Vault and the running deployment before activating [002_schedule.sql](../database/002_schedule.sql), as described in the scheduler section.

This order creates the account and delivery tables before scheduled processing starts. For an existing deployment, inspect the schema and apply only migrations that are missing. The schema migrations contain `CREATE TABLE`, `CREATE POLICY`, and `CREATE TRIGGER` statements and should be applied once. Record completion for each environment.

Migration 001 creates `public.memories`, the pgvector extension and index, ownership policies, the private `memento-private` Storage bucket, and the indexing/cleanup queue. Migration 003 creates accounts and device subscriptions, provisions existing users, adds account restrictions, and queues email and push deliveries.

Run this read-only check after both schema migrations.

```sql
select
  to_regclass('public.memories') as memories,
  to_regclass('memento_jobs.accounts') as accounts,
  to_regclass('memento_jobs.devices') as devices,
  to_regclass('memento_jobs.queue') as queue;

select extname, extnamespace::regnamespace as schema_name
from pg_extension
where extname = 'vector';

select id, public, file_size_limit
from storage.buckets
where id = 'memento-private';

select tgname, tgrelid::regclass as table_name
from pg_trigger
where not tgisinternal
  and tgname in ('memory_changed', 'memento_account_created', 'memento_deliver')
order by tgname;
```

Expect four table names, the `vector` extension in `extensions`, a private bucket with a `4194304` byte limit, and all three triggers. The account-creation trigger belongs to `auth.users`. The other two belong to `public.memories`.

### Verify authorization policies

Run this in SQL Editor to inspect the deployed rules.

```sql
select schemaname, tablename, policyname, permissive, cmd
from pg_policies
where (schemaname = 'public' and tablename = 'memories')
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

select relname, relrowsecurity
from pg_class
where oid in ('public.memories'::regclass, 'storage.objects'::regclass);

select
  has_schema_privilege('anon', 'memento_jobs', 'USAGE') as anon_access,
  has_schema_privilege('authenticated', 'memento_jobs', 'USAGE') as user_access;
```

For memories, expect `own_memories`, `active_workspace`, `allow_insert`, `allow_update`, and `allow_delete`. For the attachment bucket, migration 003 supplies `read_memento_files`, `upload_memento_files`, and `delete_memento_files`. Both tables should have `relrowsecurity=true`, and both schema-access checks should return `false`.

Keep `memento_jobs` private and use the application server for account settings, admin actions, credentials, and device subscriptions. Keep the bucket private and use the app's signed download links. Review any additional Storage policies affecting `memento-private`, because other policies can grant access independently.

## Supabase authentication

### Enable email and password accounts

In **Authentication → Sign In / Providers**, enable the Email provider and **Confirm email**. Enable new-user signup if users should register themselves. Configure a password minimum of at least eight characters. The app accepts passwords from 8 through 256 characters, and Supabase can impose a stronger policy.

The supported account flow is registration with email/password, confirmation, dashboard invitations with password setup, sign-in, sign-out, and password recovery. A new Auth user receives a matching `memento_jobs.accounts` row from the migration 003 trigger.

### Set the site and redirect URLs

In **Authentication → URL Configuration**, set the following for Production.

**Site URL**

```text
https://momento-io.vercel.app
```

**Redirect URLs**

```text
https://momento-io.vercel.app/auth/confirm
https://momento-io.vercel.app/auth/confirm?type=recovery
https://momento-io.vercel.app/auth/confirm?type=invite
https://momento-io.vercel.app/account/password
```

The app supplies `/auth/confirm` as the signup redirect. Use an exact callback entry for each origin you use. The password page is the destination after the app verifies a recovery or invitation token. Keep the corresponding local entries in the development project.

```text
http://localhost:3000/auth/confirm
http://localhost:3000/auth/confirm?type=recovery
http://localhost:3000/auth/confirm?type=invite
http://localhost:3000/account/password
```

Set that development project's Site URL to `http://localhost:3000` for dashboard invitations. Set local `MEMENTO_SITE_URL` to `http://localhost:3000` for app signup and recovery. For preview testing, use a stable preview origin and matching Site URL in the preview Supabase project. A narrowly scoped Vercel preview wildcard can support ephemeral app signup and recovery callbacks. [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls)

### Configure the confirmation email template

In **Authentication → Email Templates → Confirm signup**, use a subject such as `Confirm your Memento account` and this HTML body.

```html
<h2>Confirm your Memento account</h2>
<p>Confirm your email address to open your workspace.</p>
<p><a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}">Confirm email</a></p>
```

The signup action supplies a complete `/auth/confirm` URL as `.RedirectTo`. Append the token query directly to it. The callback verifies the token on the server, writes the session cookies, and returns the browser to `/`. This supports opening the email in a browser different from the one used to register. [Supabase email template variables](https://supabase.com/docs/guides/auth/auth-email-templates), [confirmation route](../src/app/auth/confirm/route.ts)

Use a fresh signup email after changing a template or callback setting. An email already sent contains the previous link. A confirmation link can be consumed once, and its lifetime follows the project's Auth settings.

The route also accepts `?code=...` and exchanges the PKCE authorization code for a session. That path requires the browser's code-verifier cookie from the signup flow. Use the token-hash template above for the documented confirmation flow.

### Configure the recovery email template

In **Authentication → Email Templates → Reset password**, use the following HTML body and a subject such as `Reset your Memento password`.

```html
<h2>Reset your Memento password</h2>
<p>Use this link to choose a new password.</p>
<p>
  <a href="{{ .RedirectTo }}?type=recovery&amp;token_hash={{ .TokenHash }}"
    >Reset password</a
  >
</p>
```

The `type=recovery` parameter tells the callback to verify a recovery token and redirect to `/account/password`. Preserve both query parameters. The reset action supplies the complete `/auth/confirm` callback selected from `MEMENTO_SITE_URL`, the Vercel domain, or the development request origin. This template appends the recovery type and token to `.RedirectTo`. A previously configured `.SiteURL` recovery template will follow the Supabase Site URL until you update it. [Auth actions](../src/app/actions.ts), [password page](../src/app/account/password/page.tsx)

### Configure invitations from the Supabase dashboard

Supabase uses its configured Site URL as the default email destination. For the production project, set **Authentication → URL Configuration → Site URL** to `https://momento-io.vercel.app`, or your chosen production origin. Save the setting and add the invitation callback entry shown above to Redirect URLs. Set Vercel's `MEMENTO_SITE_URL` to the same origin for application-generated signup links. Supabase dashboard invitations obtain their destination from the Supabase project's Auth configuration. [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls)

In **Authentication → Email Templates → Invite user**, use the subject `You are invited to Memento` and this HTML body.

```html
<h2>You are invited to Memento</h2>
<p>Accept your invitation and choose a password for your workspace.</p>
<p>
  <a
    href="{{ .SiteURL }}/auth/confirm?type=invite&amp;token_hash={{ .TokenHash }}"
    >Accept invitation</a
  >
</p>
```

The link sends the invitation token hash to the application's server callback. The callback verifies it with Supabase using `type=invite`, writes the session cookies, and opens `/account/password`. The user can then save a password and enter the workspace. The default Supabase invitation link can return session tokens in a URL fragment such as `#access_token=...`. URL fragments are available only in the browser, while this app establishes its session through its server callback. [Supabase server-side email links](https://supabase.com/docs/guides/auth/auth-email-templates)

Deploy the callback changes before testing this template. Send a fresh invitation after saving the Supabase settings and open the newest email. Verify that its link begins with your production origin and `/auth/confirm?type=invite&token_hash=`, then complete password setup and test signing in after signing out.

If the previous invitation already confirmed the account before redirecting to localhost, use **Forgot password?** on the production app after configuring the Site URL and recovery template. Supabase can then send a fresh recovery link for that existing account. An invitation provisions a regular account with the migration's default permissions. Grant administrator status separately using the verified UUID as described below.

### Configure delivery of authentication emails

In **Authentication → Email → SMTP Settings**, enable custom SMTP and enter your sender name, verified sender email, SMTP host, port, username, and password from your mail provider. Complete any sender-domain verification the provider requires. Disable link tracking for authentication emails, since link rewriting can interfere with verification URLs. Review the project's Auth email rate limits.

Supabase's built-in email sender restricts recipients to organization team addresses and has a low sending limit. Configure custom SMTP for registrations from ordinary users. Check Supabase Auth logs and the mail provider's delivery log when a confirmation or recovery email fails. [Supabase custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

The SMTP configuration in Supabase sends registration and password-reset emails. The Gmail connection in Memento Settings sends that user's workspace updates. Configure each sender where its corresponding service runs.

### Verify the full account lifecycle

1. Open the production origin in a fresh browser session and create an account with an email address you control.
2. Confirm the email. Verify the link's hostname and `/auth/confirm?token_hash=...` path before opening it.
3. After confirmation, check that the workspace loads. In **Authentication → Users**, confirm the email-confirmed timestamp.
4. Sign out and sign in with the same email/password. Reload the workspace to verify session persistence.
5. Use **Forgot password?**, open the newest recovery email, and verify the `/account/password` page appears.
6. Set a new password, sign out, and sign in with the new password.
7. Complete the two-account authorization checks later in this guide.

Sessions use HTTP-only cookies, SameSite=Lax, and Secure in production. Keep authentication and app usage on the same chosen hostname. A session established on a preview hostname or alternate domain belongs to that browser origin.

## Vercel deployment

### Configure the project

Import `shivamshar03/Momento-AI` into Vercel, or open its existing project. Use these settings.

- Framework preset — Next.js.
- Root directory — Repository root, which contains `package.json` and `vercel.json`.
- Production branch — `main` for the current repository.
- Node.js version — `22.x`, matching `package.json`.
- Install command — `npm ci`.
- Build command — `npm run build`.
- Output directory — The Next.js framework default.

The committed [vercel.json](../vercel.json) supplies the framework and command settings. Vercel supports the Node.js version selected by the package's engine constraint. [Vercel Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)

Add the account and integration environment variables to Production. Add Preview-specific values to Preview if using managed previews. Choose the database and credentials for each environment as a complete set.

Deploy, confirm the build completes, and check that the production domain points to that deployment. Open the app on the same origin used in `MEMENTO_SITE_URL` and Supabase Site URL.

### Verify the running environment

From a signed-out browser, navigate to `/api/session` on the deployed app. With managed services configured, expect HTTP `401` and the JSON message `Sign in to open your workspace.` After sign-in, expect HTTP `200` with account name, preferences, feature permissions, and connection metadata.

Check **Vercel → Deployments** for the deployed Git revision and environment. A successful build confirms compilation. Authentication, database privileges, external email delivery, and scheduled jobs need the runtime checks in this guide.

After changing environment values, redeploy the correct environment and repeat the failed runtime check. [Vercel deployment environment behavior](https://vercel.com/docs/environment-variables)

### Preview and local behavior

Use the preview Supabase project for preview accounts and the development project for local accounts. With a shared test project, choose one stable Site URL for dashboard invitations and set each app deployment's `MEMENTO_SITE_URL` for signup and recovery.

Use `npm run dev` for normal local HTTP development. For a production-runtime session check, use the deployed HTTPS origin. The app marks production session cookies Secure.

Supabase Cron runs in Supabase's network. To test scheduled delivery, its target must be an HTTPS deployment reachable from that network. A local `localhost` address resolves within the caller's own network.

## Administrator configuration

### Create the first administrator

1. Register through the app and confirm the administrator's email.
2. Open **Supabase → Authentication → Users** and copy that account's UUID.
3. In SQL Editor, replace the UUID placeholder below and run the statement.

```sql
update memento_jobs.accounts as a
set admin = true, active = true
from auth.users as u
where a.owner = u.id
  and u.id = 'REPLACE_WITH_VERIFIED_USER_UUID'::uuid
  and u.email_confirmed_at is not null
returning a.owner, u.email, a.admin, a.active;
```

Expect exactly one returned row with the intended email and both flags set to `true`. If zero rows return, check the UUID, email confirmation, target Supabase project, and account provisioning before proceeding.

4. Reload the app while signed in as that account.
5. Open **Administration** in the sidebar.

Administrator status is stored in `memento_jobs.accounts.admin`. The initial role is granted through the SQL statement above. Subsequent grants can be made by an active administrator in the app.

### Available controls

- **Workspace access** controls `active`. Turning it off blocks authenticated workspace API access and owner-scoped database access for that user.
- **Create and edit memories** controls `writable`. Turning it off prevents creation, editing, deletion, pinning, reminder completion, and file uploads. Existing authorized records remain readable.
- **AI assistant** controls `ai`, including personal connection setup and assistant requests.
- **Gmail updates** controls `gmail`. Delivery checks this permission before sending.
- **Mobile notifications** controls `push`. Subscription and delivery require this permission.
- **Administrator** controls `admin`, which grants access to account permissions and preferences in the admin panel.
- **Personal preferences** lets an administrator set the user's workspace name, start page, default collection, and compact-list preference.

New accounts default to active, writable, AI enabled, Gmail enabled, push enabled, and admin disabled. Personal credentials and device consent complete the relevant integrations. Users receive updated settings when their workspace reloads. Server permission checks apply to subsequent requests.

The panel protects the current administrator from disabling their own workspace or administrative access. Another active administrator can make those changes. For team operations, create and verify a second administrator before removing the first person's role.

An application administrator can inspect account permissions and preferences. Access to Supabase SQL Editor and Vercel configuration is granted separately through those platforms' membership settings.

### Recover access or diagnose provisioning

Use this read-only query with the intended UUID.

```sql
select
  u.id, u.email, u.email_confirmed_at,
  a.owner, a.admin, a.active, a.writable, a.ai, a.gmail, a.push
from auth.users as u
left join memento_jobs.accounts as a on a.owner = u.id
where u.id = 'REPLACE_WITH_VERIFIED_USER_UUID'::uuid;
```

After Supabase validates a user, the server loads their account once. If its row is missing, the server inserts that verified UUID from the same database's `auth.users` with `ON CONFLICT DO NOTHING`, then reads the account again. Existing permissions take precedence, including suspension and administrator status. An Auth/database project mismatch produces a `503 account_provisioning` error. Confirm that `memento_account_created` exists and migration 003 completed. For an operator-led repair of a known confirmed Auth user, this targeted query creates only the missing row with the migration's default permissions.

```sql
insert into memento_jobs.accounts (owner)
select id
from auth.users
where id = 'REPLACE_WITH_VERIFIED_USER_UUID'::uuid
  and email_confirmed_at is not null
on conflict (owner) do nothing;
```

For a verified administrator who was suspended or lost their role, rerun the first-administrator update for that exact UUID and inspect its returned email. Restore access through the trusted Supabase project owner or another active administrator.

## Scheduled jobs and Supabase Vault

### Set up Vault and extensions

1. Enable **Supabase Cron** through Integrations. This enables `pg_cron`.
2. Enable `pg_net` in Database Extensions.
3. Open Supabase Vault and create a secret named `memento_origin` with the HTTPS application origin, such as `https://momento-io.vercel.app`.
4. Create `memento_job_secret` with the exact value of Vercel's `MEMENTO_JOB_SECRET`.
5. Deploy the matching Vercel environment before enabling the schedule.

Use the Vault interface to enter secret values. The app worker checks the job secret, and the scheduler reads it from Vault when making the request. [Supabase Cron installation](https://supabase.com/docs/guides/cron/install), [Supabase Vault](https://supabase.com/docs/guides/database/vault)

Run these checks without printing decrypted secrets.

```sql
select extname
from pg_extension
where extname in ('pg_cron', 'pg_net', 'supabase_vault')
order by extname;

select name, count(*) as entries
from vault.secrets
where name in ('memento_origin', 'memento_job_secret')
group by name
order by name;
```

Expect all three extensions and one entry for each Vault name. Update an existing secret's value when rotating it so the scheduler continues to resolve one value by name.

### Activate the schedule

Run [002_schedule.sql](../database/002_schedule.sql) in SQL Editor. It schedules two named jobs every minute. For an existing installation, rerun the corrected file to update these job definitions under the same database user. Reapply the protected-deployment override below if that environment uses it.

- `memento-deliver-reminders` marks incomplete reminders as delivered once their due time arrives. The database trigger queues the applicable email and push work.
- `memento-index-and-clean` also marks due reminders before calling `POST /api/jobs/index` when queued work becomes available. The handler processes up to ten jobs per invocation, prioritizing push and due email before other work.

Verify both jobs are active.

```sql
select jobid, jobname, schedule, active
from cron.job
where jobname in ('memento-deliver-reminders', 'memento-index-and-clean')
order by jobname;
```

Each schedule should be `* * * * *`. A fresh, lightly loaded workspace normally needs the next due-reminder run and a subsequent worker run. Retries and queue size can add delay. Delivery can be repeated if a process stops after a provider accepted the message but before the queue record was removed.

### Protected Vercel deployments

If Vercel Deployment Protection intercepts the scheduler, create a Protection Bypass for Automation secret in the Vercel project's protection settings. Save it in Supabase Vault under `memento_vercel_bypass`. The scheduler needs this additional header along with the app's job authorization header. [Vercel automation bypass](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)

For that protected environment, execute this replacement definition after migration 002. Scheduling the same named job updates its definition for the same database user. [pg_cron scheduling](https://github.com/citusdata/pg_cron)

```sql
select cron.schedule(
  'memento-index-and-clean',
  '* * * * *',
  $job$
    select net.http_post(
      url => (
        select decrypted_secret from vault.decrypted_secrets
        where name = 'memento_origin'
      ) || '/api/jobs/index',
      headers => jsonb_build_object(
        'Authorization', 'Bearer ' || (
          select decrypted_secret from vault.decrypted_secrets
          where name = 'memento_job_secret'
        ),
        'x-vercel-protection-bypass', (
          select decrypted_secret from vault.decrypted_secrets
          where name = 'memento_vercel_bypass'
        )
      ),
      body => '{}'::jsonb,
      timeout_milliseconds => 50000
    )
    where exists (
      select 1 from memento_jobs.queue where available <= now()
    )
  $job$
);
```

This extra Vault entry is consumed by the scheduler override. Ordinary app requests continue through the deployment's configured protection policy. External users must be able to open the application and auth callback for public registration to work.

### Inspect background delivery

Check recent scheduled runs.

```sql
select
  j.jobname, d.status, d.return_message, d.start_time, d.end_time
from cron.job_run_details as d
join cron.job as j on j.jobid = d.jobid
where j.jobname in ('memento-deliver-reminders', 'memento-index-and-clean')
order by d.start_time desc
limit 20;
```

Inspect recent HTTP results separately. A successful Cron run can mean the HTTP request was queued, while the HTTP response reports a later failure. If the run reports `column "url" does not exist`, apply the corrected schedule file, which uses PostgreSQL named arguments such as `url => ...`.

```sql
select id, status_code, timed_out, error_msg, created
from net._http_response
order by created desc
limit 20;
```

`pg_net` retains response records temporarily. Use recent results and correlate them with the Vercel function invocation. HTTP `200` means the handler returned successfully, and its JSON result reports `finished` and `pendingRetry`. A nonzero retry count needs investigation even with HTTP `200`. [Supabase pg_net responses](https://supabase.com/docs/guides/database/extensions/pg_net)

Inspect queue state without displaying memory content or credentials.

```sql
select task, count(*) as queued, min(available) as next_available,
       max(attempts) as highest_attempts
from memento_jobs.queue
group by task
order by task;

select key, task, available, attempts, lease is not null as leased
from memento_jobs.queue
where attempts > 0
order by available
limit 20;
```

When semantic embeddings are disabled, `index` jobs can remain queued with zero attempts. The worker skips these jobs. This condition can still cause the existing scheduler to call the handler because it checks for any available queue entry.

## AI Gmail and mobile configuration

### Connect AI

1. Confirm `MEMENTO_ENCRYPTION_KEY` is set and the account has AI access.
2. Open **Settings → Connections → AI provider**.
3. Select Groq, OpenAI, Google Gemini, Hugging Face, OpenRouter, Mistral, or an additional configured provider.
4. Enter a chat-capable model ID that the selected provider currently serves and the corresponding API key.
5. Save the connection, add a note, and ask a question containing a distinctive phrase from that note.
6. Use **Generate workspace briefing** to exercise generation over recent records.

Saving an AI connection stores the credential. The first assistant request tests the provider's key, model access, response format, and quota. The UI reports a provider error when generation fails. The server fallback is used for accounts with no personal connection. A saved personal key that fails needs correction in Settings.

To enable semantic retrieval, configure all three embedding variables and let the indexing worker run. When changing embedding models, reindex the existing data so the query vector and saved vectors use the same model. Retain the 1,536-dimensional schema requirement. Inspect `src/lib/server/ai.ts` before selecting an embedding service with a different request format.

### Connect Gmail updates

1. Set the server encryption key and enable Gmail access for the user.
2. In the user's Google Account, enable 2-Step Verification and create an app password. Availability depends on the account's security and organization settings. [Google app passwords](https://support.google.com/accounts/answer/185833)
3. In **Settings → Connections → Gmail updates**, enter the Gmail or Google Workspace email address and the 16-character app password.
4. Select **Connect Gmail**. The server verifies the credentials with Gmail over TLS on `smtp.gmail.com:465`.
5. Choose whether to send memory/task changes and due reminders.
6. Create a new note and a reminder due shortly, then check the connected mailbox and the scheduled-job results.

Workspace email is sent from and to the connected Gmail address. Updates include record details and the attachment filename when present. Connection verification confirms SMTP authentication. Queue processing and a real message verify end-to-end delivery.

If the Google password changes, Google can revoke existing app passwords. Generate a replacement and update the Memento connection. [Google app-password behavior](https://support.google.com/accounts/answer/185833)

### Install the app and enable push

1. Configure the three VAPID variables and the scheduler, then redeploy.
2. Confirm mobile notification access is enabled for the user.
3. Open the deployed HTTPS app on the phone and use **Settings → Mobile** to install it or follow the browser's installation instructions.
4. On iPhone or iPad, add the app to the Home Screen and open it there. Web Push is supported for Home Screen web apps from iOS/iPadOS 16.4. [WebKit mobile Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
5. Sign in, choose **Enable notifications**, and grant the phone/browser permission.
6. Create a near-term reminder, close the app, and check the notification panel after the scheduled runs.
7. Tap the notification and verify it opens the reminders view.

The application serves `/manifest.webmanifest`, `/sw.js`, and its app icons. A subscription is registered separately for each browser/device. The push message uses a generic reminder preview. Mobile permission settings and Focus/Do Not Disturb can affect how the phone presents it.

## Acceptance checks

Run these checks against the actual target deployment with accounts you control. Record the deployment URL, deployed commit, test time, and observed outcome.

- [ ] A signed-out visit to `/api/session` returns `401`, and the app shows sign-in.
- [ ] A new account receives its confirmation email, confirms successfully, and loads an empty account workspace.
- [ ] A confirmed user can sign out, sign in, reload, and remain authenticated.
- [ ] Password recovery opens the password page and the new password works after sign-out.
- [ ] A dashboard invitation links to the production `/auth/confirm` callback, opens password setup, and permits sign-in with the saved password.
- [ ] Two different users can save records. Each sees only their own records and attachments. An attempt to fetch the other user's record ID through the app API returns `404`.
- [ ] A regular member receives `403` from `/api/admin`. The promoted administrator sees Administration.
- [ ] Turning off create/edit permission makes the target account read-only. API mutation attempts return `403`.
- [ ] Turning off workspace access causes the target user's next workspace API request to return `403`. Restoring access allows the user to open it again.
- [ ] Per-user AI, Gmail, and push controls affect the corresponding API operations and delivery.
- [ ] Admin preference changes appear after the user's workspace reloads.
- [ ] A file within the 4 MiB application limit uploads and downloads. Deleting it eventually removes the Storage object through the cleanup worker. Use a small file for this check so request-envelope limits do not affect the result.
- [ ] AI recall and briefing work with an actual provider key and supported model.
- [ ] Gmail receives a new-record update and a due-reminder message.
- [ ] A due reminder appears in the app inbox while the app was closed.
- [ ] An installed phone receives a background push and opens the reminders view on tap.
- [ ] The two Cron jobs are active, and the worker's latest HTTP results and queue attempts show successful processing.

## Troubleshooting authentication and authorization

### Sign-in is missing or the app opens a local workspace

Check `MEMENTO_MODE` in the deployed environment. Set it to `managed` and redeploy. A value other than the exact string `managed` selects device behavior when the variable is explicitly set. Confirm that you are viewing the intended Vercel project and domain.

### Registration succeeds but opening the workspace fails

Inspect `/api/session` in the browser Network panel. A successful Supabase registration creates an Auth identity. The workspace also needs a working SQL connection, the migration 003 tables, a provisioned account row, and `active=true`.

Check the response's error code and request ID, then use the runtime diagnostics below. Check that the API key and selected database URL refer to the same project. A missing SQL connection produces `503 configuration`. A missing table produces `503 database_schema`. An existing suspended account produces `403`. Missing rows are provisioned only for a user validated by Supabase, using the database's regular-account defaults.

### Find the failing stage in Vercel Runtime Logs

Every API response includes an `X-Request-ID` header. Error JSON includes `requestId` and a safe `code`, and the workspace error screen displays the reference. In the Vercel project's Runtime Logs, filter by the deployment and search for that request ID or `memento.server_error`. The server emits structured JSON through `console.error`. [Vercel Function Logs](https://vercel.com/docs/functions/logs)

Each error event contains the request ID, endpoint template, operation, category, sanitized message, PostgreSQL code when available, and sanitized stack locations when recognized. Dynamic record IDs are replaced with route placeholders. Log messages are selected from fixed diagnostic descriptions, and stack entries contain recognized application paths and numeric locations.

- `auth.client` indicates Supabase client or cookie initialization.
- `auth.validate` indicates validation or refresh through Supabase Auth.
- `account.load` indicates database connection or account lookup. PostgreSQL `42P01` means a required table is missing. Run the schema inspection above, then apply missing migrations in the documented order.
- `account.provision` indicates safe insertion of a missing regular account.
- `account.validate` or `session.preferences` indicates incompatible stored account data.
- `session.providers` indicates optional provider configuration. Set `MEMENTO_LLM_PROVIDERS` to `{}` or a valid provider mapping.
- `request.execute` identifies an unexpected failure elsewhere in that endpoint. Use the error category, PostgreSQL code, and available stack locations to narrow it down.
- `job.process` indicates a worker operation that was queued for retry, with the worker request's correlation ID.

The sign-in action verifies credentials with Supabase before the workspace fetches `/api/session`. That endpoint validates the session, loads the account, parses preferences, and loads provider configuration. `/api/memories` runs after a successful session response. Successful authentication can therefore be followed by a database or configuration error. The frontend completes initialization after both requests succeed, shares concurrent reload requests, and offers retry after failures.

If all four application tables are absent, execute `001_workspace.sql`, then `003_accounts.sql`. The Vercel integration configures the connection, and these SQL files create the application's tables, policies, triggers, and private Storage bucket. A Vercel build does not execute them. For a partially initialized database, inspect existing objects before applying the missing migration. The targeted account repair query above preserves existing account flags.

### Confirmation opens localhost the wrong domain or an expired page

Check `MEMENTO_SITE_URL`, Supabase Site URL, the exact Redirect URLs entry, and the actual link in a newly generated email. The confirmation template must use the complete `.RedirectTo` callback plus `token_hash`. The recovery template must preserve `type=recovery`.

A URL ending in `/?auth=expired` means token verification or code exchange failed. Request a fresh email and open its newest link once. For a `code` callback, use the browser that started the PKCE flow. If a mail service scans links before the user clicks them, inspect its link-scanning behavior and Supabase Auth logs. [Supabase email-link behavior](https://supabase.com/docs/guides/auth/auth-email-templates)

### A dashboard invitation redirects to localhost with access tokens

Check the production Supabase project's **Authentication → URL Configuration → Site URL**. Set it to the deployed HTTPS origin and save it. Then apply the **Invite user** template above so the email targets `/auth/confirm?type=invite&token_hash=...`. The application verifies that token and establishes the cookie session needed for password setup. [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls), [Supabase server-side email links](https://supabase.com/docs/guides/auth/auth-email-templates)

Send a fresh invitation after both settings are saved. If the previous link already confirmed the account, request a fresh password-reset email from the production app. Treat access and refresh tokens in a copied callback URL as account credentials and keep them out of source files, logs, and screenshots.

### Email address is unauthorized or confirmation email never arrives

Configure Supabase custom SMTP, verify the sender, and inspect Auth and SMTP delivery logs. Confirm-email settings, provider delivery limits, spam filtering, and Auth rate limits all affect this flow. An app Gmail connection handles workspace messages separately. [Supabase authentication email delivery](https://supabase.com/docs/guides/auth/auth-smtp)

### Database connection errors or permission denied for authenticated

Recheck the transaction pooler host, port, username, database password, TLS option, and project. Verify the password was encoded correctly and the project is active. Check the first non-empty value in the priority order `DATABASE_URL`, `SUPABASE_POSTGRES_URL`, then `POSTGRES_URL`. A stale higher-priority value overrides the integration's connection. Keep the intended variable configured and clear obsolete overrides, then redeploy. Use the project's privileged SQL connection as documented, or grant the custom role the specific privileges required by the application.

For the `authenticated` role, the server must be able to start a transaction, set the user's claims, switch role, and query the RLS-protected memories table. Changing row-level security to work around a connection problem changes the ownership guarantees. Repair the connection or migration state.

### Relation does not exist or database error saving new user

Check that migrations 001 and 003 completed in the same database used by Supabase Auth and the app. Inspect the `memento_account_created` trigger and the Supabase Postgres/Auth logs. A failing Auth trigger can prevent user creation. If a schema migration reports an existing object, inspect which migration already ran and reconcile the schema before rerunning statements.

### Administrator sees 403 or the sidebar entry is missing

Confirm the signed-in user's UUID matches the promoted account, `admin=true`, and `active=true`. Refresh the workspace. A configured Supabase service credential grants backend capabilities, while the app checks the signed-in account's `admin` flag for panel access.

### Invalid request origin

Use the app's own origin for browser API calls. The request's `Origin` must match its browser-facing `Host`, including a nonstandard port. If using a reverse proxy, preserve the original Host. Inspect the actual request headers and deployed `src/lib/server/http.ts`. Same-origin requests should pass before adjusting deployment or proxy configuration.

### Sign-in works until a redirect or refresh

Check which hostname set the session cookie, which hostname serves the workspace, and whether HTTPS is being used. Use one origin throughout signup and sign-in. Examine browser cookie storage and the callback response's Set-Cookie header locally. The app uses private/no-store responses for account APIs. A proxy caching those responses can serve stale account state.

## Troubleshooting integrations and schedules

### Configure the server encryption key

Set `MEMENTO_ENCRYPTION_KEY` to exactly 64 hex characters with no surrounding whitespace, then redeploy. If previously working connections fail after a key change, restore the previous valid key or reconnect the affected credentials under the replacement key.

### Assistant fails after adding a provider

Check `MEMENTO_LLM_PROVIDERS` for valid object JSON and valid HTTPS base URLs. Check the saved model ID, provider account access, key, and quota. When semantic retrieval is enabled, its provider failure can also prevent recall. Validate the embedding response length and inspect the configured embedding service.

### Gmail verifies but messages stay queued

Check the user's Gmail permission, email preference toggles, `memento_job_secret`, Cron activity, and recent HTTP responses. A `422` during connection means Gmail verification failed. Increasing queue attempts indicate worker delivery is failing. The current queue records attempt counts and retry times. Use provider diagnostics and Vercel invocation errors to investigate further.

### Worker receives 401 403 or HTML

A JSON `401 Unauthorized.` from `/api/jobs/index` means managed mode or the job authorization failed. Compare Vercel's job secret with the Vault value and redeploy after correcting the environment. A Vercel protection page or HTML response means the request was intercepted before the app handler. Configure the automation-bypass header for that environment.

### Inbox reminders appear but phone notifications are absent

Check VAPID values, the account's push flag, browser notification permission, and whether that device registered a subscription. On iOS, open the installed Home Screen app. Check the worker queue and phone notification settings. The application removes push subscriptions when the push service reports that they expired.

### Upload returns 413

The application allows files up to 4 MiB, and the multipart request also contains form fields. A deployment's total request-body limit can reject a request before the application validates the file. Retry with a smaller attachment and check the current host limit when diagnosing large uploads. [Vercel request limits](https://vercel.com/docs/functions/limitations)

## Updating domains credentials and deployments

When changing the public domain, update Vercel's assigned domain, `MEMENTO_SITE_URL`, Supabase Site URL and callback entries, and Vault's `memento_origin`. Redeploy and run confirmation, recovery, and scheduler checks on the new origin. Browser sessions and push subscriptions are associated with the origin, so users should sign in and enable notifications on the new one.

When rotating the database password or a Supabase API credential, update the values used by the matching deployment and redeploy. When rotating the job secret, update both Vercel and Vault, then verify scheduled requests after the deployment is active. If the destination has deployment protection, keep its bypass secret synchronized with Vault as well.

Preserve the encryption key and the VAPID pair during routine deployments. Back up the database and the secrets needed to decrypt its saved credentials. Database restoration and secret restoration must refer to the same environment.

After a code deployment, verify its Git revision and run the affected acceptance checks. After an environment-only change, create a new Vercel deployment and repeat the checks for that configuration.
