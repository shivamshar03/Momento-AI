# Deployment

Follow README.md and docs/CONFIGURATION.md for the complete Supabase, Vault, Cron, Vercel and provider setup. Apply `database/004_search.sql` after 001 and 003 to index full-text searches; no new variables or hosting configuration are needed for this increment. Semantic search needs the existing optional embedding configuration and active indexing worker. Run typecheck, lint, tests and production build locally; after deployment verify two-account isolation, indexing and search, scheduled reminders, and attachment permissions on an isolated environment before production rollout. No live deployment verification is implied by local tests.

For saved assistant answers, apply `database/005_assistant_history.sql` after migrations 001 and 003. This migration has only been tested locally; verify application and owner isolation in the target Supabase project. The existing 004 index migration also remains unverified in production.

Apply `database/006_conversations.sql` after 001 and 003 to enable managed conversations. Verify whether migrations 004, 005 and 006 are already applied in the target project, and apply any that are missing. Verify account isolation and provider behavior on an isolated environment before production use.

Apply `database/007_ai_memories.sql` after 001 and 003 to enable manual managed AI memories. Its production application is unverified. Verify owner isolation, opt-in behavior and provider data handling in an isolated environment; migrations 004–006 also remain unverified in production. There are no new environment variables for this feature.

Apply `database/008_conversation_search.sql` after 006 to enable paginated managed conversation search. Verify functions and RLS in the target project; 004 through 008 remain unverified in production.

Apply `database/009_conversation_ai_sources.sql` after 006 and 007 before deploying the conversation-source UI. It is unverified in production; apply and validate all pending migrations in an isolated target project first.

Apply `database/010_ai_memory_versions.sql` after 007 to enable AI-memory edit history. Earlier edits cannot be reconstructed. Production application and isolation remain unverified.

If code is deployed before migration 008, conversation search uses a bounded legacy fallback and displays a notice. If migration 009 is missing, conversation turns remain available but AI-memory source IDs are not retained; new responses display a warning. Apply 008 and 009 and refresh the Supabase schema cache where needed. The fallback handles only specifically identified missing-object errors; it does not replace target-project migration and permission checks.

Apply `database/011_ai_memory_search.sql` after 007 for full AI-memory pagination. Until then, the app falls back to a bounded 200-record search and displays a limitation notice. Production application and schema cache refresh remain unverified.

Apply `database/012_people.sql` after 003 to enable managed People records. This migration’s production application remains unverified. Device-mode people use local IndexedDB and need no database migration.

Apply `database/013_people_interactions.sql` after 012 to enable managed interaction history. The device database upgrades in the browser; close other Memento tabs if they block the upgrade. Production migration application and isolation remain unverified.

Apply `database/014_people_profile.sql` after 012 for extended people profiles. Without it, the app falls back to old fields and displays a setup notice; nonempty extended fields cannot be saved. Live schema-cache behavior and production application remain unverified.

Apply `database/015_people_ai_consent.sql` after 012 for per-person AI recall approval. Until it is applied the UI shows a setup notice and older contact operations use a limited fallback. Verify account-level and per-person opt-in, RLS and provider data handling in an isolated environment.

Apply `database/016_conversation_people_sources.sql` after 009 and 015 for persistent People references in new conversation turns. Missing-column compatibility preserves conversation access but cannot record those references until the migration is applied. Live deployment remains unverified.

Apply `database/017_inventory_details.sql` after 001 and 003 to enable managed structured item details. It is unverified in production. Device mode upgrades the workspace IndexedDB database; close other tabs if they block the upgrade. Existing notes and files should be verified in an isolated environment before production rollout.

Apply `database/018_inventory_location_history.sql` after 017 to record managed item-location changes. Earlier changes are not reconstructed. Device mode upgrades its workspace database; close other tabs if the upgrade is blocked. Production application and real-browser upgrades remain unverified.

Apply `database/019_locations.sql` after 001 and 003 to enable the managed location directory. It remains unverified in production. Device mode upgrades the workspace IndexedDB database to version 4; close other tabs if they block the upgrade. Item location text continues to work when the directory is unavailable.

Apply `database/020_inventory_loans.sql` after 017 and 018 to enable managed lending records; production application is unverified. Device mode upgrades workspace IndexedDB to version 5. Removing item details removes lending history.

Apply `database/021_finance_transactions.sql` after 003 to enable the managed transaction ledger. Production application and live RLS remain unverified. Device mode stores ledger data locally and needs no database migration.

Apply `database/022_finance_monthly_summary.sql` after 021 for managed monthly totals. The ledger remains available without it, but summaries show an error. Production application and schema-cache behavior are unverified.

Apply `database/023_subscriptions.sql` after 003 to enable managed subscriptions. Production application remains unverified. Device subscriptions use local IndexedDB.

Apply `database/024_goals.sql` after 003 for managed goals. Production application remains unverified. Device goals use local IndexedDB.

