import { GeocodingError } from "./types";

function readFiniteNumber(value: string | null) {
  if (value === null || value.trim() === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function readLocale(searchParams: URLSearchParams) {
  const locale = searchParams.get("locale")?.trim();

  return locale && locale.length <= 12 ? locale : undefined;
}

export function parseGeocodingSearchParams(searchParams: URLSearchParams) {
  const query = (
    searchParams.get("query") ??
    searchParams.get("q") ??
    ""
  ).trim();
  const rawLimit = Number(searchParams.get("limit") ?? 6);
  const limit = Math.max(
    1,
    Math.min(8, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 6)
  );

  if (query.length < 3) {
    throw new GeocodingError(
      "invalid_request",
      "The address query is too short.",
      400
    );
  }

  if (query.length > 180) {
    throw new GeocodingError(
      "invalid_request",
      "The address query is too long.",
      400
    );
  }

  const latitude = readFiniteNumber(
    searchParams.get("latitude") ?? searchParams.get("lat")
  );
  const longitude = readFiniteNumber(
    searchParams.get("longitude") ?? searchParams.get("lng")
  );
  const proximity =
    latitude !== null &&
    longitude !== null &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
      ? { latitude, longitude }
      : undefined;

  return {
    language: readLocale(searchParams),
    limit,
    proximity,
    query
  };
}

export function parseReverseGeocodingParams(searchParams: URLSearchParams) {
  const latitude = readFiniteNumber(
    searchParams.get("latitude") ?? searchParams.get("lat")
  );
  const longitude = readFiniteNumber(
    searchParams.get("longitude") ??
      searchParams.get("lng") ??
      searchParams.get("lon")
  );

  if (
    latitude === null ||
    longitude === null ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new GeocodingError(
      "invalid_coordinates",
      "The coordinates are invalid.",
      400
    );
  }

  return {
    language: readLocale(searchParams),
    latitude,
    longitude
  };
}
