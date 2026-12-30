-- Monthly closing of daily reports (rules in src/lib/work.ts). The new role is not used in this file:
-- Postgres can't use an enum value in the transaction that adds it.
alter type app_role add value if not exists 'hr';

-- One row: the day of the month on which reports usually close.
create table report_settings (
  id boolean primary key default true check (id),
  closing_day integer not null default 21 check (closing_day between 1 and 31)
);
insert into report_settings default values;

-- Months whose closing date differs from the usual one, is fixed because it is over, or that HR has exported.
create table report_months (
  month text primary key check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  closes_on date not null unique,
  exported_at timestamptz,
  exported_by text,
  -- Everyone in the export, with their name, details and teams as they were.
  people jsonb
);

-- Every change a lead made to a member's report after the month closed. `was` is null if there was no report.
create table day_corrections (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references day_reports(id) on delete cascade,
  changed_by uuid references users(id) on delete set null,
  changed_by_name text not null,
  changed_at timestamptz not null default now(),
  reason text not null,
  was jsonb
);
create index day_corrections_report_idx on day_corrections (report_id, changed_at);

-- A person's own export no longer locks anything.
alter table day_exports alter column locks_at drop not null, alter column locks_at drop default;
