# Implementation progress

## Audit and gap analysis — 3 December 2026

This repository is one Next.js App Router application. Managed workspaces use Supabase Auth, PostgreSQL RLS, private Storage, a leased job queue and optional pgvector embeddings. Device workspaces use IndexedDB and local keyword search. The assistant answers from retrieved records and returns sources. Credentials for configured providers are encrypted server-side. Reminder delivery uses Supabase Cron and pg_net to invoke the protected Next.js worker; there is no Vercel cron entry. Existing data and the Memento UI name remain unchanged.

| Area | Existing state | Main gaps |
| --- | --- | --- |
| Memory and AI | Notes, items, links, files, reminders; searchable, editable, deletable; retrieval-based answers with sources | Persistent conversations, extraction, consent, source/importance and conflict metadata; verified vs inferred labels |
| Capture | Structured editor, file attachment, existing create button | Natural-language extraction, confirmation of multiple changes, voice, clipboard and image understanding |
| Search | pgvector jobs and configurable embeddings, local search; database full-text search added in this increment | Metadata filters, relevance explanation, document OCR and coverage of future modules, full pagination and keyword substring matching |
| Personal management | Partial People, inventory, lending, finance, subscriptions, goals, habits and journal workflows | Advanced workflows, integrations, calendar and remaining capabilities |
| Productivity and intelligence | Due reminders, notification actions, brief assistant response | Recurrence, tasks, reports, knowledge graph, timeline and historical versions |
| Security and platform | Auth, RLS on memories, private attachments, per-account feature flags and server-side encrypted provider secrets; installable PWA and push | Private vault, step-up auth, offline shell, security audit, comprehensive isolation and performance testing |
| Integrations | Gmail app-password delivery; configurable OpenAI-compatible model providers | OAuth calendar/drive, GitHub, other integrations and native Anthropic support |

## Prioritized plan

1. Foundation: database-backed hybrid search and explicit capture entry point; consent and provenance model for AI memory; validated, preview-first capture and restricted tool execution; isolation tests.
2. Personal management: introduce owner-scoped migrations and real workflows for people, inventory, lending, finance, subscriptions, goals and habits, incrementally.
3. Productivity: tasks, calendar, briefings, document processing and voice; add scheduling only with documented provider requirements.
4. Intelligence: consent-aware knowledge graph, history and timeline; multi-provider capabilities.
5. Production: independently designed vault, security review, offline strategy, integrations and deployment verification.

## Phase 1 — in progress, not complete

**Implemented in this increment:** managed search now performs owner-scoped, ranked PostgreSQL full-text search with bounded candidates, combines it with optional vector results, and falls back to full-text search if the embedding provider fails. Added a repeatable index migration. Quick Capture now accepts pasted or typed text or a URL, creates an editable draft locally, and requires an explicit save; use the top-bar button or Ctrl/⌘ + Shift + K. Shortcuts do not replace an open dialog. This is not AI extraction or multi-record capture.

**Files:** `database/004_search.sql`, `src/lib/search.ts`, `src/lib/server/repository.ts`, `src/lib/server/ai.ts`, `src/components/workspace.tsx`, `tests/search.test.ts`, `src/lib/capture.ts`, `src/components/dialogs.tsx`, `tests/capture.test.ts`, and project documentation.

**Migration:** apply `database/004_search.sql` to the same Supabase database after 001 and 003. Search works without the index but can be slower. No data is deleted. No new environment variables or Vercel changes. Optional semantic search still requires `EMBEDDING_URL`, `EMBEDDING_API_KEY`, `EMBEDDING_MODEL`, a compatible 1,536-dimensional model, and the existing indexing worker. Saved text is sent to the configured embedding provider when indexing is enabled.

**Limits:** PostgreSQL `simple` full-text search matches lexemes rather than arbitrary substrings; semantic results are limited to the five nearest indexed records and need successful embedding generation. File contents are not extracted. External provider availability and actual Supabase RLS/deployment cannot be verified by local tests alone. Device mode remains local keyword search. Workspace and managed conversation search support server-side pagination; device-mode search remains local. AI capture can propose multiple text-based records for review; it cannot process files, audio or images.

**Validation:** typecheck, lint, 36 automated tests (including index migration and hybrid ranking), and production build were run locally. The migration and queries were exercised with PGlite; production Supabase and external services were not tested.

**Remaining:** design explicit AI-memory permissions and sensitive-data handling; versioned memory provenance and deletion; authenticated conversation storage; safe extraction with user confirmation; server-side tools with validated inputs and explicit action approval; improve search coverage, filters and pagination; run two-account integration checks against an isolated Supabase project. Phase 1 must not be marked complete until these are implemented and verified.

### Follow-up verification

Reviewed the previous foundation work and added a preview-first, local single-record capture workflow. Fixed shortcuts replacing an open dialog and prevented stale search results from appearing after the query changes. No additional migration, environment variables, Supabase configuration, Vercel configuration or external service is needed. AI-assisted multi-record capture and all other Phase 1 gaps remain open. Verification: typecheck, lint, all 37 tests, and production build. Tests include draft validation, search migration and hybrid ranking. Live Supabase, external provider and browser end-to-end testing were not performed.

### Saved assistant answers — Phase 1 increment

Users can explicitly save a single assistant question and answer, search the latest 100 saved entries, reopen, rename, and delete them. Managed mode uses owner-scoped RLS in `005_assistant_history.sql`; device mode stores entries in the browser. Saving is opt-in. Saved answers do not supply conversation context, do not extract memories, and are not a persistent multi-turn conversation system. References are stored as record IDs and resolve only while the underlying records remain available. Answers and questions can contain sensitive information; users choose whether to save them. Production migration application remains unverified. No new environment variables, Vercel settings or external service are required.

### Search metadata filters — Phase 1 increment

Workspace search now supports type and collection filters applied to managed full-text and vector retrieval before candidate limits, with matching local filtering, update dates and incremental result display. At the time of that increment, results were bounded to 50 lexical and 5 semantic candidates; the later pagination increment supersedes this limit for text matches. No new migration or configuration is required.

### Managed multi-turn conversations — Phase 1 increment

Connected writable accounts can create, list, search titles and messages, rename and delete conversations and ask follow-up questions. Answers and source record IDs persist under owner-scoped RLS. The server retrieves the latest eight exchanges, truncates each answer to 2,000 characters, and sends that context and retrieved memories to the configured AI provider. The user is informed of this transmission. Conversation deletion cascades to turns. Existing single saved answers remain independent. When no provider key is configured, the existing non-generative fallback still applies.

Migration `006_conversations.sql` depends on 001 and 003; PGlite tests validate owner isolation, read-only restrictions and cascade behavior. Its production application remains unverified. No new environment variables or Vercel configuration are required. Limitations: managed conversation mode; list is limited to 100 and history to the latest 200 turns; managed search matches literal text across titles and messages but is limited to the most recent 100 matches per field; simultaneous messages may use the same prior context; no streaming, automated memory extraction, or explicit AI-memory consent. Live provider and browser end-to-end behavior require verification. This does not complete Phase 1.

### Conversation search — Phase 1 increment

Managed conversation search now checks titles, questions and answers on the server with owner filtering and escaped literal wildcard characters. Each matching field is bounded to 100 recent matches; results are merged and limited to 100 conversations. This is not server-side pagination. No new migration or configuration is required. Focused conversation tests, typecheck and lint passed locally.

### Device-mode conversations — Phase 1 increment

Device workspaces now store conversations in a separate IndexedDB database, including multiple turns, search, rename and deletion. Answers use existing local keyword search with a previous-question fallback when the current question has no matches; there is no generative model or account synchronization. Device content is accessible to anyone using the same browser profile and is lost when site data is cleared. No migration, credentials or external service is required. Focused IndexedDB tests, typecheck and lint passed. The broader AI-memory, smart capture and pagination work remains incomplete.

### Manual AI memories with consent — Phase 1 increment

Connected accounts can manually create, search, edit and delete AI memories with category, user-entered provenance, confidence label and importance. The feature does not auto-extract memories or claim that labels are independently verified. Both the account preference (off by default) and each memory's approval checkbox (off by default) are required before a relevant memory is passed to the configured provider. Administrators cannot change the account-level consent through the administration preferences form. Existing workspace memories and explicit conversation context have separate existing provider behavior; this setting governs only the new AI-memory records. Model requests select up to ten keyword-relevant approved records from the first 100 ordered by importance and update time; briefings can include up to ten. Saved record titles are identified alongside ordinary assistant answers; subsequent work added source IDs for new conversation turns.

`database/007_ai_memories.sql` depends on migrations 001 and 003 and has local PGlite owner-isolation and read-only tests. Its production application remains unverified. No new environment variable or Vercel change is required. This is not automatic memory extraction, comprehensive sensitive-information detection, indexed semantic AI-memory search, conflict detection, version history, device-mode AI memory, or full provenance verification. Users must review sensitive text before granting approval. Existing embeddings only cover ordinary workspace records. Test real provider behavior and two-account isolation in a non-production Supabase environment before deployment.

### Sensitive-memory review — Phase 1 increment

Manual AI memories receive limited, locally evaluated heuristic warnings for selected credential, financial/identity and health terms. If a flagged memory is approved for provider use, the UI and API require a separate explicit acknowledgment. Changing a form field resets the acknowledgment. Warnings are not comprehensive and do not guarantee sensitive content will be detected; user review remains necessary. No migration or new configuration is required. Focused tests, typecheck and lint passed.

### AI-assisted capture preview — Phase 1 increment

Managed writable accounts can explicitly send capture text to their configured AI provider for a structured preview of up to ten notes, items, links or reminders. The preview can be edited or pruned before a separate confirmation saves records atomically in one owner-scoped database transaction. Provider output and the confirmed batch are validated; uncertain dates should be represented as notes, but users must check all suggestions and reminder times. A connection failure after confirmation is treated as ambiguous and the UI disables blind retry to reduce duplicate records. No automatic AI-memory entry, attachment, background operation or external communication is created. The original manual capture remains available.

No migration or new environment variable is required. AI preview needs a configured provider and is unavailable in device mode; existing Groq fallback may be used when configured. Provider behavior, extraction accuracy, ambiguous date handling and browser end-to-end flow were not live-verified. Prompt instructions treat captured text as untrusted but cannot guarantee immunity from prompt injection; preview and explicit confirmation remain mandatory safeguards. Image, voice, document extraction, duplicate/conflict detection, and AI tool calling remain incomplete. Focused batch validation, typecheck and lint passed.

### Workspace search server pagination — Phase 1 increment

Managed workspace search now requests pages of ranked PostgreSQL text matches, with up to five semantic matches reserved at the beginning and excluded from lexical pages. Type and collection filters apply before paging. The original array API remains available when no page parameter is supplied. Device-mode filtering and paging remain in-browser; a later increment added managed conversation pagination. Embeddings are requested again for each page, and changing data or an embedding-service outage between pages can change results; offsets are not a stable snapshot. No migration or new credentials are required. Focused page-window tests, typecheck and lint passed; live Supabase and provider behavior were not tested.

### Conversation search database pagination — Phase 1 increment

Managed conversation title and message search now uses a SECURITY INVOKER PostgreSQL function that applies owner RLS before paging. The UI requests 20 conversations at a time, with an additional row to detect a next page; matching treats wildcard characters literally. The legacy array API remains available. Device-mode conversation search remains bounded and local. Offset pages are not a stable snapshot if records change while browsing. `008_conversation_search.sql` depends on 006 and requires production application; PGlite tests cover multiple pages, literal matching and cross-user isolation. Live Supabase verification is pending.

