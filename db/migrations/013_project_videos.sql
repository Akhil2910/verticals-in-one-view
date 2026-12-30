-- Projects can also hold videos. They are optional: only documents and photos are required.
alter table project_files drop constraint project_files_kind_check;
alter table project_files add constraint project_files_kind_check check (kind in ('document', 'photo', 'video'));
