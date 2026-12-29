-- The Reporting Officer the admin chose when making the login, kept until the person fills in
-- their unit and joining date.
alter table users add column ra_reporting_officer_id uuid references users(id) on delete set null;
