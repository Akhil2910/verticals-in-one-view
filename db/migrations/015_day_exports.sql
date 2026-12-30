-- A person's work done report, exported for a period. Its days lock at locks_at (see src/lib/work.ts).
create table day_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  user_name text not null,
  from_day date not null,
  to_day date not null check (to_day >= from_day),
  exported_at timestamptz not null default now(),
  locks_at timestamptz not null default now() + interval '2 days',
  reopened_at timestamptz,
  reopened_by text
);
create index day_exports_user_idx on day_exports (user_id, from_day);