### Opt-in read-only AI tools — Phase 1 increment

Managed users can enable read-only assistant tools in Preferences. The configured provider may request at most two validated `search_memories` or `list_due_reminders` calls in one assistant request. The authenticated owner is supplied by the server, never by model arguments; searches and reminders use owner-scoped repository operations. Tool outputs may be sent to the provider, and returned workspace records are included in answer sources. The setting defaults off and administrators cannot change it through the administrator preferences editor. No tool can write, delete, send messages, access arbitrary URLs or run SQL. This is a bounded read-only subset, not the complete tool-calling roadmap; destructive operations and their confirmation flow remain unimplemented. Some configured providers may not support OpenAI-compatible tool calling; their failures surface to the user. Prompt injection remains possible despite treating records as untrusted input.

No new migration or environment variable is needed. Focused argument validation and owner-injection tests, typecheck and lint passed. Actual provider tool calls and two-account integration against deployed Supabase have not been verified.

### AI-memory duplicate and conflict warnings — Phase 1 increment

The manual AI-memory editor now warns when loaded memories have identical normalized content or the same title with different content. The user can keep either or both; no records are merged or overwritten automatically. This is a local heuristic over the currently loaded page(s) of memories, not semantic duplicate detection or proof of a contradiction. No new migration or configuration is needed. Focused tests, typecheck and lint passed.

### Assistant reminder proposals — Phase 1 increment

When AI tools are enabled for a writable managed account, the provider can propose a schema-validated reminder draft with a UTC due time. The server does not create a reminder: the UI marks it unsaved and opens the existing editor so the user must review and explicitly save it. The model is instructed not to claim scheduling and to ask about ambiguous dates. The server rejects invalid fields, unexpected owner arguments and read-only accounts. Suggestions returned in a conversation are available only for the current response and are not persisted as proposals; reopening a conversation shows the answer but not its prior draft. The provider cannot update or delete records through this tool. Tool-calling provider behavior and browser end-to-end approval are not live-verified. No migration or configuration change is required; focused validation tests, typecheck and lint passed.

### Reviewed AI-memory suggestions — Phase 1 increment

A connected writable account can explicitly send text to its configured provider to request one AI-memory suggestion. The response is validated, labeled inferred with source provenance, and opens in the editable memory form; it is not stored until the user saves it and is never approved for future AI use automatically. The user must review sensitive text before sending and can independently approve provider use after reviewing the suggestion. No autonomous conversation extraction, multi-suggestion extraction, automatic approval or verified-fact detection is implemented. The feature requires an existing configured AI provider; no new migration or environment variables are needed. Focused suggestion validation tests, typecheck and lint passed; live provider and browser end-to-end behavior remain unverified.

### Conversation AI-memory source references — Phase 1 increment

New managed conversation turns persist the IDs of approved AI memories supplied to the model. The UI shows current titles resolved through an owner-scoped query and links to AI-memory management; deleted or unavailable sources are not shown. Previously saved turns have no recorded AI-memory references. Up to 100 distinct source titles are resolved when loading the latest 200 turns. The label means the memory was supplied, not that the model demonstrably used it. `009_conversation_ai_sources.sql` depends on 006 and 007, preserves existing turns, and has local migration/source-resolution tests. Production application and live Supabase isolation remain unverified.

### Conversation-to-memory suggestion — Phase 1 increment

A managed conversation exchange can be copied into the existing AI-memory suggestion form through an explicit action. The text is labeled as containing an unverified assistant response and limited to 12,000 characters. It is not sent to a provider until the user separately requests the suggestion, and no memory is saved or approved without subsequent review. This is not automatic background extraction. Focused bounded-input tests, typecheck and lint passed; provider behavior and browser end-to-end flow remain unverified. No migration or new environment variable is required.

### AI-memory version history — Phase 1 increment

Editing a managed AI memory now stores its previous content, category, provenance, confidence, importance and approval state in an owner-scoped history table. The editor provides a read-only History view, including for read-only accounts. An unchanged update creates no version; deleting the memory cascades to its history. Historical values are not used in AI retrieval and cannot be restored automatically. Earlier edits made before migration 010 cannot be recovered. `010_ai_memory_versions.sql` depends on 007, was tested locally for version creation, owner isolation, read-only access and cascade deletion, and its production application is unverified. No new environment variables are needed.

### Conversation migration compatibility — Phase 1 fix

When the specifically named search function from migration 008 is absent from the database/schema cache, managed conversation lists fall back to the prior owner-scoped, 100-result search and show a limitation notice. When the specifically named source-ID column from migration 009 is absent, turns can still be read and saved without persistent AI-memory source history; the current response warns that source history was not saved. Permission errors and unrelated schema errors do not trigger fallback. These safeguards preserve existing conversations during staged deployment; apply and verify both migrations for complete functionality. No migration or configuration change is introduced by this fix. Focused fallback-selection tests, typecheck and lint passed; actual PostgREST error behavior remains to be verified in the target project.

### Local migration-chain and isolation regression

A PGlite integration test now applies migrations 001 and 003–010 in dependency order around an existing workspace record. It checks that the record survives, a failed multi-record insert leaves no partial row, and two authenticated users cannot read one another's seeded memories, assistant history, conversations, AI memories or versions. Migration 002 remains covered separately by the scheduler test. This uses local simulated Auth/Storage schemas and does not verify a deployed Supabase project, signed storage URLs, provider calls or Vercel.

### Opt-in semantic AI-memory recall — Phase 1 increment

Managed users can separately opt in to semantic matching of AI-approved memories through the administrator-configured embedding service. For each assistant recall, the server may send the question and at most ten approved AI-memory records to that service, rank returned vectors, and combine up to three semantic matches with keyword matches. A missing or failed embedding service falls back to keyword matching. The feature uses ephemeral on-demand vectors, does not index or cache AI-memory embeddings, examines only the first ten candidates ordered by importance/update time, and can incur up to eleven additional embedding requests per question. It is not scalable indexed pgvector search and the provider receives sensitive text approved for AI. It requires the existing 1,536-dimensional embedding configuration and account/global/per-record consent; no new migration or environment variable is needed. Focused vector tests, typecheck and lint passed; live embedding service behavior remains unverified.

### Assistant deletion-review proposals — Phase 1 increment

With AI tools enabled for a writable managed account, the provider can propose reviewing a workspace record for deletion. The server validates the UUID, requires it to be among owner-scoped source records already supplied to the model, and checks ownership again. The tool never deletes the record. The user must open the existing record detail and explicitly choose and confirm deletion. Proposals in conversation turns are transient and disappear when reloading the conversation. This does not implement automatic deletion, bulk changes, AI-memory deletion, or arbitrary action tools. A model may propose an incorrect record; the user must review it. No new migration or configuration is required. Focused argument validation, typecheck and lint passed; live provider behavior and the browser approval flow are unverified.

### Opt-in automatic conversation-memory suggestions — Phase 1 increment

Managed users can opt in to an automatic, unsaved AI-memory suggestion after each newly generated conversation turn. The question and unverified answer (bounded to 12,000 characters) are sent to the configured provider in a separate request, potentially incurring additional cost. The draft remains only in the current browser component session; it is not persisted or approved for future AI use until the user reviews and saves it. Suggestion failures do not discard the saved conversation answer. The option defaults off and administrators cannot enable it through account preference editing. Device-mode conversations do not use this feature. No new migration or environment variable is required. The default setting, typecheck and lint passed locally; automatic provider calls, sensitive-data behavior and browser approval have not been live-verified. This is a single suggested memory per turn, not comprehensive multi-memory extraction.

### AI-memory management pagination — Phase 1 increment

Managed AI-memory search now requests owner-scoped pages from a SECURITY INVOKER PostgreSQL function. It searches title, content, category and provenance with literal substring matching and returns 20 entries per page. Duplicate and conflict warnings still inspect only currently loaded records. If migration 011 is absent, the app falls back to the prior most-recent 200-record list and shows a limitation notice; permission errors do not trigger fallback. Offset pages may shift if data changes. `011_ai_memory_search.sql` depends on 007 and has PGlite migration-chain, pagination, literal matching and two-user isolation tests; its production application is unverified. No new environment variables are required.

### Assistant record-update proposals — Phase 1 increment

With AI tools enabled for a writable managed account, the provider may propose changes to an already supplied owner-scoped record. The server validates the proposed fields and existing record type; no tool writes to the database. The user opens the prefilled editor, reviews the changes and explicitly saves. AI-proposed edits include a millisecond-precision updated-time precondition so a record changed since the proposal is rejected rather than silently overwritten. This is optimistic protection, not a full version counter; simultaneous updates within one millisecond may not be distinguishable. Proposals are transient in conversation turns. The editor also preserves unchanged reminder timestamps and pre-fills suggested reminder dates. Type, completion state and pin state cannot be changed through this proposal. Focused schema, optimistic-check and owner-isolation tests, typecheck and lint passed. Live provider behavior and browser approval flow remain unverified. No migration or new environment variable is required.

### Device-mode AI-memory management — Phase 1 increment

Device workspaces can manually create, search, edit and delete AI-memory records and inspect prior edits in a separate IndexedDB store. They remain in the browser profile, are not encrypted by this feature, are not synchronized with managed accounts, and are lost when site data is cleared. A later increment added separately consented local assistant retrieval for individually approved device AI memories. These records are not sent to a provider; AI-generated suggestions remain managed-only. The existing device conversation and normal memory stores are unchanged. No database migration or service is needed. Focused IndexedDB tests, typecheck and lint passed.

### Consented device AI-memory recall — Phase 1 increment

Device users can enable local AI-memory search in Preferences and individually approve records for local recall. Both controls default off. The local assistant and device conversations then match approved AI memories by keywords without contacting a provider. Conversation turns persist source IDs, resolve current titles on load, and no longer display titles for deleted records. Historical conversation answers may still contain previously retrieved memory text after the original memory is deleted; users can delete the conversation separately. Device data remains unencrypted in the browser profile. There is no semantic matching, model inference or managed-account synchronization. Focused IndexedDB tests, global and per-record consent checks, typecheck and lint passed. No migration or external configuration is required.

## Phase 2 — independent work begun; Phase 1 remains incomplete

### People records

Managed and device workspaces can create, search by name, edit and delete people with relationship, email, phone, birthday and notes. Managed data uses owner-scoped RLS and server pagination; device records remain in a separate local IndexedDB database. Deletion requires confirmation. Later increments added consent-based managed AI recall, interaction history and reviewed one-time reminder drafts. Profile pictures, custom fields, automatic recurring reminders, timeline integration and the rest of the People Manager roadmap remain incomplete. `012_people.sql` depends on 003, has local migration-chain and two-user/read-only isolation tests, and its production application is unverified. No new environment variables or services are required. Focused validation and IndexedDB tests, typecheck and lint passed; production and browser end-to-end behavior remain unverified.

### Reviewed one-time birthday reminders — Phase 2 increment

A person with a birthday can prepare a one-time reminder draft through the existing reminder editor in managed or device mode. The next occurrence defaults to 9:00 AM in the device time zone; February 29 uses February 28 in non-leap years. The user must review and save the draft. This does not automatically create, repeat, update or remove reminders when contact details change, and it does not add anniversary or follow-up scheduling. No new migration or service is required beyond the existing reminder setup. Focused date/leap-day tests, typecheck and lint passed; browser and production scheduling behavior were not verified.

### People interaction history — Phase 2 increment

