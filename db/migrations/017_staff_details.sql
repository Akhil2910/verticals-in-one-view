-- Details printed on the work done report. An export keeps them as they were that day.
alter table users add column designation text, add column employee_id text, add column section text, add column reporting_to text;
alter table day_exports add column details jsonb;
