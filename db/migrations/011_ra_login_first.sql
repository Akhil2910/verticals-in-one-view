-- A Research Associate's login can be made before their record: they fill in the rest
-- (vertical, joining date…) at first sign-in. Until then the designation waits here.
alter table users add column ra_designation text check (ra_designation in ('RA', 'SRA'));