Managed and device users can record, edit, view and delete dated interactions for a person. Deleting a person removes its interactions; device deletion uses one IndexedDB transaction. Device storage upgrades the existing people database from version 1 to 2 without replacing existing contacts; if another tab blocks the upgrade, the user is asked to close it. Managed records use owner-scoped RLS and a composite person/owner foreign key. Lists show the latest 100 interactions; pagination, attachments, AI search and automatic follow-up reminders remain incomplete. `013_people_interactions.sql` depends on 012 and its production application is unverified. Focused IndexedDB upgrade/cascade and PGlite owner/read-only isolation tests, typecheck and lint passed; browser and live Supabase behavior remain unverified.

### Reviewed one-time follow-up reminders — Phase 2 increment

A person can be used to prepare a follow-up reminder in the existing editor. The draft defaults to the next day at 9:00 AM in the device time zone and must be reviewed and explicitly saved. It does not send a message, repeat automatically, or stay linked to later changes in the contact. The People action layout now wraps on narrow screens. No migration or new service is required. Focused next-day/year-boundary tests, typecheck and lint passed; browser layout and production delivery remain unverified.

### Extended people profiles — Phase 2 increment

People records now support occupation, interests and an anniversary date in managed and device modes. Existing API clients that omit the new fields preserve their existing values when editing. Existing device records receive empty defaults without a storage rewrite. When migration 014 is missing, recognized missing-column errors fall back to the old profile fields, the UI disables the new fields and displays a setup notice; attempts to save nonempty new fields return an actionable error rather than discarding them. Permission and unrelated database errors do not trigger fallback. `014_people_profile.sql` depends on 012 and adds nullable/defaulted fields without removing data. Focused PGlite migration/RLS, compatibility, legacy-client and IndexedDB upgrade tests, typecheck and lint passed. Production migration application, live PostgREST fallback and browser flow remain unverified. A later increment added reviewed one-time anniversary drafts; automatic recurring reminders remain incomplete.

### Reviewed one-time anniversary reminders — Phase 2 increment

People with an anniversary date can prepare a one-time reminder in the existing editor. The next occurrence defaults to 9:00 AM in the device time zone; February 29 uses February 28 in non-leap years. The user must review and save it. The reminder does not repeat automatically or stay linked to the contact. No new migration or service is required beyond the existing People profile and reminder setup. Focused date tests, typecheck and lint passed; browser and production scheduling were not verified.

### Consented People recall — Phase 2 increment

Managed users can separately enable People access in Preferences and approve individual contacts. Only when both controls are enabled may the assistant send relevant approved names, relationships, birthdays and notes to the configured AI provider; email and phone fields are excluded, but notes can contain sensitive information. Recall examines up to the 100 most recently updated approved contacts using keyword matching and selects at most five. Briefings may include up to five approved contacts. Current answers identify supplied people; a later increment records People source IDs for new conversation turns. Administrators cannot change the account-level consent through the administration preferences editor. Device contacts were added to separately consented local keyword recall in a later increment; interaction history is not included. `015_people_ai_consent.sql` depends on 012 and defaults every contact to not approved. When it is absent, recognized missing-column errors preserve older contact operations and show a setup notice; permission errors do not trigger fallback. Focused consent/default, migration-chain, RLS and compatibility tests, typecheck and lint passed. Live provider, PostgREST fallback and two-account Supabase behavior remain unverified.

### Conversation People source references — Phase 2 increment

New managed conversation turns retain IDs of People records supplied to the model. On reload the server resolves up to 100 current names through an owner-scoped query; deleted or inaccessible contacts are not shown. Previously saved turns have no People source IDs, and saved answers can still contain previously generated contact information after a person is deleted. If migration 016 or its prerequisite 009 is absent, narrowly recognized missing-column errors preserve conversation access and warn when a new response cannot retain People source history. `016_conversation_people_sources.sql` depends on 009 and 015, preserves old turns, and passed local migration, resolution and fallback tests; production and live PostgREST behavior are unverified.

### Consented device People recall — Phase 2 increment

Device users can separately enable People access in Preferences and approve individual contacts for local keyword recall. Both controls default off. The local assistant and device conversations can then use relevant names, relationships, birthdays and notes; dedicated email and phone fields are omitted. No provider is contacted and no contact data is synchronized. Conversation turns retain contact IDs and resolve current names locally; deleting a contact removes its source label but does not erase previously generated conversation answer text. Interaction history, semantic matching and cross-device sync remain unavailable. Focused IndexedDB tests for global and individual consent, source resolution and deletion, typecheck and lint passed. No migration or new service is required.

### Structured item details — Phase 2 increment

Existing Item records can now store a separate current-location text, purchase date, INR price in exact paise, serial number and warranty expiry. Users can edit or explicitly remove those details from the item detail view; original item notes are unchanged. Managed storage uses an owner-scoped table and a composite owner/item foreign key; it rejects attaching details to non-Item records and prevents changing an item type while details exist. Deleting the item removes its details. Device storage upgrades the existing workspace IndexedDB database without replacing saved memories or files and deletes details atomically with the item. Users may need to close other tabs if the local database upgrade is blocked.

`017_inventory_details.sql` depends on 001 and 003; PGlite tests cover owner isolation, parent type, type-change guard and cascade. Its production application is unverified. Focused money/date, device-upgrade and migration-chain tests, typecheck and lint passed. Structured details are not currently indexed or sent to AI. Location is stored as free text; later increments added a nested directory, location history and a reviewed warranty reminder. Custom attributes, images, related invoices, non-INR item prices and QR codes remain incomplete. Live Supabase and browser end-to-end verification remain outstanding.

### Inventory location history — Phase 2 increment

Changing a structured Item location now records the previous and new free-text locations in managed and device modes. Users can view the latest 50 changes from item details. Only changes after migration/upgrade are recorded; no earlier history is fabricated. Managed history is owner-scoped, inserted by a hardened trigger and removed when structured details or the item are deleted. Device history is stored in the workspace IndexedDB database and removed in the same transaction as details or item deletion. It is not available to AI retrieval and does not implement bulk moves or history editing; a later increment added a nested location directory. `018_inventory_location_history.sql` depends on 017 and its production application is unverified. Focused PGlite ownership/trigger/cascade tests, IndexedDB v1/v2 upgrade tests, typecheck and lint passed; real browser upgrade and live Supabase behavior remain unverified.

### Nested location directory — Phase 2 increment

Managed and device users can create nested places, rename them and delete leaf entries; parents are immutable to avoid cycles. The directory shows up to 500 entries. Item editing can copy a saved path into the existing free-text location field. These paths are snapshots, not links: directory renames or deletions never rewrite item details or their history. Paths longer than 500 characters cannot be copied. No automatic organization, item-to-directory relationship, reparenting, bulk movement or AI retrieval is implemented. `019_locations.sql` uses owner-scoped RLS and an invoker parent guard; its production application remains unverified. Local PGlite tests cover ownership, cycles, deletion and account cascade; IndexedDB upgrade tests cover preservation of existing inventory and history. Typecheck and lint passed; actual browser and live Supabase behavior remain unverified.

### Reviewed warranty-expiry reminders — Phase 2 increment

A structured item with a future warranty expiry can prepare a one-time reminder draft at 9:00 AM on the expiry date in the device time zone. The user must review and save the draft; dates whose 9:00 AM has passed require creating a reminder manually. The reminder is not linked to the item and does not automatically update, repeat or delete when warranty details change. No migration or new service is required. Focused date-validation tests, typecheck and lint passed; browser review and production delivery remain unverified.

### Item lending history — Phase 2 increment

Managed and device users can record items lent or borrowed, the other person's name, loan and expected return dates, notes and returned status. Records are editable and individually deletable with confirmation. The latest 100 records per item are shown; names are free text and do not link to People. Saving structured item details is required first. Removing item details or the item also removes lending history; the confirmation states this. No contact messages, automatic reminders, global lending dashboard or AI retrieval are implemented. `020_inventory_loans.sql` depends on 017 and 018 and is unverified in production. PGlite tests cover owner isolation and cascades; local IndexedDB tests cover version 4 upgrade, data preservation and deletion. Full typecheck, lint, 82 tests and production build passed; live Supabase and browser flow remain unverified.

### Reviewed lending return reminders — Phase 2 increment

An outstanding lending record with a future expected date can prepare a one-time reminder at 9:00 AM on that date in the device time zone. The existing editor requires explicit review and save. The reminder includes the person's name in its notes and is not linked to the lending record; later edits, return or deletion do not change it. Dates whose 9:00 AM has passed require manual reminder creation. No new migration or service is required. Focused draft, date and IndexedDB tests, typecheck and lint passed; browser review and production notification delivery are unverified.

### People name picker for lending — Phase 2 increment

The lending form can search the existing managed or device People directory and copy a selected name, with pagination and manual entry still available. The name is a snapshot, not a contact reference: subsequent changes or deletion in People do not modify lending records. The search does not send information to the contact or an AI provider. It uses existing owner-scoped People access and does not require a migration. Typecheck, lint and existing People/lending tests passed; interactive browser and live Supabase flows remain unverified.

### Manual income and expense ledger — Phase 2 increment

Managed and device workspaces can create, edit, paginate and explicitly delete income and expense transactions with a date, category, description and notes. Each transaction uses INR by default or USD, EUR or GBP; all four currencies use two decimal minor units, stored as bounded integers without conversion. Managed records use owner-scoped RLS and write restrictions; device records live in a separate unencrypted browser-profile database and are not synchronized. No bank integration, recurring transactions, receipt extraction, budgets, charts, AI retrieval or cross-currency totals are included. `021_finance_transactions.sql` depends on 003 and has not been verified in production. Local tests cover validation, device persistence/pagination, migration chain, two-user isolation and read-only permissions; browser and live Supabase behavior remain unverified.

### Monthly finance totals — Phase 2 increment

The finance view can summarize all income and expense transactions for a selected calendar month, grouped separately by currency. Managed aggregation runs in an invoker-security function subject to owner RLS; device aggregation is local. Amounts are summed as arbitrary-precision integers and displayed without currency conversion. The month is interpreted as calendar dates, without a time-zone conversion. Category breakdowns, budgets and recurring expenses remain pending. If migration 022 is unavailable, the summary reports an error while ledger operations remain usable. `022_finance_monthly_summary.sql` depends on 021; production application is unverified. Focused amount, calendar, two-user isolation and migration-chain tests, typecheck and lint passed. Live Supabase and browser behavior remain unverified.

### Manual subscriptions — Phase 2 increment

Managed and device workspaces can create, edit, paginate and delete subscription records with a name, amount, currency, billing frequency, renewal date, notes and cancellation status. Amounts use exact minor units for INR, USD, EUR and GBP. Marking a record cancelled does not cancel a service, and renewal dates do not advance automatically. The feature does not initiate payments, notifications, billing transactions or provider integrations. Attachments, automatic reminders and dashboard projections remain pending. Managed records use owner RLS and write restrictions; device records are unencrypted and local to the browser profile. `023_subscriptions.sql` depends on 003 and remains unverified in production. Focused validation, device pagination, two-user isolation and read-only tests, typecheck and lint passed; real browser and live Supabase behavior remain unverified.

### Reviewed subscription renewal reminders — Phase 2 increment

An active subscription can prepare a one-time reminder at 9:00 AM on its renewal date in the device time zone. The user must review and save it through the existing reminder editor. Cancelled subscriptions and dates whose 9:00 AM has passed do not produce a draft; users may create a reminder manually. The saved reminder is independent of the subscription and is not updated or removed when the record changes. No migration or new service is needed. Focused draft/date and device tests, typecheck and lint passed; browser review and production notification delivery remain unverified.

