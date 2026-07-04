alter table public.event_locations
  add column if not exists formatted_address text,
  add column if not exists city text,
  add column if not exists region text,
  add column if not exists postal_code text,
  add column if not exists country text,
  add column if not exists country_code text,
  add column if not exists place_id text,
  add column if not exists geocoding_provider text,
  add column if not exists marker_adjusted boolean not null default false;

update public.event_locations
set
  formatted_address = coalesce(formatted_address, address),
  geocoding_provider = coalesce(geocoding_provider, 'legacy')
where formatted_address is null
   or geocoding_provider is null;

create index if not exists event_locations_event_place_id_idx
on public.event_locations(event_id, place_id)
where place_id is not null;
