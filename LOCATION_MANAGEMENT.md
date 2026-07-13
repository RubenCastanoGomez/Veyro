# LOCATION MANAGEMENT

Coordinator locations are managed inside the selected event context.

## Creation Flow

1. Enter the location name and type.
2. Search for an address.
3. Select one of the suggested addresses.
4. Confirm the marker on the map.
5. Drag the marker if the operational pickup/drop-off point differs from the
   provider result.
6. Add instructions and save.

The form stores the normalized address and coordinates. Latitude and longitude
are hidden implementation fields, not manual coordinator inputs.

## Editing Flow

The location detail page includes the same address workflow. Legacy locations
with only an address and coordinates still open normally. Editing them allows
the coordinator to select a provider-backed address and refresh metadata.

If no provider-backed address exists yet, the saved coordinates still place the
marker. Moving it can request an approximate reverse-geocoded address, which is
applied only after the coordinator chooses to use it.

## Marker Adjustment

Dragging the marker updates coordinates and sets `marker_adjusted=true`.
Instructions, name and type are preserved. Reverse geocoding may show an
approximate address, but the coordinator decides whether to use it.

## Stored Fields

`event_locations` stores:

- `address`
- `formatted_address`
- `latitude`
- `longitude`
- `city`
- `region`
- `postal_code`
- `country`
- `country_code`
- `place_id`
- `geocoding_provider`
- `marker_adjusted`

Existing rows are preserved by the geocoding metadata migration.

## Duplicate Warnings

The server checks for likely duplicates in the same event using:

- same provider place id
- same normalized name and address
- very close coordinates

The warning does not block intentional cases such as different entrances,
parking areas or pickup/drop-off points at the same venue.

The coordinator must explicitly confirm the duplicate override before the
server accepts the second location.

## Permissions

Location creation and editing are coordinator-only operations for the active
event. RLS continues to scope `event_locations` by event membership and
coordinator role.
