-- Conference room bookings. Times are minutes after midnight, India time.
create table room_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_date date not null,
  start_min integer not null check (start_min >= 0),
  end_min integer not null check (end_min <= 1440),
  purpose text not null check (btrim(purpose) <> ''),
  attendees integer check (attendees > 0),
  notes text,
  -- Shared by the bookings of one weekly series.
  series_id uuid,
  booked_by uuid references users(id) on delete set null,
  booked_by_name text not null,
  created_at timestamptz not null default now(),
  check (end_min > start_min),
  -- Two bookings can never overlap, even when saved at the same moment. Counted in minutes
  -- from a fixed day, so back-to-back bookings (11:00 end, 11:00 start) are fine.
  constraint room_bookings_no_overlap exclude using gist (
    int4range((booking_date - date '2000-01-01') * 1440 + start_min, (booking_date - date '2000-01-01') * 1440 + end_min) with &&
  )
);
create index room_bookings_date_idx on room_bookings (booking_date);