### Manual goals — Phase 2 increment

Managed and device workspaces can create, edit, paginate and delete goals with integer target and progress, an optional unit and target date, description and completion status. Progress is manually entered and may exceed the target; the visual bar caps at 100%. Completion is a separate explicit choice. Managed records use owner RLS and write restrictions; device records are local and unencrypted. Goal history, milestones, habit links, automatic reminders and AI insights remain pending. `024_goals.sql` depends on 003 and is unverified in production. Focused validation, device pagination, two-user isolation and read-only tests, typecheck and lint passed; browser and live Supabase flows remain unverified.

### Daily habit check-ins — Phase 2 increment

Managed and device workspaces can create, edit, paginate, archive and delete habits, and record or undo an idempotent check-in for an explicitly selected calendar date. The date defaults to the device's current date and is stored as a date without server time-zone conversion. The app prevents creating check-ins for archived habits, while allowing existing check-ins to be undone. Archiving preserves check-ins; deleting a habit removes them. Database policies enforce ownership and write restrictions; archive behavior is enforced by the application rather than a database constraint. Device data is unencrypted and local to the browser profile. Streaks, schedules, reminders, history views, goal links and AI insights remain pending. `025_habits.sql` depends on 003 and is unverified in production. Focused validation, local idempotence/cascade, two-user ownership and read-only tests, typecheck and lint passed; real browser and live Supabase behavior remain unverified.

### Personal journal entries — Phase 2 increment

Managed and device workspaces can create, edit, paginate, read and explicitly delete dated plain-text journal entries with an optional mood label. Entry bodies are hidden until opened in the list. Managed entries use owner RLS and account write restrictions but do not have separate password protection or end-to-end encryption. Device entries are unencrypted and remain in the browser profile. They are not included in assistant retrieval by this feature. Rich text/Markdown rendering, attachments, voice, tags, calendar/search, reflections and a protected vault remain pending. `026_journal.sql` depends on 003 and is unverified in production. Focused validation, device pagination, two-user isolation and read-only tests, typecheck and lint passed; browser and live Supabase flows remain unverified.

### Monthly spending by category — Phase 2 increment

The finance summary now groups expenses for the selected calendar month by category and currency across all transactions. It shows the 20 highest categories per currency and combines the rest without losing their total. Income and currency conversion are excluded; category labels are matched exactly. Managed aggregation uses invoker-security RLS; device aggregation is local and uses exact integer sums. If migration 027 is missing, monthly totals and the ledger remain usable while the category section shows an error. `027_finance_category_summary.sql` depends on 021 and remains unverified in production. Focused aggregation, overflow-bucket, migration and isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Monthly currency budgets — Phase 2 increment

Finance users can set or delete one manually entered spending limit per currency and calendar month. The view compares each limit against the complete monthly expense total for that same currency, using exact integers and no conversion; if totals cannot load it explicitly shows spending unavailable rather than zero. Budgets do not block spending, recur automatically, create notifications or apply per category. Managed budgets use owner RLS; device finance storage upgrades to IndexedDB version 2 while preserving transactions. `028_finance_budgets.sql` depends on 003 and is unverified in production. Focused exact arithmetic, device upgrade, isolation and read-only tests, typecheck and lint passed; live Supabase and browser flows are unverified.

### Bounded habit streaks — Phase 2 increment

Each habit can show the number of consecutive checked-in calendar days ending on the currently selected date, including that date. If the selected day is not checked in, the count is zero. The calculation examines at most 365 dates and displays “at least” when all 365 are checked, without claiming earlier history is absent. Managed access uses an owner-scoped check-in query; device mode reads the local date range. Calendar calculations use UTC date arithmetic to avoid daylight-saving shifts; the selected date remains an explicit calendar date. PostgreSQL-incompatible year 0000 is rejected for habit dates. No migration is required beyond 025. Focused leap-day, gaps, 365-day bound, device, migration and RLS tests, typecheck and lint passed. Live Supabase and browser flows remain unverified.

### Journal text search — Phase 2 increment

The journal can search entry titles and plain-text bodies case-insensitively, with literal treatment of percent and underscore and 25-result pages. Managed searches run in an invoker-security function subject to owner RLS and send the search text in a POST body rather than the URL; device searches run locally. Empty searches retain the existing journal listing and do not need migration 029. If the function is unavailable, searches report an error and browsing remains available. No AI provider is called. Search uses substring matching and is not full-text indexed; very large journals may be slow. `029_journal_search.sql` depends on 026 and is unverified in production. Focused pagination, literal matching, device, isolation and read-only tests, typecheck and lint passed; live PostgREST and browser behavior remain unverified.

### Reviewed goal target reminders — Phase 2 increment

An incomplete goal with a future target date can prepare a one-time reminder at 9:00 AM on that date in the device time zone. The existing reminder editor requires explicit review and save. If that time has passed, a reminder can be created manually. The saved reminder is independent of the goal and is not updated or removed if the goal changes or is completed. No new migration or service is needed. Focused date/draft and device tests, typecheck and lint passed; browser review and production notification delivery remain unverified.

### Consistent calendar-date validation — bug fix

New finance transaction, subscription, goal, habit and journal date inputs now reject year 0000 in both device and managed modes, matching PostgreSQL's supported calendar dates. Browser date inputs specify the same lower bound. This does not rewrite existing device data. Focused date-validation and storage tests, typecheck and lint passed; no migration is required.

### Estimated subscription cost — Phase 2 increment

The subscription view estimates monthly cost across all active records, separately per currency. Weekly amounts are annualized at 52 weeks, yearly amounts divided by 12, and each currency's combined result rounded once to the nearest minor unit (half up). This is an average, not an actual payment schedule; renewal dates and future price changes are not considered, and cancelled records are excluded. Managed aggregation uses an owner-RLS invoker function; device aggregation is local with exact integer arithmetic. Missing migration 030 produces an estimate error without blocking the subscription list. Dashboard integration and actual payment forecasting remain pending. `030_subscription_estimate.sql` depends on 023 and is unverified in production. Focused rounding, cancellation, currency separation and isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Subscription overview — Phase 2 increment

The workspace overview shows up to five active subscription renewals in the next 30 calendar days starting on the device's current date, with a link to the full subscription list. Cancelled and past-dated records are excluded; renewal dates remain manual and are not automatically advanced. It also shows the existing estimated monthly cost per currency. The managed upcoming query returns only the fields needed for the card and is owner scoped; device mode reads locally. If required migrations are missing, the card reports unavailable rather than affecting the rest of the overview. The estimate needs 030; upcoming records need 023. Both remain unverified in production. Focused calendar-boundary, cancellation, result-limit and isolation tests, typecheck and lint passed; browser layout and live Supabase remain unverified.

### Habit check-in history — Phase 2 increment

A habit can show its checked or unchecked state for up to 30 calendar dates ending on the selected day, including leap days. This view reports recorded check-ins and does not infer that an unchecked day was a scheduled obligation. Managed reads use owner-scoped queries; device history reads locally. Read-only accounts can view history. No migration beyond 025 is required. Focused calendar, device and owner-isolation tests, typecheck and lint passed; browser and live Supabase behavior remain unverified.

### Goal milestones — Phase 2 increment

Goals can have manually created, edited, completed, reopened and deleted milestones in managed and device modes. The first 100 milestones per goal are shown; the UI prevents creating more while that limit is reached. Milestone completion is independent of the goal's numeric progress and completion status. Goal deletion removes its milestones and the UI requires explicit confirmation. Managed milestones use owner RLS and a composite owner/goal foreign key; device storage upgrades the goals database to IndexedDB version 2 and deletes milestones atomically with their goal. `031_goal_milestones.sql` depends on 024 and remains unverified in production. Focused validation, device-upgrade/cascade, owner isolation and read-only tests, typecheck and lint passed; live Supabase and browser flows remain unverified.

### Category spending bars — Phase 2 increment

Monthly category spending now includes accessible progress bars showing each displayed category's percentage of expenses in its own currency, including the combined remainder. Percentages are rounded down and computed using exact integers; currencies are never mixed. This is a category breakdown for one selected month, not a multi-month spending chart. No new migration is required. Focused exact-arithmetic tests, typecheck and lint passed; browser layout remains unverified.

### Journal mood filtering — Phase 2 increment

Journal entries can be filtered by an optional mood, alone or combined with title/body substring search. Managed filtering is paginated under owner RLS; device filtering is local. Existing text-only search still uses migration 029, and unfiltered browsing still uses the original journal list. If 032 is unavailable, mood filtering reports an error without blocking those older paths. No AI is involved and search/filter parameters are sent in a request body. `032_journal_mood_search.sql` depends on 026 and is unverified in production. Focused filter, pagination, local and isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Goal priority and time horizon — Phase 2 increment

Goals can optionally have low, medium or high priority and a short- or long-term horizon in managed and device modes. Existing goals default to unset. Older clients that omit the new fields preserve their current values; existing device records are read with empty defaults without a storage rewrite. If migration 033 is missing, narrowly recognized missing-column errors retain old goal operations and show a setup notice; nonempty new fields cannot be saved until migration is applied. Other database errors do not trigger fallback. `033_goal_classification.sql` depends on 024 and remains unverified in production. Focused compatibility, legacy edits, device upgrade, migration/RLS tests, typecheck and lint passed; real PostgREST schema-cache and browser flows remain unverified.

### Scheduled habit weekdays — Phase 2 increment

Habits can be configured for any nonempty combination of weekdays; all seven days is the default. The selected date is labeled scheduled or not scheduled, but users may record a check-in on any date. Existing streaks still count consecutive calendar days, not scheduled-day streaks. Older clients that omit the schedule preserve it, and old device records default to daily without a storage rewrite. If migration 034 is missing, narrowly recognized missing-column errors retain prior daily habit operations and show a setup notice; a non-daily schedule cannot be saved. No automatic reminders or missed-day alerts are created. `034_habit_schedule.sql` depends on 025 and remains unverified in production. Focused weekday, legacy-update, migration/RLS and fallback tests, typecheck and lint passed; browser and live PostgREST behavior remain unverified.

### Scheduled-day habit streaks — Phase 2 increment

Habits now offer a second streak count across scheduled weekdays. It starts at the most recent scheduled date on or before the selected date and stops at the first scheduled date without a check-in. The current schedule is applied to historical dates, so editing the schedule may change the displayed count; no historical schedule is retained. The calculation checks at most 365 calendar dates and labels a fully checked window as a lower bound. It does not alter the original consecutive-calendar-day streak. Managed queries are owner scoped and require migration 034; device calculations remain local. Focused schedule/gap/window, device and isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Transaction list filters — Phase 2 increment

The transaction list can filter by income/expense and currency, individually or together. Managed filters are applied before database pagination under owner RLS; device filters run locally before pagination. Monthly totals, category breakdown and budgets still cover all transactions in the selected month, which is stated in the interface. No new migration is required. Focused filtering, device pagination and isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Six-month expense trend — Phase 2 increment

Finance shows expense totals for the six calendar months ending with the selected month, with bars scaled against the highest month in each currency. Months without expenses are omitted; income and conversion are excluded. Managed aggregation covers all owner-visible transactions through an invoker-security function; device aggregation is local and uses exact integers. Missing migration 035 leaves the ledger and other summaries usable while the trend reports unavailable. `035_finance_trend.sql` depends on 021 and is unverified in production. Focused calendar, currency, aggregation and isolation tests, typecheck and lint passed; browser and live Supabase behavior remain unverified.

### Reviewed subscription expense drafts — Phase 2 increment

