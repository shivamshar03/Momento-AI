# Security boundaries

Managed APIs validate identity and account permissions; mutations validate input and origin. Queries execute with the authenticated role and owner claims; database RLS and private Storage policies provide additional isolation. AI provider keys are sealed server-side. Retrieved content is untrusted; provider instructions tell the model to ignore instructions in saved content. This is a mitigation, not a guarantee against prompt injection. With embeddings enabled, text is sent to the configured embedding provider; users must understand this before enabling it. Attachments are not automatically embedded. Device mode is accessible to anyone using the same browser profile and is not a private vault. No end-to-end encryption, AI-memory consent system or private vault is currently implemented. Test isolation in the actual target Supabase project before deployment.

Saved assistant answers may contain sensitive information. Saving requires an explicit user action. In managed mode, the history table uses per-owner RLS and account read/write restrictions; in device mode it is stored unencrypted in the browser profile. Saving a response does not give the assistant additional retrieval permissions.

Creating a managed conversation stores its messages in the account database. Sending a follow-up transmits bounded conversation history to the configured AI provider. Treat both retrieved records and earlier messages as untrusted model input. Deleting a conversation cascades to its turns. These controls are locally tested but require target-project isolation verification.

The AI-memory account setting defaults off and each new memory requires individual approval before provider inclusion. Administrators cannot change the account-level setting via the administration preference editor. A user must inspect content and provenance before approving it; the application shows heuristic warnings for certain credential, financial, identity and health terms, but cannot reliably detect all sensitive information. A separate acknowledgment is required for flagged memories before approval. Explicitly approved relevant records may be transmitted to the configured AI provider. This consent setting does not govern ordinary workspace retrieval, embeddings, or explicit conversation history.

AI capture transmits submitted text and the browser time zone to the configured provider after an explicit click. The text may contain sensitive information; the user must review it before submission. Model output is untrusted and is validated and shown for approval before any records are created. Prompt injection is not eliminated by these measures. A lost confirmation response may leave the result ambiguous; the interface disables blind retry and asks the user to check the workspace.

Read-only AI tools are opt-in and may send search results and due-reminder details to the configured provider. Tool names and arguments are validated; the owner comes only from authenticated server context, and operations use owner-scoped queries. Calls are limited to two per assistant request and cannot write, delete, send communications or run arbitrary SQL. Prompt-injection and inference risks remain; provider tool support and production isolation require live verification.

The opt-in assistant can also propose a reminder draft for writable accounts. The proposal tool has no database write capability; a user must open, review and explicitly save the existing reminder editor. Provider-generated dates and claims may be wrong. Reminder drafts in conversations are not retained after the current response. Update and destructive AI tools are not available.

Requesting an AI-memory suggestion sends the text explicitly entered by the user to the configured provider. Suggestions are treated as untrusted inferred drafts, not verified facts; they are not stored or approved for future AI use until the user acts. Model extraction may be inaccurate and heuristic sensitive warnings are incomplete.

New conversation turns keep IDs of AI memories supplied to the model. When loading conversations, titles are resolved only through the authenticated owner's RLS-scoped AI-memory query. Deleted or inaccessible memories do not reveal their titles; older turns do not have this source history.

A user may copy a conversation exchange into the memory-suggestion form. This does not transmit it until the user requests a suggestion; generated answers are explicitly labeled unverified and the input may be truncated. Users should remove sensitive or incorrect content before submitting or saving.

AI-memory version history stores prior content even after edits and is visible to the same owner, but is never selected for AI retrieval. Deleting a memory cascades to its history. The history trigger runs as a restricted security-definer function; direct authenticated inserts into history are denied. Verify isolation in the target Supabase project before production use.

Semantic matching of AI memories has a separate account-level opt-in. When enabled together with AI-memory access, up to ten individually approved memory texts and the question are sent to the administrator-configured embedding service for each recall. Vectors are not persisted by this code, but the external service may retain data under its own policies. This is separate from ordinary workspace embeddings.

The assistant may propose a workspace record for deletion review when AI tools are enabled. The proposed ID must be among already supplied owner-scoped sources and is checked against the authenticated owner. No deletion occurs in the tool: the existing UI requires a separate explicit delete and confirmation, and the authenticated endpoint enforces ownership. Model suggestions may be incorrect; conversation proposals are transient.

