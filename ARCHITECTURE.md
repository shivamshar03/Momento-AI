# Architecture

A single Next.js project serves React UI, route handlers, server actions and a bounded job endpoint. `src/lib/client` contains the IndexedDB adapter and workspace state. Managed requests validate Supabase identity and use scoped PostgreSQL transactions with RLS. Private attachments reside in Supabase Storage. `memento_jobs` holds protected account configuration and a retryable queue. Supabase Cron and pg_net invoke the authenticated worker; Vercel hosts the same app and worker. No separate backend is deployed.

The assistant retrieves user-owned records and sends selected text as untrusted context to an operator-configured provider. Optional embeddings use a separate configured service and pgvector. There is no persistent AI conversation memory or unrestricted AI database tool. Device mode is separate and uses local matching. See IMPLEMENTATION_PROGRESS.md for implementation boundaries.

Quick Capture prepares one editable note or link in the browser and saves only after confirmation through the existing workspace adapter. It does not call AI or create multiple records.

Users may explicitly save individual assistant answers. Managed history uses a Supabase authenticated client and owner-scoped RLS; device history is stored in the browser profile. This does not provide multi-turn conversational context or automated memory extraction.

Managed multi-turn conversations are stored in RLS-protected PostgreSQL tables. The server loads at most eight recent exchanges, truncates each question/answer, and passes that context along with retrieved memories to the configured provider. Device-mode conversations use a separate IndexedDB database and local keyword matching; they do not use a model or synchronize with managed accounts. No automated extraction into long-term AI memory occurs.

Managed AI memories are manually entered separately from ordinary workspace records. The provider receives keyword-relevant records only when the account preference and each record's approval are enabled. Existing workspace retrieval and conversation context are controlled separately. No automatic extraction is implemented. A limited sensitive-term heuristic requests an additional acknowledgment before provider approval; it is not a comprehensive classifier.

Managed AI capture sends user-submitted text and browser time zone to the selected provider only after an explicit preview request. Provider output is schema-validated, then reviewed and edited by the user. Confirmation performs one scoped database transaction; no model-generated command executes automatically. This path does not create AI-memory entries or process attachments.

An optional assistant tool round allows at most two read-only, schema-validated calls for workspace search or due reminders. The server supplies the authenticated owner, executes scoped queries, includes records as sources, and asks the provider for one final answer. Tools default off and do not expose writes or arbitrary database access.

The assistant tool round may also return a validated unsaved reminder proposal when the account is writable. The existing editor performs the eventual user-approved save; the model never executes a write.

AI-memory semantic matching is separately opt-in and computes bounded ephemeral vectors through the configured embedding service at request time; it is not an indexed or cached AI-memory vector store. Failures fall back to keyword matching.

When separately enabled, managed conversations can request one AI-memory suggestion after a new answer. The suggestion is held in the browser session and uses the existing explicit review/save and approval flow; provider failures do not roll back the saved conversation turn.

Device-mode AI-memory management stores manual records and edit history in a separate IndexedDB database. With separate global and per-record approval, these records can be included in local keyword recall. They are not synchronized or transmitted to AI providers. Clearing site data removes them.

People records have a separate owner-scoped table and route handlers in managed mode and a separate IndexedDB store in device mode. Managed people can be included in assistant recall only after account-level and per-person approval; a later increment added reviewed one-time reminder drafts. Device contacts can be used in local keyword recall only with separate global and per-person approval; they are never sent to a provider by device mode.

People interactions use an owner-scoped table with a person/owner foreign key in managed mode. Device mode upgrades its people IndexedDB database to version 2, keeping contacts and interactions together so person deletion can remove both atomically.

Structured inventory details extend existing Item memories through an owner-scoped dependent table; they are not a replacement for notes and are not currently indexed for AI. Device mode stores details alongside existing memories and attachments in an upgraded IndexedDB database.

Inventory location history is written by a hardened database trigger in managed mode and by the same IndexedDB transaction as item-detail updates in device mode. History is deleted with structured details and is not currently indexed for AI.

The nested location directory uses an owner-scoped managed tree or workspace IndexedDB store. Item details copy a directory path as independent text, preserving historical snapshots when the directory changes. Parents are immutable and directory display is bounded to 500 entries.

Lending records are attached to structured item details in an owner-scoped managed table or the device workspace database. Deleting item details deletes loans. Person names are independent text; no messaging or automatic reminder is performed.

The finance ledger stores manually entered transactions in an owner-scoped managed table or a separate local IndexedDB database. Amounts are integer minor units in a supported two-decimal currency. It does not connect to banks, convert currencies or send transactions to AI.

Monthly finance totals aggregate the selected calendar month across all transactions, with separate currency and income/expense groups. Managed aggregation is invoker-security and device aggregation uses exact integers locally; no currency conversion is performed.

Subscription records use owner-scoped managed storage or a separate device IndexedDB database. Renewal dates and cancellation status are manually maintained; the application does not contact billing providers or create payment transactions.

Goals use an owner-scoped managed table or separate device IndexedDB storage. Progress and completion are user maintained; this increment does not create reminders or link to habits.

