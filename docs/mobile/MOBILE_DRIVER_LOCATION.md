# Mobile Driver Location

## Privacy model

Veyro stores one current location per Driver/event in `driver_locations`. It
does not create GPS history. Tracking exists only during an active shift and the
last row is retained after the shift for operational recency, while availability
is determined by the shift.

## Native architecture

`expo-task-manager` defines the background task in a top-level module before the
React tree is evaluated. `expo-location` supplies foreground and background
updates. Android uses coarse/fine/background location plus a location foreground
service; iOS declares when-in-use/always descriptions and the `location`
background mode.

Permissions are requested only after the Driver confirms Start shift:

1. explain why Veyro needs location;
2. start the shift on the server;
3. request foreground permission;
4. request background permission when the platform allows it;
5. start native tracking.

A denied permission produces a controlled state and Settings action instead of
a prompt loop. The Android foreground notification contains no passenger,
address or transfer data.

## Adaptive policy

The policy is centralised in `tracking-policy.ts`:

| Mode                        | Interval | Distance | Accuracy |
| --------------------------- | -------: | -------: | -------- |
| Active transfer, foreground |      8 s |     20 m | High     |
| Active transfer, background |     15 s |     30 m | High     |
| Available / standby         |     45 s |     75 m | Balanced |
| Off shift                   |  stopped |  stopped | none     |

Native callbacks are coalesced. Routing is not recalculated for every location
callback. When the current transfer changes state, the active native task is
reconfigured only if its tracking mode changes; existing permissions are read
without opening another prompt. If Realtime reports that the shift ended, or
the Driver tree unmounts after logout/session expiry/event change, the native
task is stopped locally.

## Installation and sequence

Each app installation owns a random `installation_id` stored in SecureStore.
Each tracking stream increments a monotonic `sequence`. The database claims one
installation for the active shift and rejects a second device, a lower/equal
sequence, an implausible timestamp or invalid coordinates. The sequence is
ordering/replay protection, not a cryptographic primitive.

## Secure RPC

`update_current_driver_location` accepts event, installation, sequence,
coordinates, accuracy, heading, speed, source and recorded time. It never accepts
Driver/user/organization/role as authority. PostgreSQL:

1. resolves `auth.uid()`;
2. resolves the Driver for the event;
3. validates active Driver membership and active shift;
4. validates installation ownership and sequence;
5. validates coordinate ranges and timestamp freshness;
6. atomically upserts `(event_id, driver_id)`.

The function is unavailable to anon and has a fixed `search_path`.

## Degraded connectivity

Offline tracking retains only the latest valid point in SecureStore. On
reconnect it sends that point if it is at most five minutes old; otherwise it is
discarded. Veyro does not replay a historical queue. Freshness is centralised:

- fresh: up to 60 seconds;
- stale: over 60 seconds and up to 5 minutes;
- offline: over 5 minutes or absent.

The web Live Map uses these same shared domain thresholds and displays the
resulting fresh/stale/offline signal. It subscribes to both `driver_locations`
and `driver_shifts`, so ending a shift removes the Driver after the debounced
server refresh without deleting the last point.

The app resumes task state after restart. It treats
`Location.hasStartedLocationUpdatesAsync` as the native running signal rather
than TaskManager registration: Android can retain a registered task after a
force-stop even though location updates and its foreground service have ended.
The API 36 regression force-stopped and reopened the development client,
restarted native updates, accepted a new GPS point and changed Home freshness to
`Live`. Long-lived physical background reliability still requires soak testing.

Android API 36 smoke verified permission reconciliation after returning to the
foreground, an accepted current-point upsert, replay/device/timestamp/coordinate
rejections, start/end shift coupling and retention of the last location. It did
not claim an hours-long screen-off run or physical GPS accuracy; those remain
device soak checks.

## Live Map integration

The existing web Live Map consumes the same current row and shift Realtime
updates. A Driver appears only with valid event membership, active shift and a
location. Ending a shift removes availability without deleting the last point.
RLS prevents Clients from reading global Driver locations and prevents Drivers
from reading other Drivers' rows.
