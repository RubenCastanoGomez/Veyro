# TRANSFER CAPACITY

## Fields

The migration `20260630110000_transfer_capacity_flight_standby.sql` adds:

- `transfers.luggage_count`
- `transfers.fits_standard_vehicle`
- `transfers.requires_capacity_review`

`fits_standard_vehicle` supports:

- `yes`
- `no`
- `unsure`

## Review Rule

`requires_capacity_review` is true when:

- the client answers `no`
- the client answers `unsure`
- luggage count is greater than `max(4, passenger_count * 2)`

The pure helper lives in:

`src/features/operations/capacity.ts`

## Assignment Engine Rule

The engine remains conservative:

- normal requests require vehicle capacity >= passenger count
- capacity review requests require a larger effective capacity of `max(passenger_count, passenger_count + luggage_count, 6)`
- insufficient capacity on a review request rejects the candidate with `capacity_review_required`

This avoids automatically assigning a standard vehicle when fit is doubtful.

## Visibility

Capacity and luggage are visible in:

- client transfer request and views
- coordinator transfer table and detail
- driver dashboard and transfer list
- operations overview
- assignment tests
