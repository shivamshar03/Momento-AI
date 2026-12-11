# Momento AI development

- Preserve existing functionality and user changes; implement real, usable features rather than placeholders.
- Maintain owner isolation, authorization, privacy and backward compatibility in managed and device modes.
- Test every major development. Run typecheck, lint, tests and build for major milestones; document external-service limitations.
- After each validated major milestone, review the diff for secrets, stage only relevant files, create a meaningful commit, push to the requested branch and verify the remote SHA. Never force-push or expose secrets.
- Continue to the next pending feature while authorized and resources permit; do not treat a push as completion of the roadmap.
- Keep `IMPLEMENTATION_PROGRESS.md` and `docs/AUTONOMOUS_EXECUTION_STATE.json` accurate, including the last previously verified push and any unfinished work. Do not claim a commit contains its own SHA.
- Track migration dependencies and production application separately. Do not claim migrations are deployed without verification or make unsafe production database changes.

- Keep the single Next.js, Supabase and Vercel architecture; use backward-compatible changes and handle unavailable backend capabilities clearly.
- Build a distinct, restrained visual identity with centralized design tokens and reusable components; avoid decorative clutter and fabricated user data.
- Design responsive, touch-friendly layouts and support keyboard navigation, visible focus, semantic labels and reduced motion; target WCAG 2.2 AA and inspect rendered interfaces.
