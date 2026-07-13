import type {
  GeocodedLocation,
  GeocodingProvider,
  GeocodingSearchInput,
  ReverseGeocodingInput
} from "./types";
import { GeocodingError } from "./types";

type NominatimAddress = {
  city?: string;
  country?: string;
  country_code?: string;
  county?: string;
  municipality?: string;
  postcode?: string;
  state?: string;
  town?: string;
  village?: string;
};

type NominatimResult = {
  address?: NominatimAddress;
  display_name?: string;
  lat?: string;
  lon?: string;
  osm_id?: number;
  osm_type?: string;
  place_id?: number;
};

type NominatimProviderOptions = {
  baseUrl?: string;
  contactEmail?: string;
  referer?: string;
  userAgent?: string;
};

type NominatimPayload = NominatimResult[] | NominatimResult;

type CacheEntry = {
  expiresAt: number;
  payload: NominatimPayload;
};

const cacheTtlMs = 10 * 60 * 1000;
const maxCacheEntries = 200;
const publicNominatimIntervalMs = 1_100;

function normalizeResult(result: NominatimResult): GeocodedLocation | null {
  const latitude = Number(result.lat);
  const longitude = Number(result.lon);
  const formattedAddress = result.display_name?.trim();

  if (
    !formattedAddress ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  const providerPlaceId =
    result.osm_id !== undefined
      ? `${result.osm_type ?? "osm"}:${result.osm_id}`
      : result.place_id !== undefined
        ? String(result.place_id)
        : undefined;
  const city =
    result.address?.city ??
    result.address?.town ??
    result.address?.village ??
    result.address?.municipality ??
    result.address?.county;
  const countryCode = result.address?.country_code?.toUpperCase();

  return {
    city,
    country: result.address?.country,
    countryCode,
    formattedAddress,
    id: providerPlaceId ?? formattedAddress,
    label: formattedAddress,
    latitude,
    longitude,
    postalCode: result.address?.postcode,
    provider: "nominatim",
    providerPlaceId,
    region: result.address?.state
  };
}

export class NominatimGeocodingProvider implements GeocodingProvider {
  private readonly baseUrl: string;

  private readonly cache = new Map<string, CacheEntry>();

  private readonly contactEmail?: string;

  private readonly referer?: string;

  private readonly userAgent: string;

  private nextPublicRequestAt = 0;

  constructor(options: NominatimProviderOptions = {}) {
    this.baseUrl = (
      options.baseUrl ?? "https://nominatim.openstreetmap.org"
    ).replace(/\/$/, "");
    this.contactEmail = options.contactEmail;
    this.referer = options.referer;
    this.userAgent = options.userAgent ?? "Veyro/0.1";
  }

  private async fetch(url: URL): Promise<NominatimPayload> {
    const key = url.toString();
    const cached = this.cache.get(key);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }

    if (url.hostname === "nominatim.openstreetmap.org") {
      const waitMs = Math.max(0, this.nextPublicRequestAt - Date.now());

      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }

      this.nextPublicRequestAt = Date.now() + publicNominatimIntervalMs;
    }

    let response: Response;

    try {
      response = await fetch(url, {
        headers: {
          accept: "application/json",
          ...(this.referer ? { referer: this.referer } : {}),
          "user-agent": this.userAgent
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

    const payload = (await response.json()) as NominatimPayload;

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
    const url = new URL(`${this.baseUrl}/search`);

    url.searchParams.set("q", input.query);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");
    url.searchParams.set("dedupe", "1");
    url.searchParams.set("limit", String(Math.min(input.limit ?? 5, 6)));

    if (this.contactEmail) {
      url.searchParams.set("email", this.contactEmail);
    }

    if (input.language) {
      url.searchParams.set("accept-language", input.language);
    }

    if (input.proximity) {
      const latitudeDelta = 0.35;
      const longitudeDelta = 0.45;
      const west = input.proximity.longitude - longitudeDelta;
      const east = input.proximity.longitude + longitudeDelta;
      const north = input.proximity.latitude + latitudeDelta;
      const south = input.proximity.latitude - latitudeDelta;

      url.searchParams.set("viewbox", `${west},${north},${east},${south}`);
      url.searchParams.set("bounded", "0");
    }

    const payload = await this.fetch(url);
    const results = Array.isArray(payload) ? payload : [payload];
    const normalized = results
      .map(normalizeResult)
      .filter((item): item is GeocodedLocation => Boolean(item));

    return normalized;
  }

  async reverseGeocode(input: ReverseGeocodingInput) {
    const url = new URL(`${this.baseUrl}/reverse`);

    url.searchParams.set("lat", String(input.latitude));
    url.searchParams.set("lon", String(input.longitude));
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");

    if (this.contactEmail) {
      url.searchParams.set("email", this.contactEmail);
    }

    if (input.language) {
      url.searchParams.set("accept-language", input.language);
    }

    const payload = await this.fetch(url);
    const result = Array.isArray(payload) ? payload[0] : payload;

    return result ? normalizeResult(result) : null;
  }
}
