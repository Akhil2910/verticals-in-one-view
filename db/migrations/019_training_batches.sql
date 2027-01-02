-- Batches of a training project: [{"name": "Batch 1", "from": "2027-01-04", "to": "2027-01-08", "venue": "NIUM", "participants": 32}].
-- With batches, projects.participants is their sum, worked out by the server on save.
alter table projects add column batches jsonb not null default '[]'::jsonb;
