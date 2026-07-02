# STANDBY MODEL

## Goal

Avoid using a single ambiguous `standby` concept for different operational situations.

## Database Fields

The migration `20260630110000_transfer_capacity_flight_standby.sql` adds these non-destructive fields to `drivers`:

- `standby_mode`
- `standby_route_description`
- `standby_frequency_minutes`
- `standby_instructions`

Existing `standby_location_id` is preserved.

## Modes

- `general_availability`: driver is available at a standby point.
- `shuttle_rotation`: driver runs a repeated route such as Hotel to Venue every 10-15 minutes.
- `scheduled_pickup`: driver waits for a planned pickup tied to a transfer.

## UI

- Coordinator can set standby mode when adding a driver.
- Driver dashboard shows mode, standby point, route/focus, frequency, and instructions.
- Driver can select a standby-compatible location during an active shift.
- Standby keeps the shift active; it is not a pause or break.
- Shift duration is calculated from `shift_started_at`, so it survives page reloads.
- Driver navigation keeps transfers separate at `/driver/transfers`.

## Current Limit

There is no separate shuttle schedule entity yet. The current model is intentionally light and compatible with the existing driver table.
