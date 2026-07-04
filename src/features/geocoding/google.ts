import type {
  GeocodedLocation,
  GeocodingProvider,
  GeocodingSearchInput,
  ReverseGeocodingInput
} from "./types";
import { GeocodingError } from "./types";

type GoogleAddressComponent = {
  long_name: string;
  short_name: string;
  types: string[];
};

type GoogleGeocodingResult = {
  address_components?: GoogleAddressComponent[];
  formatted_address?: string;
  geometry?: {
    location?: {
      lat?: number;
      lng?: number;
    };
  };
  place_id?: string;
};

type GoogleGeocodingResponse = {
  error_message?: string;
  results?: GoogleGeocodingResult[];
  status: string;
};

function component(
  components: GoogleAddressComponent[] | undefined,
  type: string,
  field: "long_name" | "short_name" = "long_name"
) {
  return components?.find((item) => item.types.includes(type))?.[field];
}

function normalizeResult(
  result: GoogleGeocodingResult
): GeocodedLocation | null {
  const latitude = result.geometry?.location?.lat;
  const longitude = result.geometry?.location?.lng;
  const formattedAddress = result.formatted_address?.trim();

  if (
    !formattedAddress ||
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  const city =
    component(result.address_components, "locality") ??
    component(result.address_components, "postal_town") ??
    component(result.address_components, "administrative_area_level_2");
  const region = component(
    result.address_components,
    "administrative_area_level_1"
  );
  const country = component(result.address_components, "country");
  const countryCode = component(
    result.address_components,
    "country",
    "short_name"
  );
  const postalCode = component(result.address_components, "postal_code");
  const providerPlaceId = result.place_id;

  return {
    city,
    country,
    countryCode,
    formattedAddress,
    id: providerPlaceId ?? formattedAddress,
    label: formattedAddress,
    latitude,
    longitude,
    postalCode,
    provider: "google",
    providerPlaceId,
    region
  };
}

function googleError(status: string): GeocodingError {
  if (status === "ZERO_RESULTS") {
    return new GeocodingError(
      "address_not_found",
      "No geocoding results were found.",
      404
    );
  }

  if (status === "OVER_QUERY_LIMIT" || status === "OVER_DAILY_LIMIT") {
    return new GeocodingError(
      "geocoding_rate_limited",
      "The geocoding provider rate limit was reached.",
      429
    );
  }

  if (status === "REQUEST_DENIED") {
    return new GeocodingError(
      "geocoding_misconfigured",
      "The geocoding provider rejected the request.",
      503
    );
  }

  return new GeocodingError(
    "geocoding_unavailable",
    "The geocoding provider could not complete the request.",
    503
  );
}

async function fetchGoogleGeocoding(url: URL) {
  let response: Response;

  try {
    response = await fetch(url, {
      headers: {
        accept: "application/json"
      }
    });
  } catch {
    throw new GeocodingError(
      "network_error",
      "The geocoding provider could not be reached.",
      503
    );
  }

  if (!response.ok) {
    throw new GeocodingError(
      "geocoding_unavailable",
      "The geocoding provider returned an error.",
      response.status
    );
  }

  const payload = (await response.json()) as GoogleGeocodingResponse;

  if (payload.status !== "OK") {
    throw googleError(payload.status);
  }

  return payload.results ?? [];
}

export class GoogleGeocodingProvider implements GeocodingProvider {
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async searchAddresses(input: GeocodingSearchInput) {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");

    url.searchParams.set("address", input.query);
    url.searchParams.set("key", this.apiKey);

    if (input.language) {
      url.searchParams.set("language", input.language);
    }

    if (input.proximity) {
      const latitudeDelta = 0.35;
      const longitudeDelta = 0.45;
      const south = input.proximity.latitude - latitudeDelta;
      const west = input.proximity.longitude - longitudeDelta;
      const north = input.proximity.latitude + latitudeDelta;
      const east = input.proximity.longitude + longitudeDelta;

      url.searchParams.set("bounds", `${south},${west}|${north},${east}`);
    }

    const results = await fetchGoogleGeocoding(url);

    return results
      .map(normalizeResult)
      .filter((item): item is GeocodedLocation => Boolean(item))
      .slice(0, input.limit ?? 6);
  }

  async reverseGeocode(input: ReverseGeocodingInput) {
    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");

    url.searchParams.set("latlng", `${input.latitude},${input.longitude}`);
    url.searchParams.set("key", this.apiKey);

    if (input.language) {
      url.searchParams.set("language", input.language);
    }

    const results = await fetchGoogleGeocoding(url);

    return results.map(normalizeResult).find(Boolean) ?? null;
  }
}