An optional automatic suggestion setting sends each new managed conversation exchange to the AI provider in an additional request. It defaults off and may incur additional cost. The resulting inferred draft remains in browser memory until the user reviews and saves it; no suggestion is automatically stored or approved for future AI use. Sensitive-data warnings are heuristic and users must review the exchange and suggestion.

AI update suggestions are drafts only. The server accepts only allowed fields for a record already in the owner-scoped sources, then the user must review and save the existing editor. The save uses an updated-time precondition with millisecond precision; this reduces stale overwrites but is not a globally unique version number. Type changes and automatic provider writes are not permitted.

Device-mode AI memories and their edit history reside unencrypted in the browser profile; anyone with access to that profile can read them. They are not sent to an AI provider by this feature and are deleted when browser site data is cleared.

Device AI-memory recall requires both the device preference and per-record approval. It performs local keyword search only and does not contact an external provider. Existing conversation answers may retain previously retrieved text after a memory is deleted; delete those conversations separately if desired.

People records can contain personal contact information. Managed records are owner-scoped by RLS and account write restrictions. Device records are unencrypted in the browser profile and are not synchronized. With separate account-level and per-person approval, relevant names, relationships, birthdays and notes may be sent to the configured AI provider. Email and phone fields are excluded, but notes can contain sensitive information. People are not indexed for semantic search.

People interactions are private, owner-scoped records and are not sent to the person or included in AI retrieval. Deleting a person deletes associated interactions. In device mode, contacts and interactions are stored unencrypted in the same browser-profile database.

New managed conversation turns can retain IDs of People records supplied to the provider; current names are resolved through owner-scoped RLS. Deleted contacts disappear from the reference list, but earlier generated answers can still contain their information and must be deleted separately if desired.

Device People recall requires both the local preference and per-person approval. It uses local keyword search only, excludes the dedicated email and phone fields, and never sends contacts to a provider. Notes may still contain sensitive information. Existing conversation answers can retain previous contact details after deletion; delete those conversations separately if needed.

Structured inventory details may contain serial numbers and purchase information. Managed details are owner-scoped and are not currently sent to AI or embedded. Device details reside unencrypted in the browser profile. Deleting the item or explicitly removing its details deletes the structured row; original item notes are separate.

Inventory location history stores old and new location text and is not currently included in AI retrieval. Managed history is owner-scoped and users cannot directly insert it; deleting structured details or the item removes its history. Device history is unencrypted in the browser profile.

Managed location directories are owner-scoped and subject to account write restrictions. Device locations are unencrypted browser-profile data. Directory names and paths are not currently included in AI retrieval.

Lending records may include personal names and notes. Managed records use owner RLS; device records are unencrypted in the browser profile. They are not currently sent to an AI provider.

Financial transactions can reveal sensitive information. Managed records use owner RLS and account access restrictions; device records are unencrypted in the browser profile. Transactions are not included in AI retrieval or automatically transmitted to a bank.

Managed monthly finance summaries use the caller’s RLS-visible transactions and do not pass financial data to an AI provider. Device totals are calculated locally.

Subscriptions may reveal spending patterns. Managed records are owner-scoped; device records are unencrypted in the browser profile. They are not sent to AI or billing providers by this feature.

Goals may contain personal information. Managed records use owner RLS; device records are unencrypted in the browser profile. Goals are not sent to AI by this feature.

Habits and check-ins may reveal personal routines. Managed records use owner RLS; device records are unencrypted in the browser profile. They are not sent to AI by this feature.

Journal entries can be sensitive. Managed entries rely on account authorization and RLS; they do not have separate password protection or end-to-end encryption. Device entries are unencrypted in the browser profile. This feature does not transmit journal text to AI providers.

Category spending uses only owner-visible transactions in managed mode and local records in device mode; it is not sent to an AI provider.

Managed budgets use owner RLS and account write restrictions; device budgets are unencrypted browser-profile data. Budget data is not sent to an AI provider.

Journal search is owner scoped. Search terms are sent in request bodies rather than URL query strings, although server or network infrastructure may have its own logging policies. This feature does not send journal searches to an AI provider.