An active subscription can prepare a standalone expense draft in the finance editor using its name, amount, currency and renewal date. The user must review and explicitly save the entry. No payment, transaction or recurring charge is created automatically, and the saved expense does not remain linked to the subscription; repeating the action can create duplicates if the user saves twice. No new migration is required. Focused draft validation and finance/subscription tests, typecheck and lint passed. An isolated local-browser test verified navigation and prefilled draft fields without saving a transaction; live Supabase remains unverified.

### Reviewed next subscription renewal date — Phase 2 increment

An active subscription can prepare its next weekly, monthly or yearly renewal date in the existing edit form. The user must review and explicitly save. Monthly and yearly calculations clamp to the last day of the target month; subsequent proposals use the currently saved date, so month-end or leap-day anchors are not retained automatically. The action does not contact the service, create a transaction or schedule a notification. No new migration is needed. Focused leap-year/month-end, cancellation and upper-bound tests, typecheck and lint passed; the browser edit flow remains unverified.

### Journal calendar — Phase 2 increment

The journal has a month grid where users can select a calendar date and read its entries, with 25-entry pages. A later increment adds day entry counts; the separate journal search/mood filters do not affect calendar results. Managed date queries are owner scoped and device queries are local; neither sends content to AI. This view is read-only and normal journal editing remains in the list. No migration is required beyond 026. Focused leap-year, calendar, device pagination and migration/isolation tests, typecheck and lint passed; browser calendar layout and live Supabase behavior remain unverified.

### Journal calendar entry counts — Phase 2 increment

The journal calendar shows the number of entries on each day of the selected month. Managed counts are aggregated under owner RLS; device counts are calculated locally. The counts include all entries regardless of the journal list's search and mood filters. If migration 036 is unavailable, dates can still be selected and entries read, while counts report unavailable. `036_journal_calendar_counts.sql` depends on 026 and is unverified in production. Focused month-boundary, count, device and isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Habit scheduled progress bar — Phase 2 increment

The 30-day habit history now shows a progress bar for the proportion of dates scheduled under the current weekday mask that have check-ins. Unscheduled-day check-ins are excluded. The current schedule is applied to the entire window, including dates before habit creation, so this is a historical approximation rather than a record of past schedules. No migration is required beyond 034. Focused schedule/count tests, typecheck and lint passed; browser layout remains unverified.

### Journal tags — Phase 2 increment

Journal entries can have case-sensitive tags added or removed individually in managed and device modes. The first 20 tags are shown and the UI prevents adding more when that limit is reached. Tags are separate from entry text; a later increment adds an exact tag filter to journal search. Calendar filters remain independent. Deleting an entry removes its tags; the delete confirmation states this. Managed tags use owner RLS and a composite entry/owner foreign key. Device journal storage upgrades to IndexedDB version 2 without replacing entries and deletes tags in the same transaction as their entry. `037_journal_tags.sql` depends on 026 and is unverified in production. Focused validation, device-upgrade/cascade, two-user isolation and read-only tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Journal tag filtering — Phase 2 increment

Journal search can filter by an exact, case-sensitive tag, alone or alongside title/body text and mood. Managed filtering uses an owner-RLS invoker function before pagination; device filtering is local. Search parameters remain in the request body. Tag changes refresh the current list. Existing unfiltered, text-only and mood-only paths continue to work without migration 038; tag filtering reports unavailable until it is applied. `038_journal_tag_search.sql` depends on 026 and 037 and remains unverified in production. Focused combined-filter, case, device, migration and owner-isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Regression and checkpoint reconciliation

After the journal tag-filter milestone, the full typecheck, lint, 116-test suite and production build passed. The checkpoint's partial-feature descriptions were reconciled with later milestones; no phase is marked complete. Production migration status, live Supabase/PostgREST, external AI providers and most browser flows remain unverified.

### Reviewed habit reminders — Phase 2 increment

An active habit can prepare a one-time reminder for its next scheduled weekday at 9:00 AM in the device time zone. The user must review and explicitly save it. The saved reminder is independent of the habit and does not repeat, update or disappear when the habit changes. If migration 034 is missing, the daily fallback is used. No additional migration is required. Focused schedule/time and device tests, typecheck and lint passed; browser review and production notification delivery remain unverified.

### Basic journal Markdown preview — Phase 2 increment

Journal list and calendar views can optionally preview a limited Markdown subset: headings, unordered lists, bold, italics, inline code and fenced code. Plain text remains available, and unsupported syntax including links is shown as text. Raw HTML is never rendered; React escapes it. Stored entry content is unchanged and no external service is called. This is not full Markdown or a rich-text editor. No migration is required. Focused parsing and rendered-HTML safety tests, typecheck and lint passed; browser layout remains unverified.

### Habit month calendar — Phase 2 increment

A habit can display a month grid showing recorded check-ins and scheduled weekdays; selecting a date updates the main check-in date. The current schedule is applied retrospectively to the entire displayed month. Managed reads are owner scoped and device reads are local. If check-in data cannot be loaded, dates remain selectable but their check-in status is not presented as known. No new migration is required beyond 025 and 034. Focused leap-month, device, history and isolation tests, typecheck and lint passed; browser layout and live Supabase behavior remain unverified.

### Journal draft Markdown preview — Phase 2 increment

The journal editor can preview its unsaved text using the existing limited, HTML-escaping Markdown renderer. Previewing does not save or transmit the entry, and the text remains editable until the user saves or cancels. Unsupported syntax and links remain text. Focused Markdown safety/journal tests, typecheck and lint passed; interactive browser behavior remains unverified. No migration is required.

### Transaction receipt links — Phase 2 increment

A transaction can reference one existing File memory in managed or device mode. Users can download, replace or unlink the receipt; deleting the link or transaction does not delete the file. The picker lists File memories currently loaded in the workspace. Managed links use owner-scoped policies and composite owner foreign keys, and are removed if the file or transaction is deleted. Device links and File memories live in separate IndexedDB databases: deleting a file can leave an unavailable link that the user can remove. The feature does not upload, extract or analyze receipts, and does not synchronize device data. `039_finance_receipts.sql` depends on 017 and 021; production application is unverified. Focused upgrade, deletion, permission and cross-user isolation tests cover local behavior; live Supabase and interactive browser behavior remain unverified.

After receipt links, typecheck, lint, all 121 tests and the production build passed.

### Finance transaction date filters — Phase 2 increment

The transaction list can be filtered by an inclusive start and/or end calendar date alongside type and currency. Filters apply before pagination in managed and device modes; summaries, trends and budgets continue to use all transactions. Dates are validated, reversed ranges are rejected, and clearing the fields restores the unfiltered date range. No migration is required. Focused calendar, combined-filter and device-pagination tests, typecheck and lint passed; live Supabase and interactive browser behavior remain unverified.

### Finance visible-page CSV export — Phase 2 increment

Users can download the currently displayed transaction page as UTF-8 CSV, including notes. Filters and pagination determine the exported rows; the export does not fetch remaining pages or send data to a service. CSV fields are quoted and formula-like values are prefixed with an apostrophe for spreadsheet safety, which changes those exported cell values. No migration is required. Focused CSV escaping/formula and finance tests, typecheck and lint passed; browser download and spreadsheet-specific behavior remain unverified.

### Finance transaction text search — Phase 2 increment

Transactions can be searched by case-insensitive literal substring across description, category and notes, combined with type, currency and inclusive date filters before pagination. Managed search uses an owner-RLS invoker function with search text in the request body; device search is local. Case folding may differ across database and browser locales. Clearing search returns to the existing list path if the search migration is unavailable. `040_finance_search.sql` depends on 021 and is unverified in production. Focused literal-wildcard, filtering, pagination, migration-chain and two-user isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Goal progress history — Phase 2 increment

New goals and subsequent changes to target, progress, unit or completion are recorded as read-only snapshots. Title and description edits alone do not create snapshots. Existing goals are not backfilled; their history begins with their first qualifying change after enablement. The view shows the newest 100 snapshots, and deleting a goal deletes its history. Managed history is owner scoped and written by a narrowly scoped trigger; device history is stored alongside goals in IndexedDB version 3. Changes in the same timestamp may be ordered by ID rather than their exact occurrence. `041_goal_progress_history.sql` depends on 031 and is unverified in production. Focused device-upgrade/cascade and managed isolation/permission tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

After goal history, typecheck, lint, all 126 tests and the production build passed.

### Goal–habit links — Phase 2 increment

Goals can reference habits in managed and device modes. Links do not change goal progress or habit check-ins, and unlinking or deleting a goal does not delete its habits. The view displays up to 100 links and offers the 25 most recently updated habits for selection. Managed composite owner foreign keys remove links when a goal or habit is deleted. Device goals and habits use separate IndexedDB databases, so deleting a habit can leave a stale link that can be removed; links are removed atomically when a device goal is deleted. Device goal storage upgrades to version 4. `042_goal_habits.sql` depends on 025 and 031 and is unverified in production. Focused device-upgrade/cascade, migration and cross-user isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Goal habit picker pagination — Phase 2 increment

The goal habit picker now browses existing habits in 25-record pages instead of limiting selection to the first page. The linked-habit display remains limited to 100 links, so a link beyond that display can still produce an already-linked response if selected again. Existing managed and device habit pagination is reused; no migration is needed. Focused multi-page device linking and habit tests, typecheck and lint passed; browser and live Supabase interaction remain unverified.

### Goal linked-habit pagination — Phase 2 increment

Linked habits can be browsed in pages of 25 in managed and device modes; the existing unpaged API continues to return up to 100 for compatibility. Newly linked habits return the view to the first page. A habit linked on another page can still appear in the picker and returns an already-linked response if selected. Device pagination is computed locally and does not provide a stable snapshot during concurrent changes. No migration is needed. Focused tests cover more than 100 device links, legacy behavior, cascade and migration isolation; typecheck and lint passed. Live Supabase and browser interaction remain unverified.

### Reviewed next-day and next-week reminder drafts — Phase 3 increment

A reminder’s details can prepare a separate one-time reminder one day or one week after its current due time. The user must review and save the draft. The current due time includes any snooze; the draft can be in the past if the source reminder is old. The device time zone is used for calendar arithmetic; if a local time does not exist during a daylight-saving transition, JavaScript shifts it forward. This does not create automatic recurrence, link occurrences, change notification actions or alter the original reminder. No migration is required. Focused time-zone and daylight-saving tests, typecheck and lint passed; interactive browser and production notification behavior remain unverified.

### Reminder month calendar — Phase 3 increment

The Reminders view can show a selectable month grid and the reminders due on a selected day, using the device time zone. Counts include completed reminders and use the reminders currently loaded in the workspace; the list filters remain independent. Existing reminder actions are reused. This is a reminder-only view, not calendar-provider integration, automatic recurrence or a combined timeline. No migration is required. Focused local-date, boundary, completed-reminder and invalid-input tests, typecheck and lint passed; interactive browser and production behavior remain unverified.

### Upcoming warranty overview — Phase 2 increment

The overview displays up to five item warranties expiring in the next 30 calendar days, including today, and indicates when more exist. Dates are manually maintained in item details. Item links open their existing details; the refresh control reloads the panel. Managed results use an owner-RLS invoker function; device results are calculated locally. This does not send notifications or predict warranty terms. `043_upcoming_warranties.sql` depends on 017 and is unverified in production. Focused date-window, device, subscription compatibility, migration and cross-user isolation tests, typecheck and lint passed; live Supabase and browser interaction remain unverified.

### Due lending overview — Phase 2 increment

