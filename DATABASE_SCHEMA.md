# Database schema

Apply version-controlled migrations in deployment order: 001 workspace, 003 accounts, 004 search index, and 002 scheduling after its Vault prerequisites. Existing deployments should apply only migrations they have not already applied. `public.memories` stores owner-scoped notes, links, files, items and reminders, optional vectors and delivery state. Its RLS policies restrict access to the authenticated owner and apply account access restrictions. `memento_jobs` stores private accounts, devices and leased jobs; Storage uses a private owner-scoped bucket. Migration 004 adds a GIN full-text expression index without changing records. See SQL files for exact constraints, triggers and permissions.

Migration ledger: `004_search.sql` (search index; depends on 001; PGlite tested; production status unknown), `005_assistant_history.sql` (owner-scoped saved answers with RLS; depends on 001 and 003; PGlite isolation tested; production application unverified). Apply pending migrations using the Supabase SQL Editor after confirming the target project and existing migration state.

`006_conversations.sql` adds owner-scoped conversations and turns, a composite owner/conversation foreign key, restrictive write policies and cascade deletion. It depends on 001 and 003, has local PGlite isolation tests, and its production application remains unverified.

`007_ai_memories.sql` adds owner-scoped user-entered AI memories and per-record provider approval, with account access restrictions and RLS. It depends on 001 and 003; PGlite isolation tests were run. Production application has not been verified.

`008_conversation_search.sql` adds an invoker-security paginated conversation search function; it depends on 006 and enforces existing RLS. Local PGlite tests passed. Its production application remains unverified.

`009_conversation_ai_sources.sql` adds an AI-memory source ID array to conversation turns without copying memory content. It depends on 006 and 007, preserves existing turns, and was tested locally with PGlite. Its production application is unverified.

`010_ai_memory_versions.sql` depends on 007 and captures prior AI-memory values through a hardened trigger. History is owner-scoped, read-only to authenticated users and cascades on memory deletion. PGlite tests passed; its production application remains unverified.

`011_ai_memory_search.sql` adds owner-RLS-preserving, invoker-security pagination over AI memories. It depends on 007, was tested in the local migration chain, and is not verified in production.

`012_people.sql` creates an owner-scoped contact table with account access policies and a paginated-list index. It depends on 003, has local PGlite two-user and read-only isolation tests, and its production application is unverified.

`013_people_interactions.sql` adds owner-scoped dated people interactions and a composite foreign key to 012; deleting a person cascades to interactions. Local PGlite migration-chain and isolation tests passed. Production application has not been verified.

`014_people_profile.sql` adds occupation, interests and anniversary fields to 012 with backward-compatible defaults and column update grants. PGlite migration and RLS tests passed. Production application has not been verified.

`015_people_ai_consent.sql` adds per-person AI approval, default false, to 012. Local migration-chain and RLS tests passed; production application has not been verified.

`016_conversation_people_sources.sql` adds People source IDs to conversation turns, preserving existing turns. It depends on 009 and 015; local PGlite tests passed, production status is unverified.

`017_inventory_details.sql` adds owner-scoped structured details to existing Item memories, a composite owner/item foreign key and an item-kind guard. Deleting an Item cascades to its details. It depends on 001 and 003, was tested locally with PGlite, and has not been verified in production.

`018_inventory_location_history.sql` adds owner-scoped location-change history and a hardened trigger on inventory details. It depends on 017, cascades on detail deletion, and does not backfill earlier locations. PGlite tests passed; production application remains unverified.

`019_locations.sql` adds an owner-scoped nested location directory with immutable parents, owner-aware foreign key and invoker-security parent checks. Parent deletion requires deleting children first; account deletion cascades the tree. It does not link locations to item details. Local PGlite tests passed; production application remains unverified.

`020_inventory_loans.sql` adds owner-scoped lending records with a composite foreign key to item details and cascade deletion. It depends on 017 and 018, has local PGlite isolation tests, and remains unverified in production.

`021_finance_transactions.sql` adds owner-scoped manual income and expense transactions with integer minor units, four allowed currencies, access policies and paginated ordering. It depends on 003 and was tested locally; production application is unverified.

`022_finance_monthly_summary.sql` adds an invoker-security monthly aggregation function over owner-visible finance transactions, grouped by currency and kind. It depends on 021 and was locally tested; production application is unverified.

`023_subscriptions.sql` adds owner-scoped manually maintained subscriptions with fixed two-decimal currency amounts, billing frequency and cancellation status. It depends on 003 and passed local migration/RLS tests; production application is unverified.

`024_goals.sql` creates owner-scoped manual goals with bounded integer target/progress, optional target date and completion status. It depends on 003 and passed local migration/RLS tests; production application is unverified.

`025_habits.sql` adds owner-scoped habits and date-based check-ins with a composite owner/habit foreign key and cascade deletion. Check-ins are unique per owner, habit and day. It depends on 003 and has local migration/RLS tests; production application remains unverified.