Subscription estimates aggregate owner-visible records only and are not sent to an AI provider.

Managed goal milestones are owner-scoped; device milestones are unencrypted browser-profile data. They are not sent to AI by this feature.

Journal mood filtering is owner scoped and sends search/filter criteria in a request body, not a URL. Journal content is not sent to an AI provider by this feature.

Goal priority and time horizon use the existing owner-scoped goal policies and are not sent to AI by this feature.

Habit schedules use the existing owner-scoped habit policies and are not sent to AI by this feature.

Expense trends aggregate only owner-visible transactions and are not sent to an AI provider.

Journal calendar counts are owner scoped. The calendar does not send entries to AI.

Journal tags may contain sensitive information. Managed tags are owner scoped; device tags are unencrypted browser-profile data. They are not sent to AI.

Journal tag filters are owner scoped and sent in request bodies; they are not transmitted to AI by this feature.

Journal Markdown preview renders user input as React text rather than raw HTML; links are not activated. It does not send content to a provider.

Receipt links reference existing owner-visible File memories and do not transmit file contents to AI. Managed policies and composite owner foreign keys prevent cross-user linking. Device receipt links and files are unencrypted browser-profile data.

Finance CSV export is generated locally from the visible page and includes notes. Formula-like cell values are prefixed with an apostrophe to reduce spreadsheet formula execution risk; exported files are not encrypted by the app.

Managed finance search text is sent in request bodies and subject to owner RLS; this feature does not transmit transactions or queries to AI.

Goal history is owner readable; managed clients cannot directly insert, alter or delete snapshots. A restricted trigger records goal changes, and deleting a goal cascades history. Device history is unencrypted browser-profile data.

Goal–habit links use owner-scoped policies and composite owner foreign keys in managed mode. Device links are unencrypted browser-profile data and are not sent to AI.

Upcoming warranty data is owner scoped and is not sent to AI by the overview.

Lending overview records are owner scoped and are not sent to AI. Names are displayed as saved snapshots.

Reminder calendar export includes the reminder title and notes in an unencrypted local file. Importing it into a calendar service may share those details with that service. Text is escaped to prevent injected calendar properties.

Journal-linked files remain ordinary workspace File memories and do not gain separate password protection or end-to-end encryption. This feature does not send file contents or journal entries to AI, but the original File metadata remains available to normal workspace features. Device links are unencrypted browser-profile data.

The offline notice contains no private workspace data. Navigation responses and API traffic are never added to its cache.

Plain-text capture does not send content to an AI provider. If the user saves the proposed note, it becomes an ordinary workspace memory subject to normal search and AI retrieval settings. Managed extraction downloads the original File through a short-lived signed storage URL.

Browser voice capture is opt-in per session. The browser may send microphone audio to its speech service even in device mode; the app does not store audio. A user can separately choose AI preview, which sends the resulting text to the configured AI provider.

Reminder recurrence settings are owner scoped and require writable access. Managed notification actions still match the displayed due time; device recurrence is unencrypted browser-profile data.

Copying an AI-memory version creates an unapproved draft; prior consent is not inherited.

Tasks use owner-scoped RLS and writable-account restrictions in managed mode. Device tasks are unencrypted browser-profile data. Task notes are not sent to AI by this feature.

Task subtasks are owner scoped in managed mode and unencrypted browser-profile data in device mode.

Task history includes prior titles and notes. Managed history is owner readable and trigger written; device history is unencrypted browser-profile data. Deleting a task cascades its history.

Task calendar counts and date queries are owner scoped and do not send task content to AI.

Task dependency edges are owner scoped. Managed inserts go through a restricted owner-checked function; direct client inserts are not granted. Device edges are unencrypted browser-profile data.

Historical AI-memory restoration requires a review and explicit save. Approval for provider or local assistant use starts off; the existing sensitive-memory review applies if re-enabled. Conditional updates reject changed snapshots.


Managed palette memory queries are sent in a POST body and semantic retrieval is off until the user enables it for that dialog. Enabling it can send the query to the configured embedding service. Legacy GET search clients and other assistant paths preserve their existing behavior and should be reviewed separately.