The overview displays up to five outstanding lent or borrowed item records with a return date that is overdue or within the next 30 calendar days, sorted by date, and indicates additional results. Returned and undated records are excluded. Item links open their existing details; the panel can be refreshed. Names are stored snapshots and no message or notification is sent. Managed results use an owner-RLS invoker function; device results are local. `044_due_loans.sql` depends on 020 and is unverified in production. Focused date-window, device, migration and owner-isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Reminder calendar-file export — Phase 3/5 increment

A dated reminder can be exported from its detail view as a standalone iCalendar event containing its title, notes and due time in UTC, rounded down to the nearest second. It is a snapshot: no recurrence, alarm or synchronization is included, although a calendar application may apply its own defaults. Text escaping and UTF-8 line folding follow [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html). No migration or external service is needed. Focused escaping, injected-line, Unicode folding and time tests, typecheck and lint passed; importing into external calendar applications and browser download behavior remain unverified. Before this increment, the full typecheck, lint, 131-test suite and production build passed.

### Journal File links — Phase 2 increment

Journal entries can link existing File memories in managed and device modes. The journal list shows up to 100 links and offers currently loaded File memories for selection. Files remain ordinary workspace records; linking them does not add separate journal protection, and file metadata may be available to other workspace features. Unlinking or deleting an entry leaves the original file intact. Managed composite owner foreign keys cascade links on either parent deletion. Device journal and workspace data live in separate IndexedDB databases, so deleting a file can leave a removable stale link; entry deletion removes links atomically. Device journal storage upgrades to version 3. This feature does not upload files or send attachments to AI. `045_journal_files.sql` depends on 017 and 037 and is unverified in production. Focused upgrade, stale-link, cascade and cross-user isolation tests, typecheck and lint passed; live Supabase and browser behavior remain unverified.

### Public offline notice — Phase 5 increment

After the service worker has installed and activated online, failed same-origin navigations can display a cached public offline notice with a retry link. Workspace HTML, authenticated responses, API calls and private data are not cached by this feature; it does not make the app or device-mode workspace available offline. The existing push and notification actions remain in the worker. An updated worker may wait until older controlled tabs close. No migration is required. Focused service-worker fallback, cache-scope and push-action tests, typecheck and lint passed; actual browser lifecycle and offline behavior remain unverified.

### Workspace creation timeline — Phase 4 increment

The Timeline view lists creation events for currently loaded workspace memories in device-local time, with type and month filters and 25-record pages. It opens the existing record detail. It does not reconstruct edits or deleted records, include the separate personal-management modules, or provide a complete life timeline. Processing is local to the current workspace and no data is sent to AI. No migration is required. Focused ordering, time-zone, filtering and pagination tests, typecheck and lint passed; browser behavior remains unverified.

### Reviewed plain-text file capture — Phase 3 increment

A .txt or .md File memory can be explicitly read and previewed as UTF-8, then opened as a separate unsaved Note draft for review. Managed files are downloaded from their existing signed storage URL to the browser; device files are read locally. Input is limited to 4 MB and 24,000 note characters, with invalid UTF-8, unsupported control characters and empty files rejected. Saving creates an ordinary workspace note that may be available to normal search and AI features; no AI call occurs during extraction. This does not extract PDF, images, handwriting or OCR and does not preserve a live link to the source file. No migration is required. Focused UTF-8, validation, size-bound streaming and unsaved-draft tests, typecheck and lint passed; browser download/CORS and live storage remain unverified.

### Optional browser voice capture — Phase 3 increment

Quick Capture offers an explicit start/stop control for browser speech recognition where available. Final transcripts append to the unsaved text; users must review and save separately, and capture is aborted when the dialog closes. The browser may request microphone permission and send audio to its own speech service, including in device mode; availability and processing vary by browser. The app does not store audio, choose a transcription provider, or send the transcript to its configured AI provider unless the user separately requests AI preview. See [MDN SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition). No migration is required. Focused constructor, result and abort-cleanup tests, typecheck and lint passed; real microphone, browser, permission and provider behavior remain unverified.

### Collection connection graph — Phase 4 increment

The Connections view visualizes actual membership between one collection and currently loaded workspace records, with 20-record pages and an equivalent keyboard-accessible list that opens record details. It does not infer semantic links, model people or other modules, persist graph edges, or provide a complete knowledge graph. Processing stays in the browser and no data is sent to AI. No migration is required. Focused membership, bounds and pagination tests, typecheck and lint passed; visual layout and browser interaction remain unverified.

### Regression and local interface verification

After the collection graph milestone, typecheck, lint, all 140 tests and the production build passed. In an isolated local device-mode workspace using sample data, the Connections list opened a record, the reminder calendar showed and selected a populated date, and Quick Capture displayed the voice-service disclosure. No microphone permission was requested. Live Supabase, external AI and speech providers, production migrations, and many remaining workflows remain unverified; no phase is marked complete.

### Fixed-interval recurring reminders — Phase 3 increment

An active reminder can repeat every 24 or 168 elapsed hours. Completing an occurrence advances the existing reminder to its first future scheduled occurrence, skipping missed occurrences; it stays active. Snoozing changes only the current occurrence, while manually editing the due time or saving repeat settings resets the schedule anchor. Disabling recurrence leaves the current due time intact. These are fixed intervals, so wall-clock time can shift across daylight-saving transitions. Device mode uses the device clock and stores recurrence locally; managed mode uses the database clock and preserves stale-notification checks. `046_reminder_recurrence.sql` depends on 003 and 017 and is unverified in production. Typecheck, lint, all 142 tests and a production build passed; focused tests cover device upgrades, snoozing, completion, owner isolation and read-only permissions. Simultaneous requests, live Supabase, browser controls and production notification delivery remain unverified.

Recurrence regression coverage also checks stale completion attempts, changing type while recurrence is active, and completing normally after repeat is disabled. Focused tests, typecheck and lint passed.

In an isolated local device-mode browser test with sample data, enabling daily repeat, snoozing and completing the occurrence advanced the reminder to the next scheduled day at the original time. Managed production delivery and simultaneous requests remain unverified.

### Reviewed AI-memory version copy — Phase 1/4 increment

An earlier AI-memory version can be copied into a separate unsaved new-memory draft for review. The current memory is not overwritten, and approval for AI or local assistant use is reset to off even if the historical version was approved. Saving remains explicit and duplicate warnings apply. This is not an in-place restore. No migration is required. Focused consent, validation and owner-isolation tests, typecheck and lint passed; browser interaction remains unverified.

### Repository development instructions

Added repository-level `AGENTS.md` covering compatibility, isolation, validation, checkpointing and the authorized commit/push workflow. The roadmap remains incomplete.

### Core task manager — Phase 3 increment

Managed and device workspaces can create, edit, delete and move tasks between To do, In progress and Done, with priority, notes and optional calendar due dates. List and board views show the current 25-task page; overdue status uses the device date at view load. Task due dates do not send reminders or notifications. Managed tasks use owner RLS and write restrictions; device tasks are stored unencrypted in a separate IndexedDB database. Updates do not currently have an optimistic concurrency guard. Subtasks, dependencies, tags, task recurrence, history, calendar integration, focus mode and AI breakdown remain incomplete. `047_tasks.sql` depends on 003 and is unverified in production. Typecheck, lint, all 145 tests and the production build passed. An isolated device-mode browser test created a sample task and moved it on the board. Live Supabase and simultaneous edits remain unverified.

### Task subtasks — Phase 3 increment

Tasks can have separately managed subtasks with titles and completion states in managed and device modes. The first 100 are shown; completing a subtask does not automatically change the parent status. Deleting a task removes its subtasks. Managed storage uses owner-scoped RLS and a composite owner/task foreign key; device task storage upgrades to IndexedDB version 2. `048_task_subtasks.sql` depends on 047 and is unverified in production. Focused upgrade, deletion, isolation and read-only tests passed; live Supabase and browser interaction remain unverified.

Subtask milestone validation: typecheck, lint, all 146 tests and the production build passed. An isolated device-mode browser test added and completed a sample subtask.

### Task history — Phase 3 increment

Task creation and changes to task title, notes, status, priority or due date create read-only snapshots, with the latest 100 shown. Existing tasks are not backfilled; their history starts with the first qualifying change after enablement. Subtask changes are not included. Deleting a task deletes its history. Managed snapshots are trigger-written and owner readable; device task storage upgrades to IndexedDB version 3. Snapshots with identical timestamps may be ordered by ID rather than exact occurrence. `049_task_history.sql` depends on 048 and is unverified in production. Focused upgrade, cascade, permissions and isolation tests passed; live Supabase and browser interaction remain unverified.

Task-history milestone validation: typecheck, lint, all 147 tests and the production build passed. An isolated device-mode browser test changed a sample task and displayed the resulting snapshot.

### Task calendar — Phase 3 increment

The task view can display a month grid with counts for all dated tasks, including completed tasks, and paginated tasks for a selected day. Existing task controls remain available. Calendar dates do not schedule notifications. Managed counts use an owner-RLS invoker function; selecting dates remains possible if the counts migration is unavailable. Device calculations are local. `050_task_calendar.sql` depends on 047 and is unverified in production. Focused leap-day, pagination and owner-isolation tests passed; live Supabase and browser interaction remain unverified.

Task-calendar milestone validation: typecheck, lint, all 148 tests and the production build passed. An isolated device-mode browser test verified a sample due date, count and day selection.

### Task dependencies — Phase 3 increment

Tasks can reference prerequisite tasks in managed and device modes. Self-dependencies, duplicate edges and cycles are rejected; dependencies are advisory and do not automatically block completion. The first 100 dependencies are shown and the prerequisite picker is paginated. Deleting either task removes its edges. Managed insertion uses an owner-checked restricted function and a per-owner transaction advisory lock to serialize cycle checks; device insertion uses one IndexedDB read-write transaction. Task storage upgrades to IndexedDB version 4. `051_task_dependencies.sql` depends on 048 and is unverified in production. Focused upgrade, cycle, deletion, owner isolation and read-only tests passed; live concurrent database behavior, Supabase and browser interaction remain unverified.

Task-dependency milestone validation: typecheck, lint, all 149 tests and the production build passed. An isolated device-mode browser test added a sample edge and rejected its reverse cycle.

### Task focus timer — Phase 3 increment

A task can open a 1–120 minute focus countdown, defaulting to 25 minutes, with start, pause, resume and reset. The timer uses the device clock; clock changes can affect it. It does not mark the task complete, send background alerts, automatically start breaks or persist when leaving the view. No migration or external service is required. Focused timer tests passed; live browser interaction and background behavior remain unverified.

Focus-timer milestone validation: typecheck, lint, all 150 tests and the production build passed. An isolated device-mode browser test started and paused a sample session.

### Reviewed in-place AI-memory restoration — Phase 1/4 increment

A historical AI-memory version can be loaded into the editor for explicit in-place restoration. AI approval starts off; the user may separately opt in under the existing sensitive-information review. Saving replaces the current memory and records its previous state in history. Managed restoration atomically compares the current editable fields and timestamp under owner RLS; device restoration checks the same values in one IndexedDB transaction, including same-millisecond content changes. A stale or unavailable memory is rejected. `052_ai_memory_restore.sql` depends on 007 and 010 and is unverified in production. Focused stale-write, history, owner-isolation and read-only tests passed. Typecheck, lint, all 152 tests and the production build passed. An isolated device-mode browser test restored a reviewed version with AI approval off and confirmed the replaced version remained in history. Live Supabase and simultaneous requests remain unverified.


### Responsive navigation foundation — UI increment

