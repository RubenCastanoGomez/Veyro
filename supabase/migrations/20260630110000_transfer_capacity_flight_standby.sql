alter table public.transfers
  add column if not exists luggage_count integer not null default 0 check (luggage_count >= 0 and luggage_count <= 99),
  add column if not exists fits_standard_vehicle text not null default 'yes' check (fits_standard_vehicle in ('yes', 'no', 'unsure')),
  add column if not exists requires_capacity_review boolean not null default false,
  add column if not exists is_flight_related boolean not null default false,
  add column if not exists flight_number text,
  add column if not exists airline text,
  add column if not exists flight_scheduled_arrival timestamptz,
  add column if not exists flight_terminal text,
  add column if not exists flight_origin text;

alter table public.drivers
  add column if not exists standby_mode text not null default 'general_availability' check (standby_mode in ('shuttle_rotation', 'scheduled_pickup', 'general_availability')),
  add column if not exists standby_route_description text,
  add column if not exists standby_frequency_minutes integer check (standby_frequency_minutes is null or standby_frequency_minutes > 0),
  add column if not exists standby_instructions text;

create index if not exists transfers_capacity_review_idx
  on public.transfers(event_id, requires_capacity_review)
  where requires_capacity_review = true;

create index if not exists transfers_flight_related_idx
  on public.transfers(event_id, is_flight_related)
  where is_flight_related = true;
