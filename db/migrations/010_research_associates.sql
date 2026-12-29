-- Research Associate tracker (see src/lib/ra.ts for the rules). A "unit" is a vertical.
-- The new role names are not used in this file: Postgres can't use an enum value in the
-- transaction that adds it.
alter type app_role add value if not exists 'research_associate';
alter type app_role add value if not exists 'reporting_officer';

create table ra_people (
  id uuid primary key default gen_random_uuid(),
  -- The RA's own login. Kept apart so the record outlives the login.
  user_id uuid unique references users(id) on delete set null,
  name text not null,
  designation text not null check (designation in ('RA', 'SRA')),
  vertical_id uuid not null references verticals(id) on delete restrict,
  reporting_officer_id uuid references users(id) on delete set null,
  joining_date date not null,
  -- Last working day, once the person has left.
  left_on date,
  orcid text,
  expertise text,
  created_at timestamptz not null default now()
);
create index ra_people_vertical_idx on ra_people (vertical_id);

-- Leave of one person, or a holiday for everyone when person_id is null.
create table ra_leave (
  id uuid primary key default gen_random_uuid(),
  person_id uuid references ra_people(id) on delete cascade,
  from_date date not null,
  to_date date not null,
  note text,
  check (to_date >= from_date)
);

create table ra_files (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references ra_people(id) on delete cascade,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
create index ra_files_person_idx on ra_files (person_id);

create table ra_tasks (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references ra_people(id) on delete cascade,
  name text not null,
  own_research boolean not null,
  given_by uuid references users(id) on delete set null,
  given_by_name text not null,
  date_given date not null,
  due_date date not null,
  project_id uuid references projects(id) on delete set null,
  project_name text not null,
  expected_result text not null,
  -- Status and done_on follow the task's latest weekly update.
  status text not null default 'In progress' check (status in ('In progress', 'Done', 'Carried forward')),
  done_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (due_date >= date_given)
);
create index ra_tasks_person_idx on ra_tasks (person_id);

create table ra_task_months (
  task_id uuid not null references ra_tasks(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  planned_days numeric not null check (planned_days between 0 and 31),
  primary key (task_id, month)
);

-- One row per task per week; `week` is always the Friday.
create table ra_updates (
  task_id uuid not null references ra_tasks(id) on delete cascade,
  week date not null check (extract(isodow from week) = 5),
  work_done text not null,
  days_spent numeric not null check (days_spent between 0 and 7),
  status text not null check (status in ('In progress', 'Done', 'Carried forward')),
  reason text,
  proof_link text,
  proof_file uuid references ra_files(id) on delete set null,
  primary key (task_id, week)
);

-- That a week was filled in and, when short of work, whom the RA asked for some.
create table ra_weeks (
  person_id uuid not null references ra_people(id) on delete cascade,
  week date not null check (extract(isodow from week) = 5),
  asked_name text,
  asked_on date,
  saved_at timestamptz not null default now(),
  primary key (person_id, week)
);

create table ra_outputs (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references ra_people(id) on delete cascade,
  -- The other RA on a joint output: entered once, counted for both.
  co_person_id uuid references ra_people(id) on delete set null,
  co_role text,
  co_contribution text,
  type text not null check (type in ('research', 'policy', 'technical', 'proposal', 'article', 'internal')),
  title text not null,
  status text not null,
  date_submitted date,
  -- Every other field of the form, by its key in src/lib/ra-output.ts.
  data jsonb not null default '{}'::jsonb,
  authors jsonb not null default '[]'::jsonb,
  marks jsonb not null default '{}'::jsonb,
  high_similarity boolean not null default false,
  -- The files in place when similarity was last too high; both must be replaced to clear it.
  flagged_files jsonb,
  -- When the status became Published: decides which version of the score settings applies.
  published_at timestamptz,
  checked_by_name text,
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (co_person_id is distinct from person_id)
);
create index ra_outputs_person_idx on ra_outputs (person_id);
create index ra_outputs_co_person_idx on ra_outputs (co_person_id);

-- The Reporting Officer's corrections. The RA's own value stays in the output.
create table ra_corrections (
  output_id uuid not null references ra_outputs(id) on delete cascade,
  field text not null,
  value text not null,
  reason text not null,
  by_name text not null,
  at timestamptz not null default now(),
  primary key (output_id, field)
);

create table ra_past_work (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references ra_people(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  kind text not null check (kind in ('Project', 'Report', 'Field visit', 'Training', 'Other')),
  title text not null,
  description text not null,
  given_by_name text not null,
  proof_link text,
  proof_file uuid references ra_files(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index ra_past_work_person_idx on ra_past_work (person_id);

-- Each save adds a version; the defaults in src/lib/ra.ts apply until the first one.
create table ra_score_settings (
  applies_from timestamptz primary key default now(),
  scores jsonb not null,
  by_name text not null
);

create table ra_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  person_id uuid not null references ra_people(id) on delete cascade,
  by_name text not null,
  record text not null,
  record_id uuid,
  record_name text not null,
  field text not null,
  old_value text,
  new_value text
);
create index ra_log_person_idx on ra_log (person_id, at);
