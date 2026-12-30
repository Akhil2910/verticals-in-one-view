-- Teams, daily work done reports and the holiday calendar (see src/lib/work.ts for the rules).
-- The new role is not used in this file: Postgres can't use an enum value in the
-- transaction that adds it.
alter type app_role add value if not exists 'staff';

create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  lead_id uuid references users(id) on delete set null,
  vertical_id uuid references verticals(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index teams_name_key on teams (lower(name));
create index teams_lead_idx on teams (lead_id);

create table team_members (
  team_id uuid not null references teams(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  -- Reports are expected, and the lead can read them, from this day.
  since date not null,
  primary key (team_id, user_id)
);
create index team_members_user_idx on team_members (user_id);

create table team_projects (
  team_id uuid not null references teams(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  primary key (team_id, project_id)
);

create table day_reports (
  id uuid primary key default gen_random_uuid(),
  -- The report outlives the login, so project hours stay right.
  user_id uuid references users(id) on delete set null,
  user_name text not null,
  day date not null,
  kind text not null check (kind in ('Office', 'Field visit', 'Tour', 'Training', 'Leave')),
  problem text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);
create index day_reports_day_idx on day_reports (day);

create table day_entries (
  report_id uuid not null references day_reports(id) on delete cascade,
  position integer not null,
  project_id uuid references projects(id) on delete set null,
  -- Null means other office work.
  project_name text,
  work text not null,
  hours numeric not null check (hours > 0 and hours <= 24),
  done boolean not null,
  primary key (report_id, position)
);
create index day_entries_project_idx on day_entries (project_id);

create table holidays (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  name text not null,
  optional boolean not null default false,
  unique (day, name)
);

-- Holidays entered for the Research Associate tracker move here, so there is one calendar.
insert into holidays (day, name)
  select distinct d::date, coalesce(l.note, 'Holiday') from ra_leave l, generate_series(l.from_date, l.to_date, interval '1 day') d
  where l.person_id is null;
delete from ra_leave where person_id is null;

-- Government of Telangana, G.O.Rt.No.1743, General Administration (Spl.E) Department, 28-11-2026.
-- Sundays and second Saturdays are holidays too; the app works those out.
insert into holidays (day, name, optional) values
  ('2027-01-14', 'Bhogi', false),
  ('2027-01-15', 'Sankranthi / Pongal', false),
  ('2027-01-26', 'Republic Day', false),
  ('2027-03-06', 'Mahashivaratri', false),
  ('2027-03-10', 'Ramzan (Eid-ul-Fitr)', false),
  ('2027-03-11', 'Following day of Ramzan', false),
  ('2027-03-23', 'Holi', false),
  ('2027-03-26', 'Good Friday', false),
  ('2027-04-05', 'Babu Jagjivan Ram''s Birthday', false),
  ('2027-04-07', 'Ugadi', false),
  ('2027-04-14', 'Dr. B. R. Ambedkar''s Birthday', false),
  ('2027-04-15', 'Sri Rama Navami', false),
  ('2027-05-17', 'Bakrid (Eid-ul-Azha)', false),
  ('2027-06-16', 'Shahadat Imam Hussain (10th Moharrum)', false),
  ('2027-08-02', 'Bonalu', false),
  ('2027-08-15', 'Independence Day', false),
  ('2027-08-15', 'Eid Milad-un-Nabi', false),
  ('2027-08-26', 'Sri Krishnashtami', false),
  ('2027-09-04', 'Vinayaka Chavithi', false),
  ('2027-10-02', 'Mahatma Gandhi Jayanthi', false),
  ('2027-10-07', 'Saddula Bathukamma (Durgashtami)', false),
  ('2027-10-09', 'Vijaya Dasami / Dussehra', false),
  ('2027-10-10', 'Following day of Vijaya Dasami', false),
  ('2027-10-29', 'Deepavali', false),
  ('2027-11-14', 'Karthika Purnima / Gurunanak''s Jayanthi', false),
  ('2027-12-25', 'Christmas', false),
  ('2027-12-26', 'Following day of Christmas (Boxing Day)', false),
  ('2027-01-01', 'New Year Day', true),
  ('2027-01-06', 'Shab-e-Meraj', true),
  ('2027-01-16', 'Kanumu', true),
  ('2027-01-24', 'Shab-e-Barat', true),
  ('2027-02-11', 'Sri Panchami', true),
  ('2027-02-28', 'Shahadat Hazrath Ali (R.A.)', true),
  ('2027-03-05', 'Jumatul-Vida', true),
  ('2027-03-07', 'Shab-e-Qader', true),
  ('2027-04-14', 'Tamil New Year''s Day', true),
  ('2027-04-19', 'Mahaveer Jayanthi', true),
  ('2027-05-09', 'Basava Jayanthi', true),
  ('2027-05-20', 'Buddha Purnima', true),
  ('2027-05-25', 'Eid-e-Ghadeer', true),
  ('2027-06-14', '9th Moharram', true),
  ('2027-07-05', 'Ratha Yathra', true),
  ('2027-07-25', 'Arbayeen', true),
  ('2027-08-13', 'Varalakshmi Vratham', true),
  ('2027-08-15', 'Parsi New Year''s Day', true),
  ('2027-08-17', 'Sravana Purnima / Rakhi Purnima', true),
  ('2027-09-13', 'Yazdahum Shareef', true),
  ('2027-10-08', 'Maharnavami', true),
  ('2027-10-15', 'Birthday of Hazrath Syed Mohd. Juvanpuri Mahdi', true),
  ('2027-10-28', 'Naraka Chathurdhi', true),
  ('2027-12-12', 'Birthday of Hazrath Ali (R.A.)', true),
  ('2027-12-24', 'Christmas Eve', true)
on conflict (day, name) do nothing;