Apply `database/025_habits.sql` after 003 for managed habits and check-ins. Production application and live API behavior are unverified. Device habits use local IndexedDB.

Apply `database/026_journal.sql` after 003 for managed journal entries. Production application is unverified. Device journal entries use local IndexedDB and are unencrypted.

Apply `database/027_finance_category_summary.sql` after 021 to enable managed spending by category. Ledger and monthly totals remain usable without it. Production application remains unverified.

Apply `database/028_finance_budgets.sql` after 003 for managed budgets. Production application remains unverified. Device finance upgrades to IndexedDB version 2; close other tabs if the upgrade is blocked.

Apply `database/029_journal_search.sql` after 026 for managed journal search. Journal browsing remains available without it. Production application and schema cache behavior are unverified.

Apply `database/030_subscription_estimate.sql` after 023 for managed subscription estimates. The subscription list remains available without it. Production application is unverified.

Apply `database/031_goal_milestones.sql` after 024 for managed goal milestones. Device goals upgrade their IndexedDB database to version 2; close other tabs if the upgrade is blocked. Production application remains unverified.

Apply `database/032_journal_mood_search.sql` after 026 for managed journal mood filtering. Text search and ordinary browsing remain available without it. Production application is unverified.

Apply `database/033_goal_classification.sql` after 024 for goal priority and time horizon. Until then, goal operations use a limited fallback with a setup notice; nonempty new fields cannot be saved. Production application and live schema-cache behavior are unverified.

Apply `database/034_habit_schedule.sql` after 025 for managed habit weekday schedules. Before then, existing habit operations use a daily fallback and display a setup notice. Production application and live schema-cache behavior remain unverified.

Apply `database/035_finance_trend.sql` after 021 for managed expense trends. Other finance features remain available without it. Production application remains unverified.

Apply `database/036_journal_calendar_counts.sql` after 026 for managed calendar entry counts. Selecting dates remains available without it. Production application remains unverified.

Apply `database/037_journal_tags.sql` after 026 for managed journal tags. Device journal storage upgrades to IndexedDB version 2; close other tabs if the upgrade is blocked. Production application remains unverified.

Apply `database/038_journal_tag_search.sql` after 026 and 037 for managed tag filtering. Existing journal browsing and other search paths remain available without it. Production application is unverified.

Apply `database/039_finance_receipts.sql` after 017 and 021 for managed receipt links. Other finance features remain available without it. Device finance storage upgrades to IndexedDB version 3; close other tabs if an upgrade is blocked. Production application remains unverified.

Apply `database/040_finance_search.sql` after 021 for managed transaction text search. Existing browsing and filters remain available without it. Production application remains unverified.

Apply `database/041_goal_progress_history.sql` after 031 for managed goal history; existing goal operations work without it. Device goals upgrade to IndexedDB version 3; close other tabs if an upgrade is blocked. Production application remains unverified.

Apply `database/042_goal_habits.sql` after 025 and 031 for managed goal–habit links. Existing goal and habit operations remain available without it. Device goal storage upgrades to IndexedDB version 4; close other tabs if blocked. Production application remains unverified.

Apply `database/043_upcoming_warranties.sql` after 017 for the managed warranty overview. Item operations remain available without it. Production application remains unverified.

Apply `database/044_due_loans.sql` after 020 for the managed lending overview. Existing lending records remain available without it. Production application remains unverified.

Apply `database/045_journal_files.sql` after 017 and 037 for managed journal file links. Existing journal operations remain available without it. Device journal storage upgrades to IndexedDB version 3; close other tabs if blocked. Production application remains unverified.

The offline notice requires an online service-worker installation and activation. An updated worker may wait for older controlled tabs to close. It is not an offline workspace or synchronization mechanism.

Apply `database/046_reminder_recurrence.sql` after 003 and 017 for managed recurring reminders. Existing reminders work without it. Device workspace IndexedDB upgrades to version 6; close other tabs if blocked. Production application and live delivery remain unverified.

Apply `database/047_tasks.sql` after 003 for managed tasks. Device tasks use a separate IndexedDB database. Production application remains unverified.

Apply `database/048_task_subtasks.sql` after 047 for managed subtasks. Device task storage upgrades to IndexedDB version 2; close other tabs if blocked. Production application remains unverified.

Apply `database/049_task_history.sql` after 048 for managed task history. Device task storage upgrades to IndexedDB version 3; close other tabs if blocked. Production application remains unverified.

Apply `database/050_task_calendar.sql` after 047 for managed task calendar counts. Browsing tasks for a selected date remains available without it. Production application remains unverified.

Apply `database/051_task_dependencies.sql` after 048 for managed task dependencies. Device task storage upgrades to IndexedDB version 4; close other tabs if blocked. Production application remains unverified.

Apply `database/052_ai_memory_restore.sql` after 007 and 010 for managed in-place AI-memory restoration. Existing AI-memory editing and version copying remain available without it. Production application remains unverified.
