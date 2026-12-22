-- What a project's expenditure went on. `expenditure` stays the total shown everywhere.
-- [{ "role": "...", "hours": 40, "amount": 20000 }], in the order entered; amount may be null.
alter table projects add column man_hours jsonb not null default '[]'::jsonb;
alter table projects add column travel_expenses numeric not null default 0;
alter table projects add column equipment_expenses numeric not null default 0;
alter table projects add column misc_expenses numeric not null default 0;

-- Institute-wide files that belong to no single project: audits, reports and MoU photos.
-- MoU photos are shown on the public /live page; everything else needs a sign-in.
create table records (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('audit', 'report', 'mou_photo', 'other')),
  title text not null,
  record_date date,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  data bytea not null,
  uploaded_by uuid references users(id) on delete set null,
  uploaded_by_name text,
  created_at timestamptz not null default now()
);
create index records_category_idx on records (category, created_at);
