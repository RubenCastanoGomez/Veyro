# GEOCODING

Veyro geocodes event locations through a server-side provider abstraction.
Coordinators search for a normal address, select a normalized result, confirm
the marker on the map, and save the operational point. Latitude and longitude
remain stored because maps, ETAs, assignments and future navigation need them,
but coordinators no longer enter them manually.

## Provider

Current provider: Google Geocoding API.

The main map surfaces still use Veyro's existing open web tile renderer. Google
is used only for address search and reverse geocoding, through server routes.
This avoids introducing a second map SDK into the UI and keeps the geocoding
provider replaceable.

## Environment

Local and production server environments can enable geocoding with:

```bash
GEOCODING_PROVIDER=google
GEOCODING_API_KEY=...
```

Use `GEOCODING_PROVIDER=disabled` or leave the key empty to keep the app usable
without geocoding. In that mode the form shows a safe error and does not expose
provider details.

Do not prefix the geocoding API key with `NEXT_PUBLIC_`. It is used only by
server route handlers.

## Architecture

```text
Location form
→ /api/geocoding/search or /api/geocoding/reverse
→ GeocodingProvider
→ GoogleGeocodingProvider
→ normalized GeocodedLocation
```

The UI consumes only the normalized result:

- formatted address
- latitude and longitude
- city, region, postal code and country when available
- provider name
- provider place id

## Security

The internal API routes:

- require an authenticated session
- require an active event context
- require coordinator role for the active event
- apply rate limiting per user and event
- validate query length and coordinate range
- return sanitized error codes

The routes are not open proxies and do not return raw provider payloads.

## Reverse Geocoding

When a coordinator drags the marker, Veyro updates the operational coordinates
and marks the point as manually adjusted. Reverse geocoding is used only as an
assistive hint. It does not silently replace the selected address, location
name, type or instructions.

## Limits And Cost

Google Geocoding API is suitable for a pilot but has billing and quota limits.
Restrict the API key in Google Cloud and monitor usage. For production scale,
the provider abstraction can be changed to another service without changing the
location form contract.