Habit check-ins are keyed by habit and an explicit calendar date. Managed storage uses owner RLS and a composite parent foreign key; device storage uses an IndexedDB transaction. Archive preserves history and delete cascades it. No scheduling or streak computation is included.

Journal entries use an owner-scoped managed table or separate device IndexedDB database. The editor stores plain text, and entries are not included in AI retrieval. There is no per-entry lock or end-to-end encryption.

Monthly category spending is grouped separately per currency and includes the top 20 categories plus a combined remainder. Managed calculations use an invoker-security database function; device calculations are local.

A monthly budget is keyed by month and currency. Its comparison uses the full monthly expense total in the same currency and arbitrary-precision integer arithmetic. Budgets do not block payments or recur.

Habit streaks count consecutive checked-in calendar dates ending on the selected day, querying at most 365 days with an explicit lower-bound label. UTC arithmetic avoids daylight-saving shifts.

Journal search uses literal case-insensitive substring matching and paginates in the database under invoker RLS, with query text in the POST body. Device searches operate locally; no AI is involved.

Subscription monthly estimates annualize weekly and monthly charges, add annual charges, then divide by 12 and round once per currency. They exclude cancelled records and are not a forecast of actual payment dates.

The workspace overview retrieves up to five active renewals in a 30-calendar-day window and reuses the per-currency estimated subscription cost. The date originates from the device and no automatic renewal scheduling occurs.

Habit history reads at most 30 calendar dates ending at the user-selected date under owner RLS or from local IndexedDB, and does not infer a schedule.

Goal milestones are independently completed records linked to a goal; they do not change numeric goal progress. Goal deletion cascades milestones in managed and device modes.

Journal mood filters combine with optional literal text search under owner RLS; device filtering runs locally and no AI provider is involved.

Goal priority and time horizon are optional metadata. Older edits preserve omitted fields, and a narrow missing-column fallback keeps base goal operations available before migration 033.

Habit schedules use a seven-bit weekday mask and serve as guidance; users can check in on any date. Existing streaks count consecutive calendar days, not scheduled occurrences. Older edits preserve omitted schedules.

Scheduled habit streaks apply the current weekday mask retrospectively over at most 365 calendar days, starting at the last scheduled day on or before the selected date. Schedule edits can change the displayed history.

Finance list type/currency filters are applied before managed pagination or locally in device mode; monthly summaries remain unfiltered.

The six-month expense trend aggregates owner-visible expenses per month and currency; bars are relative to the highest month within that currency. Device aggregation uses exact local integers.

Subscription expense drafts are transferred to the finance editor in the current browser session; they are not persisted until the user saves and are not linked to the source subscription.

A proposed next subscription renewal is calculated from the saved calendar date and billing frequency, then reviewed in the edit form. Month-end dates clamp; no renewal or payment occurs automatically.

The journal calendar selects a day and reads owner-scoped paginated entries or local device entries; its date grid can load owner-scoped per-day counts for the displayed month.

Journal tags are separate owner-scoped records and can be used as exact, case-sensitive journal search filters. Entry deletion cascades tags in managed and device modes.

Habit calendars read one month of owner-scoped check-ins or local device data and apply the current weekday schedule retrospectively. Calendar dates can be selected for the main check-in control.

A finance transaction can reference one existing File memory as its receipt. Managed links are owner scoped and cascade on file or transaction deletion. Device finance and workspace data use separate IndexedDB databases; a deleted file can leave a removable stale link. The picker contains currently loaded File memories only.

Finance transaction lists support inclusive date bounds combined with type and currency filters before pagination; summary calculations remain independent.

Finance text search matches literal substrings in description, category and notes before pagination, with managed search scoped by owner RLS and device search local.

Goal history records creation and changes to target, progress, unit or completion, starting when the feature is enabled. Managed snapshots are trigger-written; device snapshots share an IndexedDB transaction with the goal.

Goal–habit links are references, independent of progress and check-ins. Managed links cascade when either parent is deleted. Device goals and habits are in separate IndexedDB databases, so a deleted habit can leave a removable stale goal link.

Goal linked-habit pagination is available in managed and device modes; the unpaged managed API remains available for compatibility.

A reminder can produce a reviewed, separate next-day or next-week draft based on its current due time in the device time zone. This is not automatic recurrence.

The reminder calendar groups currently loaded reminder due times by device-local date and reuses existing reminder actions; it does not query external calendars.

The warranty overview reads owner-scoped item details or local device data and shows up to five expirations in a 30-day calendar window.

The lending overview reads owner-scoped or local records for overdue and upcoming dated outstanding loans; it does not send messages or notifications.

A reminder can be exported locally as a standalone iCalendar event snapshot; this is not a calendar sync integration.

Journal entries can reference existing File memories without copying them. Managed links cascade on parent deletion; device journal and workspace use separate IndexedDB databases, so a deleted file can leave a removable stale link.

The service worker caches only a public offline notice and uses it for failed same-origin navigations; workspace and API responses are not cached by this feature.

The workspace creation timeline filters and pages currently loaded memories locally; it does not represent version history or records from separate personal-management modules.