`026_journal.sql` creates owner-scoped dated journal entries with plain text and optional mood. It depends on 003 and passed local migration/RLS tests; production application is unverified.

`027_finance_category_summary.sql` adds an owner-RLS-preserving monthly expense aggregation grouped by currency and category, with 20 categories plus a combined remainder per currency. It depends on 021 and has local migration/isolation tests; production application is unverified.

`028_finance_budgets.sql` creates owner-scoped monthly spending limits, unique per currency and month. It depends on 003 and has local migration/RLS tests; production application is unverified.

`029_journal_search.sql` adds invoker-security owner-scoped paginated title/body substring search. It depends on 026, passed local migration/isolation tests, and is unverified in production.

`030_subscription_estimate.sql` adds an owner-RLS invoker function for approximate monthly subscription costs per currency. It depends on 023, passed local tests, and is unverified in production.

`031_goal_milestones.sql` adds owner-scoped milestones linked by a composite owner/goal foreign key, cascading on goal deletion. It depends on 024, passed local migration/RLS tests and is unverified in production.

`032_journal_mood_search.sql` adds invoker-security paginated journal filtering by mood and optional text. It depends on 026 and is locally tested; production application is unverified.

`033_goal_classification.sql` adds optional priority and time-horizon fields to goals with backward-compatible defaults and column update grants. It depends on 024, passed local tests and is unverified in production.

`034_habit_schedule.sql` adds a nonempty weekday bitmask to habits, defaulting to all seven days. It depends on 025 and has local migration/RLS tests; production application is unverified.

`035_finance_trend.sql` adds an invoker-security six-month expense trend grouped by month and currency. It depends on 021, passed local isolation tests, and is unverified in production.

`036_journal_calendar_counts.sql` adds an owner-RLS invoker function for per-day journal entry counts within one month. It depends on 026, passed local isolation tests and is unverified in production.

`037_journal_tags.sql` adds owner-scoped case-sensitive tags with a composite entry/owner foreign key and cascade deletion. It depends on 026, passed local tests and is unverified in production.

`038_journal_tag_search.sql` adds owner-RLS paginated journal filtering by exact tag with optional text and mood. It depends on 026 and 037, passed local isolation tests, and is unverified in production.

`039_finance_receipts.sql` adds owner-scoped transaction-to-File links with composite foreign keys and cascade deletion of links. It depends on 017 and 021, has local migration and isolation tests, and is unverified in production.

`040_finance_search.sql` adds owner-RLS invoker transaction substring search with optional filters and bounded pages. It depends on 021, passed local migration/isolation tests, and is unverified in production.

`041_goal_progress_history.sql` adds owner-readable progress snapshots written by a restricted trigger and cascading with goal deletion. Existing goals are not backfilled. It depends on 031, passed local migration/isolation tests, and is unverified in production.

`042_goal_habits.sql` adds owner-scoped goal–habit links with composite foreign keys cascading on either parent deletion. It depends on 025 and 031, passed local migration/isolation tests and is unverified in production.

`043_upcoming_warranties.sql` adds an owner-RLS invoker function for the next 30 calendar days of item warranty expirations, limited to six rows. It depends on 017, passed local isolation tests and is unverified in production.

`044_due_loans.sql` adds an owner-RLS invoker function for overdue and upcoming dated outstanding loans, limited to six rows. It depends on 020, passed local isolation tests and is unverified in production.

`045_journal_files.sql` adds owner-scoped journal-to-File links with composite foreign keys cascading when either parent is deleted. It depends on 017 and 037, passed local migration/isolation tests and is unverified in production.

`046_reminder_recurrence.sql` adds owner-scoped fixed-interval recurrence settings and a completion trigger. It depends on 003 and 017, passed local migration/isolation tests, and is unverified in production.

`047_tasks.sql` adds owner-scoped tasks with status, priority and due date. It depends on 003, passed local migration/isolation tests and is unverified in production.

`048_task_subtasks.sql` adds owner-scoped subtasks with a composite task/owner foreign key and cascading deletion. It depends on 047, passed local isolation tests and is unverified in production.

`049_task_history.sql` adds owner-readable task snapshots written by a restricted trigger and cascading on task deletion. It depends on 048, passed local isolation tests and is unverified in production.

`050_task_calendar.sql` adds an owner/due-date index and an invoker-security per-day task count function. It depends on 047, passed local isolation tests and is unverified in production.

`051_task_dependencies.sql` adds owner-scoped task edges with composite owner foreign keys and a restricted, serialized cycle-checking insertion function. It depends on 048, passed local tests and is unverified in production.

`052_ai_memory_restore.sql` adds an invoker-security conditional AI-memory update for reviewed restoration. It depends on 007 and 010, passed local isolation tests and is unverified in production.
