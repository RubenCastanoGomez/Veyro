export type GeocodingProviderName = "google" | "nominatim" | "photon";

export type GeocodedLocation = {
  city?: string;
  country?: string;
  countryCode?: string;
  formattedAddress: string;
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  postalCode?: string;
  provider: string;
  providerPlaceId?: string;
  region?: string;
};

export type GeocodingSearchInput = {
  language?: string;
  limit?: number;
  proximity?: {
    latitude: number;
    longitude: number;
  };
  query: string;
};

export type ReverseGeocodingInput = {
  language?: string;
  latitude: number;
  longitude: number;
};

export type GeocodingErrorCode =
  | "address_not_found"
  | "geocoding_misconfigured"
  | "geocoding_rate_limited"
  | "geocoding_unavailable"
  | "invalid_coordinates"
  | "invalid_request"
  | "network_error";

export class GeocodingError extends Error {
  code: GeocodingErrorCode;
  status: number;

  constructor(code: GeocodingErrorCode, message: string, status = 400) {
    super(message);
    this.code = code;
    this.name = "GeocodingError";
    this.status = status;
  }
}

export interface GeocodingProvider {
  reverseGeocode(
    input: ReverseGeocodingInput
  ): Promise<GeocodedLocation | null>;
  searchAddresses(input: GeocodingSearchInput): Promise<GeocodedLocation[]>;
}
