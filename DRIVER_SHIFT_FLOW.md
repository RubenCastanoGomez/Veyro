# Driver Shift Flow

The driver shift flow uses the existing `drivers` fields:

- `shift_started_at`
- `shift_ends_at`
- `status`
- `standby_location_id`
- `standby_mode`

No new database migration was required for this phase.

## Off Shift

When a driver is off shift, the driver dashboard shows only:

- Start shift

Standby and end shift actions are hidden until the shift is active.

## Active Shift

Starting a shift sets:

- `shift_started_at` to the current server time
- `shift_ends_at` to `null`
- `status` to `available`

The dashboard shows a live shift duration calculated from `shift_started_at`, so it survives reloads and other devices.

## Standby

Standby means the driver is still working and available. It does not pause the shift.

Manual standby selection uses `general_availability` and only allows active locations of these types:

- `hotel`
- `airport`
- `venue`
- `standby`

Selecting standby updates:

- `standby_location_id`
- `standby_mode`
- `status = standby`

## End Shift

Ending a shift sets:

- `shift_ends_at` to the current server time
- `status = off_shift`
- `standby_location_id = null`
- `standby_mode = general_availability`

The action is blocked when the driver has an active transfer.

## Security

Driver shift actions validate server-side that the authenticated user owns the driver row being modified.