The application shell groups existing destinations into workspace, personal management, productivity and explore sections. Desktop users can collapse the sidebar for the current session; icon-only destinations retain accessible names and tooltips. Mobile users have a safe-area-aware bottom bar for Home, Tasks, Capture (or Reminders for read-only access), Search and the remaining navigation. The drawer moves focus into navigation, makes the underlying workspace inactive, closes with Escape and restores focus. Global search retains its existing shortcut and access checks. A small set of shared surface, focus and spacing tokens supports the shell; this is not yet a complete design system or dark theme. No migration is required.

Typecheck, lint, 153 tests and the production build passed. In an isolated device-mode workspace, desktop collapse and mobile navigation, drawer focus and Escape were checked; dashboard document width did not overflow at requested viewport widths of 360, 390, 768, 1024, 1440 and 1920 pixels. This is not a complete accessibility audit or verification of all modules at those widths. Manual theme selection, dark mode, broader visual redesign and remaining functional phases are unfinished; live managed-mode UI remains unverified.


### Shared light design tokens — UI increment

A centralized light palette now defines semantic text, surface, border, accent and status colors alongside spacing, radius and elevation tokens, with legacy aliases for existing modules. The shared buttons, key surfaces, editor controls, dialogs and error styles use these tokens. The locally bundled Inter variable font replaces DM Sans. This is a foundation, not a completed application-wide design system: many module-specific styles, additional component primitives and dark mode still need work. No migration is required.

Typecheck, lint, all 154 tests and the production build passed; the new automated contrast test covers selected core text/background pairs, not every component. In an isolated device-mode browser workspace, the dashboard and new-memory dialog were visually inspected, and the dialog opened and closed. Dark theme, other module screens, managed-mode UI and a full accessibility audit remain unverified.


### Browser-local appearance — UI increment

Settings now offer System, Light and Dark appearance. The choice is stored separately on the current browser and is not synchronized between devices or accounts. System follows the browser's color-scheme preference, including changes while the page is open. A same-origin startup script applies the saved choice in the document head before the body is rendered; if browser storage is unavailable, changes work for the current page only. Shared surfaces, controls, navigation, dialogs and selected legacy styles have dark color overrides. The full design-system and theme migration across every module is not complete; individual module styles and contrast still need review. No migration is required.

Typecheck, lint, all 157 tests and the production build passed. Automated tests cover the appearance bootstrap, stored and system choices, blocked storage and selected light/dark palette contrast pairs. In an isolated device-mode browser workspace, Light and Dark were selected, Dark persisted across reload, and the dashboard, settings and empty finance view were inspected. The dark finance document did not overflow at requested viewport widths 360, 390, 768, 1024, 1440 and 1920 pixels. This is not a complete module, chart, screen-reader or contrast audit; live managed-mode behavior remains unverified.


### Greeting and today's task preview — dashboard increment

The overview displays a greeting based on the device clock and the configured workspace name, and a read-only preview of up to five tasks due on the device's current calendar date. It uses the existing owner-scoped managed task-day endpoint or device task store; completed tasks are included. The preview draws from the first task-day page, indicates when more results exist and opens the general Tasks view rather than a specific task. Failed loads can be retried. It does not create notifications or send tasks to an AI provider. No migration is required.

Typecheck, lint, all 159 tests and the production build passed. An isolated device-mode browser test created a sample task due today, showed it in the overview and opened Tasks from the preview. Live managed-mode behavior is unverified. The requested full dashboard redesign, other data sections, comprehensive responsive and accessibility testing remain incomplete.


### Conversation presentation and response copy — assistant increment

The existing conversation list and selected conversation use a two-column layout on desktop and stack on mobile. Follow-up questions use a multiline composer. Conversation answers use the existing escaped basic Markdown renderer for headings, lists, emphasis and fenced code; HTML and links remain text. A copy action copies only the selected answer and reports success or a recoverable browser error. Existing source references, consent controls and unsaved action review remain in place. No streaming or stop-generation behavior was added. No migration is required.

Typecheck, lint, all 160 tests and the production build passed, including escaped Markdown and unsafe-link coverage. In an isolated device-mode browser test, a new conversation returned local search results with sources, and the sample response copied successfully. The conversation page had no document-level horizontal overflow at a requested 390-pixel width. Live managed AI providers, full responsive coverage and a comprehensive accessibility audit remain unverified; the full assistant redesign is incomplete.


### Keyboard search and result previews — search increment

The existing global memory search keeps its managed pagination and ranking. The search field has an explicit label and initial focus; Arrow Down moves to the first visible result, Up and Down move among results, and Up from the first returns to the field. Home and End move within the visible result list. Matching title text is highlighted literally, and up to 120 Unicode characters of record content are shown as a text preview. Search errors no longer also claim there were no matches. No migration is required.

Typecheck, lint, all 162 tests and the production build passed; tests cover literal matching, unusual Unicode and keyboard bounds. In an isolated device workspace, Ctrl+K opened search with focus on the query; arrow keys moved through results and returned to the query, and Enter opened a selected result. Managed-mode search, expanded module coverage, grouped results, recent searches and full command-palette functionality remain unverified or unimplemented.


### Search navigation and creation commands — search increment

The existing search dialog now offers matching commands for implemented views and unsaved note, reminder and Quick Capture forms. Commands participate in the same keyboard navigation as search results, and are hidden while record type or collection filters are active. Creation commands require workspace write access; the assistant command requires AI access. They reuse existing navigation and editors, so selecting a creation command does not save a record. Managed memory search and pagination remain unchanged. No migration is required.

Typecheck, lint, all 163 tests and the production build passed. Permission and label filtering have automated coverage. In an isolated device-mode browser, keyboard commands opened an unsaved reminder form and navigated to Tasks. Managed-mode UI, cross-module record search, recent search history, full command coverage and comprehensive accessibility remain unverified or incomplete.


### Tab-local recent searches — search increment

Searches used to open a record appear in a deduplicated list of up to five recent queries while the workspace remains open in the current tab. Users can repeat or clear the list; it is held in memory and is lost on reload, not persisted to browser storage. Commands and searches that do not open records are not recorded. Connected workspaces scope the list to the authenticated owner ID returned by the session endpoint; a missing owner ID disables recent history in managed mode. Scope changes hide and clear the prior list. No database migration is required.

Typecheck, lint, all 165 tests and the production build passed; focused tests cover bounded history, owner/device separation and the session owner ID. An isolated device-mode browser test opened a matching record, showed its recent query and cleared it. Live account switching and managed Supabase behavior remain unverified. Cross-module search and the full command palette remain incomplete.


### Overdue task preview — dashboard and productivity increment

The dashboard independently loads up to five incomplete tasks with due dates before the viewer's device date, oldest first, and indicates when more exist. Completed and undated tasks are excluded. Managed mode uses a bounded owner-filtered query under the existing task RLS policy; device mode computes the preview from local task storage. An unavailable overdue query has its own retry state, separate from today's tasks. Opening a preview goes to the general Tasks view. No migration, notifications or AI requests are required.

Typecheck, lint, all 167 tests and the production build passed. Tests cover ordering, bounds, dates, device state and two-user RLS on the corresponding query. An isolated device-mode browser test showed a sample overdue task and confirmed it disappeared after completion. Live Supabase query behavior, concurrency and comprehensive dashboard responsiveness remain unverified. The full dashboard and remaining functional phases are incomplete.


### Shared module hierarchy — UI increment

Tasks, People, Locations, Finance, Subscriptions, Goals, Habits, Journal and AI Memories now share a restrained heading hierarchy, paragraph spacing, responsive panel padding and date/month control styling. Existing record actions, forms and data flows are unchanged. This is a styling foundation rather than a complete redesign of those modules or the application-wide design system. No migration is required.

Typecheck, lint, all 167 existing tests and the production build passed. In an isolated device-mode browser, empty Finance was inspected in light and dark modes; the Habit editor had no document-level horizontal overflow at requested widths 360, 390, 768, 1024, 1440 and 1920 pixels. Populated charts, the remaining module screens, managed UI and comprehensive contrast, keyboard and screen-reader testing remain unverified.


### People results in global search — search increment

Global search now includes a separate People group for name queries up to 120 UTF-16 code units when memory type and collection filters are clear. Managed search uses a validated same-origin POST with the query in its body, owner filtering, existing People RLS, and 20-result pages; responses contain only ID, name and relationship. Device search uses local People storage and returns the same minimal fields. Selecting a result opens the People view filtered by its name, rather than claiming to open a unique profile. The existing People view then uses its existing query mechanism. Results and the selected search are scoped to the active owner; the People view resets on owner changes. An existing People editor remains mounted when selecting a result in the same workspace. A missing owner ID or unavailable People backend displays an actionable state. No migration is required.

Typecheck, lint, all 169 tests and the production build passed. Tests cover device pagination and minimal fields, query length handling and a two-user RLS query. In an isolated device-mode browser, a sample person appeared in global search, selection opened a matching People list, and an unsaved edit remained in the same workspace. Live managed search and account-switch behavior remain unverified; other modules, direct profile opening and complete command-palette coverage remain incomplete.


### Task title search — productivity and global-search increment

Tasks can now be searched by title in the Tasks view and in a separate global-search result group. Managed searches use a validated same-origin POST, an owner-filtered query under existing task RLS and 25-result pages. Global results return only ID, title, status and due date; the Tasks view requests full task fields. Device search uses local task storage. Selecting a global result opens the Tasks view filtered by its title, not a unique task detail. Search selections and the Tasks view are scoped to the current owner; an existing editor remains mounted when selecting a task in the same workspace. Calendar results remain independent of the title filter. Searches longer than 120 UTF-16 code units are not sent to the task endpoint. No migration is required beyond the existing task schema.

Typecheck, lint, all 171 tests and the production build passed. Tests cover input validation, literal wildcard handling, device pagination, minimal summary fields and two-user RLS. In an isolated device-mode browser, a sample task appeared in global search, opened a matching Tasks list and preserved an unsaved edit. Live managed search and account switching remain unverified. Other modules, direct task detail opening and complete command-palette coverage remain incomplete.


### Explicit semantic search choice — privacy increment

The managed global palette now defaults to text-only memory search. Its unchecked semantic-search control explicitly explains that enabling it sends the search text to the configured embedding service when available. The choice lasts only while that search dialog is open. Palette memory searches use a validated same-origin POST body instead of putting the search text in the URL. Legacy GET clients retain their existing default semantic behavior and response compatibility; other assistant and search entry points are unchanged. No migration is required.

Typecheck, lint, all 174 tests and the production build passed. Automated tests cover the unchecked disclosure, body validation and the guarantee that the semantic callback is not invoked when disabled. In an isolated device-mode browser, global memory search remained available. A live managed Supabase and embedding-provider end-to-end test is unverified because service credentials are unavailable. This does not complete the full privacy audit or global search roadmap.


### Journal titles in global search — search increment

Global search includes an owner-scoped Journal titles group for queries up to 120 UTF-16 code units when memory filters are clear. Managed mode uses a validated POST, the existing owner-scoped Journal table and 25-result pages; results contain only ID, title and entry date, not entry text or mood. Device mode searches local journal titles. Choosing a result opens the existing Journal view filtered by title, rather than a unique entry; its existing search can also match entry text. Selection and mounted Journal state reset when the active owner changes. The new endpoint does not send journal data to an AI provider; enabling the separate semantic memory search can send the query to the configured embedding provider. No migration was added. The endpoint relies on the existing 026 journal schema and the managed Journal filtered view uses existing 029 search; their production application is unverified.

