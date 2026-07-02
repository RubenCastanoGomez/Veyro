# OPERATIONS OVERVIEW

## Route

The first functional operations board is available at:

`/coordinator/operations`

## Component

Main component:

`src/features/operations/components/operations-overview.tsx`

It is intentionally decoupled from the page so the final visual layout can be adapted later.

## Current Data

The board includes:

- driver
- vehicle
- transfer status
- pickup time
- passenger reference
- origin
- destination
- passengers
- luggage
- flight number
- ETA
- incident or capacity review indicator
- links to transfer detail, driver detail, and live map

## Interactions

- Search by passenger, driver, vehicle, flight, status, or location.
- Filter by active, pending, or attention.
- Sort by pickup, ETA, driver, or passenger.
- Summary metrics filter the active board when clicked.

Operations is intentionally limited to live supervision. Completed, cancelled and all-transfer historical views remain in `/coordinator/transfers`.

## Design Status

This is a first functional implementation.

The final visual design will be adapted to the reference image supplied by the user. The current component is structured so the table/list layout can be replaced without changing data access or role guards.