Plain-text file capture explicitly downloads or reads a .txt/.md file into the browser, validates bounded UTF-8 text, and prepares a separate unsaved note for review. It is not PDF/OCR extraction.

Quick Capture can use the browser speech-recognition API after a user action; final transcripts enter an unsaved draft. Browser/provider availability and audio processing are outside the app’s control.

The initial Connections view visualizes existing collection membership from loaded workspace records locally; it does not infer or persist graph relationships.

Recurring reminders use a schedule anchor distinct from the snoozed due time. Completion advances to the first future fixed 24- or 168-hour occurrence; editing the due time or saving repeat settings resets the anchor.

Tasks are a separate owner-scoped managed table or local IndexedDB store. The list and board display the current paginated task set; task dates do not schedule reminder delivery.

Subtasks belong to tasks and cascade on parent deletion; their completion state does not automatically change the parent.

Task snapshots record creation and qualifying changes after enablement, without recording subtask changes or backfilling earlier tasks.

Task calendar counts are owner-scoped or local and include every status. A selected date loads its tasks before pagination.

Task prerequisites are advisory directed edges. Managed insertion serializes cycle checks per owner; device insertion checks cycles inside a single IndexedDB write transaction.

Task focus sessions are transient browser timers based on the device clock and do not alter task status or send background alerts.

Reviewed AI-memory restoration compares the editable current snapshot and update timestamp before replacing it; the existing version trigger preserves the previous state. Device mode checks within one IndexedDB write transaction.


Appearance selection is browser-local (`memento.appearance`), independent of account and workspace data. A same-origin head script applies the saved light/dark/system choice before the body; system changes are observed in the browser. It does not contain personal data or require a database migration. Coverage of legacy module styling is still being expanded.


Recent memory searches are an in-memory workspace UI feature: at most five queries that opened a record are retained until reload. The session response exposes the authenticated owner ID so the UI can isolate this ephemeral state across managed account changes; no query history is stored in localStorage or a database. Older session responses lacking the ID do not enable managed history.


Global People search sends the query in a POST body and returns only ID, name and relationship from owner-filtered, paginated records. Search UI state is scoped to the current session owner; selecting a result opens the existing People name-filtered view, which retains its existing query transport. Device mode searches local People records.


Task title search uses a validated POST body and owner-filtered pages. Global results omit task notes and priority; the Tasks view separately requests full task records. Device mode filters local tasks. The task calendar is intentionally not filtered by the list search.


The managed global search palette uses a body-based POST and defaults to lexical memory search; its per-dialog semantic opt-in discloses that the query may be sent to the configured embedding service. Existing GET clients keep their previous behavior for compatibility. Other assistant retrieval paths retain their existing provider behavior.


Global Journal title search uses a validated POST body and owner-filtered pagination, returning only ID, title and entry date. Device mode filters local journal records; selection opens the existing filtered Journal list. The endpoint uses migration 026 and the managed list's existing text search uses migration 029; production deployment of both remains unverified.


Palette navigation commands derive their destinations from the shared sidebar navigation groups, with AI views filtered by access. Creation actions remain gated by write permission.


The overview's recent goals preview uses the existing first owner-filtered goals page or local goals store and displays at most three records. Its state is keyed to the active owner and opens the general Goals view.


The overview's recent habits preview uses the existing first owner-filtered habits page or local store, with check-ins and schedules evaluated for the device date. It displays at most three records and is keyed to the active owner.


Calendar grids, native module controls, finance progress bars and Connections graph marks share semantic theme tokens; these visual changes do not alter stored records or calculations.


Personal-management record rows share responsive wrapping, token-based action styling and hover surfaces; the styles do not change the underlying module actions.


Search and assistant compound input containers expose the shared focus ring when their text input is keyboard-focused; dialog controls use the shared light and dark tokens.


Collection labels use semantic foreground/background tokens with tested text contrast. Memory and reminder hover surfaces follow the current theme.


Workspace status messages use a responsive, wrapping feedback surface and a labeled dismiss control; their existing status announcement and timeout behavior are unchanged.


The overview groups the existing goal/habit and upcoming subscription/warranty/lending previews into responsive surfaces. The underlying owner-scoped or device data sources and actions remain unchanged.


Dashboard goal selection carries an owner-scoped in-memory ID to the Goals view. Managed mode re-reads by ID and owner with the existing classification fallback; device mode reads the local record. The selected view can return to the paginated list and does not place the ID in the URL.


Dashboard habit selection carries an owner-scoped in-memory ID to the Habits view. Managed mode re-reads the owner-filtered habit and selected-date check-in with the existing schedule fallback; device mode reads the local records. The selected view can return to the paginated list and does not place the ID in the URL.


Conversation UI retains its selected conversation in memory when history filtering excludes it; owner changes remount the UI, and managed conversations require a session owner ID. History presentation changes do not alter persisted turns, source provenance or provider behavior.


The dashboard finance preview uses the existing owner-scoped monthly summary or local aggregate, keyed to the current owner and device calendar month. It does not convert currencies or send finance data to an AI provider.