Typecheck, lint, all 176 tests and the production build passed. Tests cover validation, literal wildcard matching, minimal device results, pagination and two-user RLS. An isolated device-mode browser found a sample title and opened the filtered Journal view. Live managed search, account switching and full cross-module search remain unverified or incomplete.


### Workspace navigation commands — search increment

The command palette now derives navigation destinations from the same groups as the sidebar, including the personal management, productivity and exploration views. AI destinations remain conditional on AI access, and creation shortcuts still require write access. The initial palette shows a bounded set of navigation shortcuts plus the existing creation actions; typing filters all available commands. The search field label now reflects that the palette searches more than memories. Commands navigate to existing views without creating data. No migration is required.

Typecheck, lint, all 177 tests and the production build passed. Automated coverage compares command destinations with navigation groups and checks AI permission filtering. An isolated device-mode browser verified searching for and opening the Journal destination by keyboard. Live managed permissions, a full accessibility audit, additional creation commands and other cross-module record search remain unverified or incomplete.


### Recent goal progress — dashboard increment

The overview displays up to three recently updated goals, including completed goals, with their saved progress, target and calculated percentage. It uses the first page of the existing owner-filtered goal endpoint or local goal store, indicates when additional records exist, and opens the general Goals view. It resets the preview on owner changes, supports retry if loading fails, and does not send goal data to an AI provider. No migration is required beyond the existing goal schema and compatibility fallback.

Typecheck, lint, all 178 tests and the production build passed. Automated coverage checks preview bounds and additional pages. An isolated device-mode browser created a sample goal, displayed its 4/10 progress and opened Goals from the overview. Live managed mode and account switching remain unverified; goal-specific detail navigation, habit progress and the complete dashboard redesign remain incomplete. Existing migrations 004–052 remain unverified in production.


### Recent habit check-ins — dashboard increment

The overview displays up to three recently updated habits, including archived ones, with check-in and schedule status for the device's current calendar date. It uses the first page of the existing owner-filtered habits endpoint or local habit store, indicates when more records exist and opens the general Habits view. Preview state resets on owner changes, errors can be retried, and no habit data is sent to an AI provider. No migration is required beyond the existing habits schema and schedule compatibility fallback.

Typecheck, lint, all 179 tests and the production build passed. Automated coverage checks preview bounds and additional pages. In an isolated device-mode browser, a sample habit was created and checked in, the correct status appeared on the dashboard and its row opened Habits. Live managed mode and account switching remain unverified; habit-specific navigation and the complete dashboard redesign remain incomplete. Migrations 004–052 remain unverified in production.


### Shared calendars, controls and chart colors — design-system increment

Task, reminder, habit and journal calendars share token-based date buttons, selected states, focus colors and responsive grids; scheduled habit dates retain their existing emphasis and labels. Module form controls use shared surface, border and text tokens, and finance type and currency filters use a responsive layout. Finance progress indicators and the Connections graph use theme-aware colors. No data flows or migrations changed. This is a cross-module increment, not completion of the application-wide design system or dark theme.

Typecheck, lint, all 180 tests and the production build passed. Automated contrast checks cover selected graph marks and focus colors in both themes. An isolated device-mode browser selected a journal date and inspected the journal calendar and populated Connections graph in light and dark modes, and a sample expense and finance charts in both modes. The journal calendar in dark mode and populated finance in both modes had no document-level horizontal overflow at requested widths 360, 390, 768, 1024, 1440 and 1920 pixels. The other calendars, populated graph at every breakpoint, remaining modules, managed mode, overlays and comprehensive keyboard, screen-reader and contrast coverage remain unverified. Migrations 004–052 remain unverified in production.


### Responsive module records — design-system increment

Personal-management module rows now wrap long titles and descriptions, keep action groups within their containers, use theme tokens for actions, and retain the surface color when expanded content is hovered in dark mode. At narrow widths action buttons have a 40-pixel minimum height. This changes presentation only; existing record actions and authorization remain unchanged. It is a shared foundation, not completion of the full module redesign or accessibility pass. No migration is required.

Typecheck, lint, all 180 tests and the production build passed. In an isolated device-mode browser, a populated habit with an expanded calendar had no document-level overflow at requested widths 360, 390, 768, 1024, 1440 and 1920 pixels in dark mode; action buttons measured 40 pixels high at the narrowest width. A populated goal with expanded milestones was checked at 390 pixels, and a populated task board at 360 pixels in dark and 390 pixels in light mode. Live managed mode, remaining populated modules, complete keyboard and screen-reader coverage and a full accessibility audit remain unverified. Migrations 004–052 remain unverified in production.


### Dialog and compound input focus — accessibility and design-system increment

The global-search and assistant compound inputs now show the theme focus ring when their input receives keyboard focus. Dialog labels, file-selection controls and password controls use shared theme tokens, and dialog footers wrap on smaller screens. No data handling, authentication flow or database migration changed. This is a targeted improvement; the full design-system, theme and accessibility milestones remain incomplete.

Typecheck, lint, all 180 tests and the production build passed. In an isolated device-mode browser, Ctrl+K focused global search and displayed the theme focus ring in both light and dark modes; Escape closed the dialog. The dark search dialog had no document-level horizontal overflow at requested widths 360, 390, 768, 1024, 1440 and 1920 pixels. Account/password controls, file upload controls, other dialogs, managed mode and comprehensive accessibility remain unverified. Migrations 004–052 remain unverified in production.


### Collection label contrast and hover surfaces — design-system increment

Collection label text and backgrounds now use centralized colors with at least 4.5:1 contrast, while collection identity remains visible through the label and dot. Memory icons reuse the corresponding darker foreground. Memory and reminder hover surfaces use the active theme instead of a fixed light background. Existing data and actions are unchanged; no migration is required. This does not complete the application-wide theme or accessibility work.

Typecheck, lint, all 181 tests and the production build passed. Automated tests check all four collection label text/background token pairs. An isolated device-mode browser displayed populated All memories in both light and dark themes. Live managed mode, the full hover interaction, all components and comprehensive screen-reader, contrast and accessibility checks remain unverified. Migrations 004–052 remain unverified in production.


### Responsive status feedback — design-system increment

Workspace status messages can wrap long content on narrow screens, and the dismiss control has a descriptive accessible label and a 36-pixel minimum target. Existing status announcement, dismissal and timeout behavior are preserved. No migration is required; the full design-system and accessibility work remain incomplete.

Typecheck, lint, all 181 tests and the production build passed. In an isolated device-mode browser at 360 pixels, completing a sample reminder showed the status inside the viewport with a 36-pixel-high dismiss control and its accessible label. Long-message rendering, dismissal interaction, managed mode and comprehensive accessibility remain unverified. Migrations 004–052 remain unverified in production.


### Grouped dashboard previews — dashboard increment

The overview combines existing goal and habit previews into a single Goals and habits surface, and subscriptions, warranties and lending previews into a Coming up surface. Related panels use a two-column layout on wider screens and stack on smaller screens, with a nested heading hierarchy. Existing data requests, record links, loading and error states and refresh actions remain in place. Goal and habit selections still open their general module views. No migration is required. This is a dashboard increment, not completion of the requested redesign.

Typecheck, lint, all 181 tests and the production build passed. In an isolated device-mode browser, saved goal and habit previews and empty upcoming states were inspected in light and dark modes; the goal action opened Goals. The dashboard had no document-level horizontal overflow at requested widths 360, 390, 768, 1024, 1440 and 1920 pixels in both themes. Populated upcoming records, live managed mode, direct goal and habit detail navigation and comprehensive accessibility remain unverified or incomplete. Migrations 004–052 remain unverified in production.


### Direct goal navigation — dashboard increment

Selecting a recent goal on the dashboard opens that specific goal and its existing actions. The managed read validates the identifier, filters by authenticated owner and uses the existing fallback for databases without goal classification columns. Device mode reads the goal by ID from local storage. The selected view can return to the full list; a newly created goal returns to the list, and missing records produce an error rather than displaying a stale preview. Selection is scoped to the active workspace owner. No new migration is required; existing goal migrations, including 024 and optional 033, remain unverified in production.

Typecheck, lint, all 181 tests and the production build passed. Device-store tests cover direct lookup, invalid IDs and deleted records; the local PGlite migration-chain test checks two-user isolation of the corresponding query. In an isolated device-mode browser with multiple sample goals, selecting one showed only that goal, Show all restored the list, and creating a goal from the selected view returned to the list. Live managed Supabase behavior, account switching and other dashboard record links remain unverified or incomplete. Migrations 004–052 remain unverified in production.


### Direct habit navigation — dashboard increment

Selecting a recent habit opens that specific habit and its existing check-in and management actions. Managed mode validates its ID and date, reads the owner-scoped habit and check-in, and preserves the existing fallback for databases without custom schedule columns. Device mode reads the habit and date-specific check-in from local storage. The selected view can return to all habits; creating a new habit returns to the list. A missing habit produces an error rather than displaying a stale dashboard snapshot, and selection is scoped to the current owner. No new migration is required; existing habit migrations 025 and optional 034 remain unverified in production.

Typecheck, lint, all 181 tests and the final production build passed. Device tests cover direct lookup, ID and date validation, date-specific check-ins and deleted records. The local PGlite migration-chain test checks two-user isolation for the corresponding habit and check-in queries. In an isolated device-mode browser with two sample habits, the selected checked-in habit opened alone with its correct status, and Show all restored both records. Live managed Supabase behavior, account switching, creation from selection and other dashboard links remain unverified. Migrations 004–052 remain unverified in production.


### Conversation history and message presentation — assistant increment

Conversation history now has a bounded scroll area, clearer selected and question surfaces, and theme-aware spacing for messages and the composer. Filtering history no longer hides the open conversation or its unsaved follow-up when the selected record is absent from the filtered page. Conversation UI state resets when the active owner changes; managed mode requires a session owner ID before loading conversations; older session responses without one show a refresh message. Existing source references, consent and reviewed actions are preserved; no streaming or provider changes were made, and no migration is required. The complete assistant redesign remains incomplete.

Typecheck, lint, all 182 tests and the production build passed. A focused test covers keeping the selected conversation when it is absent from the filtered list and avoiding mismatched selections. In an isolated device-mode browser, a local answer displayed its source, and a no-match history filter retained both the open conversation and an unsaved follow-up. The populated dark-mode view had no document-level horizontal overflow at requested widths 360, 390, 768, 1024, 1440 and 1920 pixels; light mode was checked at 390 pixels. Live managed providers, account switching, full keyboard and screen-reader coverage, streaming and the rest of the assistant redesign remain unverified or incomplete. Migrations 004–052 remain unverified in production.


### Monthly finance overview — dashboard increment

The dashboard shows this device calendar month's recorded income and expenses by currency alongside goals and habits. It reuses the existing owner-scoped monthly summary or local summary, keeps currencies and transaction types separate, offers a Finance link and an independent retry state, and does not send financial data to an AI provider. State is keyed to the current owner. No new migration is required; managed totals depend on existing migrations 021 and 022, whose production application remains unverified. The full dashboard redesign remains incomplete.

Typecheck, lint, all 182 tests and the production build passed. Device summary tests cover separate currencies and transaction types. In an isolated device-mode browser, a sample INR expense appeared with its recorded total and View finance opened Finance. The populated dark dashboard had no document-level horizontal overflow at requested widths 360, 390, 768, 1024, 1440 and 1920 pixels; light mode was checked at 390 pixels. Live managed Supabase, account switching, month rollover and comprehensive accessibility remain unverified. Migrations 004–052 remain unverified in production.
