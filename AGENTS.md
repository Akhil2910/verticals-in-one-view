<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Self-hosted: Postgres (AWS RDS) via `postgres` in `src/server/db.server.ts`; schema changes are new files in `db/migrations/` (applied in name order by the app itself before its first request, `src/server/migrate.server.ts`, or by hand with `scripts/migrate.mjs`). Supabase is no longer used.
- Signed-in pages live under `src/routes/app*.tsx` with a client-only (`ssr: false`) `/app` layout that loads the user's role into route context via the `getMe` server function; role-specific pages redirect in `beforeLoad`. Accounts with `must_change_password` are sent to `/app/account` first.
- Sessions: random token in an httpOnly cookie, only its sha256 stored in `sessions`; passwords hashed with scrypt (`src/server/auth.server.ts`).
- Access rules are enforced in server functions (`src/lib/api.functions.ts`, `src/lib/admin.functions.ts`), not in the UI: vertical heads read and write only their own vertical (and only read its Research Associates), officials read everything, admins do everything. Every handler calls `requireUser(...)` first, except `getLive` (`src/lib/live.functions.ts`), which feeds the public `/live` page and returns counts and the names of pictures and partners uploaded for it only: no money, issues, project names or people. Why: there is no row-level security any more.
- Server-only modules (`src/server/*.server.ts`) are imported with `await import(...)` inside handlers so they never reach the browser bundle.
- Institute-wide files (audits, reports, pictures for `/live`) live in `records`; `mou_photo`, `event_photo`, `partner_logo` and `client_logo` rows are public through `/api/records/:id`, all other categories need an admin or official.
- Uploaded files are shown inside the app by `src/components/file-viewer.tsx`, in the browser only: never send a document to an outside viewer, and show converted Word files only in the script-free sandboxed frame. Choosing a file always goes through `src/components/file-drop.tsx`; where several can be added at once, `src/components/file-batch.tsx` sends each in its own request, as nginx limits the size of one request. Projects need a document and a photo before they can be saved; videos are optional.
- Project expenditure is always the sum of its lines (man hours, travel, equipment, named `other_expenses`), worked out by the server on save and refused above the project cost (`src/lib/data.ts`). `misc_expenses` is retired and stays 0. `amount_receivable` (13) is no longer shown, as NIUM does not track billing separately; stored values are kept.
- Conference room (`src/lib/room.functions.ts`, `/app/room`): every signed-in role can see and book; people change their own bookings, admins any. Overlaps are refused by an exclusion constraint in the database; dates and times are India time.
- Research Associate tracker (`/app/research`, `/app/admin/research`): the rules (periods, idle time, targets, scores, reminders) are plain functions in `src/lib/ra.ts`, and the output form's fields and checks are declared once in `src/lib/ra-output.ts`, which draws the form and validates every save. RAs write only their own records and nothing waits for approval; only a person's Reporting Officer corrects marks, Scopus and impact factor, and corrections sit beside the RA's value, never over it. Who may see whom is `canSee` in `src/server/ra.server.ts`. Counting starts on 1 January 2027. Targets, states and scores are always worked out, never stored.
- The roles `research_associate` and `reporting_officer` see the tracker, the conference room, their account and, when in a team or leading one, the daily work pages only. Any handler that reads projects or their files must call `requireUser(PROJECT_ROLES)`, not `requireUser()`.
- Teams and daily reports (`/app/day`, `/app/team-reports`, `/app/teams`): the rules are plain functions in `src/lib/work.ts`, handlers in `src/lib/work.functions.ts`. People write only their own report, for today and the 7 days before. `seesTeam` decides who reads a team's reports (its lead, its vertical's head, officials, admins), and only from the day each person joined; `editsTeam` decides who changes it. The `staff` role sees daily work, the conference room and its account only, with the names of its teams' projects and no money. Missing days are worked out, never stored.
- Office holidays live in one table, `holidays` (`/app/admin/calendar`), used by daily reports and by the Research Associate tracker (`allLeave`); `ra_leave` holds only people's own leave. Sundays and second Saturdays are worked out in `closedFor`. Optional holidays are working days.
- Public signup is disabled; accounts are created only by admin server functions (the `/setup` page works only while no admin exists).
- Physical progress applicability is stored in a separate boolean without replacing the percentage; form, details, tables and reports use the shared applicability predicate. Why: preserves existing numeric data and distinguishes not applicable from zero.
- Deployment: `infra/aws/` (CloudFormation + scripts); see `infra/aws/README.md`.
