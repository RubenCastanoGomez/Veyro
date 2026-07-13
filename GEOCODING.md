# GEOCODING

Veyro geocodes event locations through a server-side provider abstraction.
Coordinators search for a normal address, select a normalized result, confirm
the marker on the map, and save the operational point. Latitude and longitude
remain stored because maps, ETAs, assignments and future navigation need them,
but coordinators no longer enter them manually.

## Provider

Current providers:

- `photon`: free OpenStreetMap-based provider for local development and low-volume autocomplete testing.
- `nominatim`: supported for private or self-hosted Nominatim instances.
- `google`: Google Geocoding API for paid pilot/production use.

The main map surfaces still use Veyro's existing open web tile renderer.
Geocoding is used only for address search and reverse geocoding, through server
routes. This avoids introducing a second map SDK into the UI and keeps the
geocoding provider replaceable.

## Environment

Local development can use the free provider without an API key:

```bash
GEOCODING_PROVIDER=photon
GEOCODING_API_KEY=
```

A private Nominatim instance can be configured with:

```bash
GEOCODING_PROVIDER=nominatim
GEOCODING_NOMINATIM_URL=https://nominatim.example.com
GEOCODING_USER_AGENT=Veyro/1.0
GEOCODING_CONTACT_EMAIL=operations@example.com
```

`GEOCODING_CONTACT_EMAIL` is optional and must be an operational address, never
a personal address committed to the repository.

Paid pilot/production environments can use Google:

```bash
GEOCODING_PROVIDER=google
GEOCODING_API_KEY=...
```

Use `GEOCODING_PROVIDER=disabled` to keep the app usable without geocoding. In
that mode the form shows a safe error and does not expose provider details.
`GEOCODING_API_KEY` may remain empty only for providers that do not need one,
such as Photon.

Do not prefix the Google geocoding API key with `NEXT_PUBLIC_`. It is used only
by server route handlers.

## Architecture

```text
Location form
→ /api/geocoding/search or /api/geocoding/reverse
→ GeocodingProvider
→ PhotonGeocodingProvider, NominatimGeocodingProvider or GoogleGeocodingProvider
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
- cache repeated provider requests in the active server process
- return sanitized error codes

The routes are not open proxies and do not return raw provider payloads.

## Reverse Geocoding

When a coordinator drags the marker, Veyro updates the operational coordinates
and marks the point as manually adjusted. Reverse geocoding is used only as an
assistive hint. It does not silently replace the selected address, location
name, type or instructions.

## Limits And Cost

Photon's public endpoint is useful for development and reasonable low-volume
testing, but it has no availability guarantee. Repeated requests are cached and
the UI waits 320 ms after typing before searching. The public instance does not
accept every UI locale; unsupported locale parameters are omitted so Photon
returns the local OpenStreetMap name instead of failing the request.

The public OpenStreetMap Foundation Nominatim endpoint must not be used for this
autocomplete. Its policy explicitly forbids autocomplete, limits the whole
application to one request per second, requires an identifying User-Agent or
Referer, and expects caching. Veyro's Nominatim adapter is therefore intended
for a private/self-hosted endpoint. See
https://operations.osmfoundation.org/policies/nominatim/.

Google Geocoding API is suitable for a paid pilot but has billing and quota
limits. Restrict the API key in Google Cloud and monitor usage. For production
scale, the provider abstraction can be changed to another service without
changing the location form contract.
