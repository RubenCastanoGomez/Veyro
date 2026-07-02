# Event Selection Flow

```mermaid
flowchart TD
  A["Login success"] --> B["Load active event memberships"]
  B --> C{"How many active events?"}
  C -->|"0"| D["Show no active events state"]
  C -->|"1"| E["Set active event cookie"]
  C -->|"2+"| F["Show event selector"]
  F --> G["User selects event"]
  G --> H["Validate membership again"]
  E --> I["Resolve event role"]
  H --> I
  I --> J["Redirect to role dashboard"]
```

## Zero Events

The user sees a clear empty state at `/select-event` and cannot enter operational dashboards.

## One Event

The event is selected automatically and the user is redirected by event role:

- `client` → `/client/dashboard`
- `driver` → `/driver/dashboard`
- `coordinator` → `/coordinator/dashboard`

## Multiple Events

The user sees event cards with:

- event name,
- organization,
- role in that event,
- date range,
- status,
- open action.

Cards are implemented as real buttons inside server-action forms, so they support mouse, keyboard focus and Enter/Space activation.

## Event Change

Authenticated users can change event from the compact toolbar selector when they have more than one active event.

The server validates the new event before persisting it and redirects to the dashboard matching the role in that event.
