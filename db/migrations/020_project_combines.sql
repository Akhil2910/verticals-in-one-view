-- Batch projects that were combined into one. `was` keeps the original rows and what was linked to
-- each (files, daily report lines, teams, tasks), so that a mistake can be put right by hand.
create table project_combines (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references projects(id) on delete set null,
  combined_by uuid references users(id) on delete set null,
  combined_by_name text not null,
  combined_at timestamptz not null default now(),
  was jsonb not null
);
