-- More kinds of public file for the /live page: event photos, partner logos and client logos.
alter table records drop constraint records_category_check;
alter table records add constraint records_category_check
  check (category in ('audit', 'report', 'mou_photo', 'event_photo', 'partner_logo', 'client_logo', 'other'));
