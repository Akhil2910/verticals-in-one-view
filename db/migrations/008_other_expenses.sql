-- Expenses a project names itself: [{"name": "Venue hire", "amount": 12000}]. Replaces the
-- single miscellaneous figure; misc_expenses stays, always 0, so older backups still load.
alter table projects add column other_expenses jsonb not null default '[]'::jsonb;
