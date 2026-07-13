import { describe, expect, it } from "vitest";

import {
  parseGeocodingSearchParams,
  parseReverseGeocodingParams
} from "@/features/geocoding/request";

describe("geocoding request validation", () => {
  it("accepts safe search input and clamps the result limit", () => {
    const input = parseGeocodingSearchParams(
      new URLSearchParams({
        lat: "39.57",
        lng: "2.65",
        limit: "40",
        locale: "es",
        q: "Palma airport"
      })
    );

    expect(input).toEqual({
      language: "es",
      limit: 8,
      proximity: { latitude: 39.57, longitude: 2.65 },
      query: "Palma airport"
    });
  });

  it("rejects short and excessively long search queries", () => {
    expect(() =>
      parseGeocodingSearchParams(new URLSearchParams({ query: "ab" }))
    ).toThrowError("The address query is too short.");
    expect(() =>
      parseGeocodingSearchParams(
        new URLSearchParams({ query: "a".repeat(181) })
      )
    ).toThrowError("The address query is too long.");
  });

  it("ignores invalid proximity without rejecting a valid search", () => {
    const input = parseGeocodingSearchParams(
      new URLSearchParams({
        latitude: "999",
        longitude: "not-a-number",
        query: "Palma airport"
      })
    );

    expect(input.proximity).toBeUndefined();
  });

  it("accepts reverse aliases and rejects invalid coordinates", () => {
    expect(
      parseReverseGeocodingParams(
        new URLSearchParams({ lat: "39.57", lon: "2.65", locale: "en" })
      )
    ).toEqual({
      language: "en",
      latitude: 39.57,
      longitude: 2.65
    });

    expect(() =>
      parseReverseGeocodingParams(
        new URLSearchParams({ lat: "91", lng: "2.65" })
      )
    ).toThrowError("The coordinates are invalid.");
  });
});
