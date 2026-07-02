# FLIGHT TRANSFER MODEL

## Fields

The migration `20260630110000_transfer_capacity_flight_standby.sql` adds:

- `transfers.is_flight_related`
- `transfers.flight_number`
- `transfers.airline`
- `transfers.flight_scheduled_arrival`
- `transfers.flight_terminal`
- `transfers.flight_origin`

## Validation

If `is_flight_related` is true, `flight_number` is required.

Flight number validation is intentionally flexible. Real airline formats vary and should not be over-constrained in the MVP.

## Assignment Engine

Flight-related transfers receive an additional 10 minute safety margin in the MVP heuristic.

No live flight tracking, delay prediction, or flight API integration is implemented.

## Visibility

Flight information is shown to:

- the requesting client for their own transfer
- the assigned driver
- authorized coordinators

It is not exposed to unrelated clients.

## Future Fields

Potential future integration fields:

- `flight_status`
- `estimated_arrival_time`
- `actual_arrival_time`
- `flight_last_checked_at`
- `flight_provider`
