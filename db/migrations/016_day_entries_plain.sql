-- Daily reports no longer ask for hours or a status. Values already entered are kept, but not shown.
alter table day_entries alter column hours drop not null;
alter table day_entries alter column done drop not null;
