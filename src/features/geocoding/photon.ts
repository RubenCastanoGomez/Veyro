import type {
  GeocodedLocation,
  GeocodingProvider,
  GeocodingSearchInput,
  ReverseGeocodingInput
} from "./types";
import { GeocodingError } from "./types";

type PhotonFeature = {
  geometry?: {
    coordinates?: [number, number];
    type?: string;
  };
  properties?: {
    city?: string;
    country?: string;
    countrycode?: string;
    county?: string;
    district?: string;
    housenumber?: string;
    name?: string;
    osm_id?: number;
    osm_type?: string;
    postcode?: string;
    state?: string;
    street?: string;
  };
  type?: string;
};

type PhotonResponse = {
  features?: PhotonFeature[];
  type?: string;
};

type CacheEntry = {
  expiresAt: number;
  payload: PhotonResponse;
};

const cacheTtlMs = 10 * 60 * 1000;
const maxCacheEntries = 200;
const supportedPhotonLocales = new Set(["de", "en", "fr", "it"]);

function photonLocale(locale: string | undefined) {
  const language = locale?.toLowerCase().split("-")[0];

  return language && supportedPhotonLocales.has(language) ? language : null;
}

function uniqueParts(parts: Array<string | undefined>) {
  const seen = new Set<string>();

  return parts.filter((part): part is string => {
    const value = part?.trim();

    if (!value) {
      return false;
    }

    const normalized = value.toLocaleLowerCase();

    if (seen.has(normalized)) {
      return false;
    }

    seen.add(normalized);
    return true;
  });
}

function normalizeFeature(feature: PhotonFeature): GeocodedLocation | null {
  const [longitude, latitude] = feature.geometry?.coordinates ?? [];
  const properties = feature.properties;

  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !properties
  ) {
    return null;
  }

  const streetLine = properties.street
    ? [properties.street, properties.housenumber].filter(Boolean).join(" ")
    : undefined;
  const city = properties.city ?? properties.district ?? properties.county;
  const formattedAddress = uniqueParts([
    properties.name,
    streetLine,
    properties.postcode,
    city,
    properties.state,
    properties.country
  ]).join(", ");

  if (!formattedAddress) {
    return null;
  }

  const providerPlaceId =
    properties.osm_id !== undefined
      ? `${properties.osm_type ?? "osm"}:${properties.osm_id}`
      : undefined;

  return {
    city,
    country: properties.country,
    countryCode: properties.countrycode?.toUpperCase(),
    formattedAddress,
    id: providerPlaceId ?? `${latitude}:${longitude}`,
    label: formattedAddress,
    latitude,
    longitude,
    postalCode: properties.postcode,
    provider: "photon",
    providerPlaceId,
    region: properties.state
  };
}

export class PhotonGeocodingProvider implements GeocodingProvider {
  private readonly cache = new Map<string, CacheEntry>();

  private async fetch(url: URL): Promise<PhotonResponse> {
    const key = url.toString();
    const cached = this.cache.get(key);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }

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

    if (response.status === 429) {
      throw new GeocodingError(
        "geocoding_rate_limited",
        "The geocoding provider rate limit was reached.",
        429
      );
    }

    if (!response.ok) {
      throw new GeocodingError(
        "geocoding_unavailable",
        "The geocoding provider returned an error.",
        response.status
      );
    }

    const payload = (await response.json()) as PhotonResponse;

    if (this.cache.size >= maxCacheEntries) {
      const oldestKey = this.cache.keys().next().value as string | undefined;

      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }

    this.cache.set(key, {
      expiresAt: Date.now() + cacheTtlMs,
      payload
    });

    return payload;
  }

  async searchAddresses(input: GeocodingSearchInput) {
    const url = new URL("https://photon.komoot.io/api/");

    url.searchParams.set("q", input.query);
    url.searchParams.set("limit", String(Math.min(input.limit ?? 5, 6)));

    const language = photonLocale(input.language);

    if (language) {
      url.searchParams.set("lang", language);
    }

    if (input.proximity) {
      url.searchParams.set("lat", String(input.proximity.latitude));
      url.searchParams.set("lon", String(input.proximity.longitude));
    }

    const payload = await this.fetch(url);

    return (payload.features ?? [])
      .map(normalizeFeature)
      .filter((item): item is GeocodedLocation => Boolean(item));
  }

  async reverseGeocode(input: ReverseGeocodingInput) {
    const url = new URL("https://photon.komoot.io/reverse");

    url.searchParams.set("lat", String(input.latitude));
    url.searchParams.set("lon", String(input.longitude));
    url.searchParams.set("limit", "1");

    const language = photonLocale(input.language);

    if (language) {
      url.searchParams.set("lang", language);
    }

    const payload = await this.fetch(url);

    return (payload.features ?? []).map(normalizeFeature).find(Boolean) ?? null;
  }
}
