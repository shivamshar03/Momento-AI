# Architecture

A single Next.js project serves React UI, route handlers, server actions and a bounded job endpoint. `src/lib/client` contains the IndexedDB adapter and workspace state. Managed requests validate Supabase identity and use scoped PostgreSQL transactions with RLS. Private attachments reside in Supabase Storage. `memento_jobs` holds protected account configuration and a retryable queue. Supabase Cron and pg_net invoke the authenticated worker; Vercel hosts the same app and worker. No separate backend is deployed.

The assistant retrieves user-owned records and sends selected text as untrusted context to an operator-configured provider. Optional embeddings use a separate configured service and pgvector. There is no persistent AI conversation memory or unrestricted AI database tool. Device mode is separate and uses local matching. See IMPLEMENTATION_PROGRESS.md for implementation boundaries.

Quick Capture prepares one editable note or link in the browser and saves only after confirmation through the existing workspace adapter. It does not call AI or create multiple records.
