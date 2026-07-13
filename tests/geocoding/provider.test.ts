import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { GoogleGeocodingProvider } from "@/features/geocoding/google";
import { NominatimGeocodingProvider } from "@/features/geocoding/nominatim";
import { PhotonGeocodingProvider } from "@/features/geocoding/photon";
import { GeocodingError } from "@/features/geocoding/types";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("geocoding provider", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizes Google geocoding results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        json: async () => ({
          results: [
            {
              address_components: [
                {
                  long_name: "Palma",
                  short_name: "Palma",
                  types: ["locality"]
                },
                {
                  long_name: "Illes Balears",
                  short_name: "IB",
                  types: ["administrative_area_level_1"]
                },
                {
                  long_name: "Spain",
                  short_name: "ES",
                  types: ["country"]
                },
                {
                  long_name: "07014",
                  short_name: "07014",
                  types: ["postal_code"]
                }
              ],
              formatted_address: "Passeig Marítim, Palma, Spain",
              geometry: {
                location: {
                  lat: 39.57,
                  lng: 2.64
                }
              },
              place_id: "google-place"
            }
          ],
          status: "OK"
        }),
        ok: true,
        status: 200
      }))
    );

    const provider = new GoogleGeocodingProvider("secret");
    const results = await provider.searchAddresses({
      language: "es",
      limit: 5,
      query: "Passeig Maritim Palma"
    });

    expect(results[0]).toMatchObject({
      city: "Palma",
      country: "Spain",
      countryCode: "ES",
      formattedAddress: "Passeig Marítim, Palma, Spain",
      latitude: 39.57,
      longitude: 2.64,
      postalCode: "07014",
      provider: "google",
      providerPlaceId: "google-place",
      region: "Illes Balears"
    });
  });

  it("maps empty provider results to a safe error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        json: async () => ({
          results: [],
          status: "ZERO_RESULTS"
        }),
        ok: true,
        status: 200
      }))
    );

    const provider = new GoogleGeocodingProvider("secret");

    await expect(
      provider.searchAddresses({ query: "not a real place" })
    ).rejects.toMatchObject({
      code: "address_not_found",
      status: 404
    } satisfies Partial<GeocodingError>);
  });

  it("normalizes Nominatim search results without an API key", async () => {
    const fetchMock = vi.fn(async (_input: string | URL) => ({
      json: async () => [
        {
          address: {
            city: "Palma",
            country: "Spain",
            country_code: "es",
            postcode: "07014",
            state: "Balearic Islands"
          },
          display_name: "Passeig Marítim, Palma, Spain",
          lat: "39.570000",
          lon: "2.640000",
          osm_id: 123456,
          osm_type: "way",
          place_id: 987654
        }
      ],
      ok: true,
      status: 200,
      url: String(_input)
    }));

    vi.stubGlobal("fetch", fetchMock);

    const provider = new NominatimGeocodingProvider();
    const results = await provider.searchAddresses({
      language: "es",
      limit: 5,
      query: "Passeig Maritim Palma"
    });

    expect(results[0]).toMatchObject({
      city: "Palma",
      country: "Spain",
      countryCode: "ES",
      formattedAddress: "Passeig Marítim, Palma, Spain",
      latitude: 39.57,
      longitude: 2.64,
      postalCode: "07014",
      provider: "nominatim",
      providerPlaceId: "way:123456",
      region: "Balearic Islands"
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "nominatim.openstreetmap.org/search"
    );
  });

  it("normalizes and caches Photon autocomplete results", async () => {
    const fetchMock = vi.fn(async (_input: string | URL) => ({
      json: async () => ({
        features: [
          {
            geometry: {
              coordinates: [2.64, 39.57],
              type: "Point"
            },
            properties: {
              city: "Palma",
              country: "Spain",
              countrycode: "ES",
              housenumber: "29",
              name: "Hotel Mar",
              osm_id: 456789,
              osm_type: "W",
              postcode: "07014",
              state: "Illes Balears",
              street: "Avinguda de Gabriel Roca"
            },
            type: "Feature"
          }
        ],
        type: "FeatureCollection"
      }),
      ok: true,
      status: 200,
      url: String(_input)
    }));

    vi.stubGlobal("fetch", fetchMock);

    const provider = new PhotonGeocodingProvider();
    const input = {
      language: "es",
      limit: 5,
      proximity: { latitude: 39.57, longitude: 2.65 },
      query: "Hotel Mar Palma"
    };
    const first = await provider.searchAddresses(input);
    const second = await provider.searchAddresses(input);

    expect(first[0]).toMatchObject({
      city: "Palma",
      country: "Spain",
      countryCode: "ES",
      formattedAddress:
        "Hotel Mar, Avinguda de Gabriel Roca 29, 07014, Palma, Illes Balears, Spain",
      latitude: 39.57,
      longitude: 2.64,
      postalCode: "07014",
      provider: "photon",
      providerPlaceId: "W:456789",
      region: "Illes Balears"
    });
    expect(second).toEqual(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "photon.komoot.io/api/"
    );
    expect(String(fetchMock.mock.calls[0]?.[0])).not.toContain("lang=es");
  });

  it("normalizes Photon reverse geocoding and handles empty results", async () => {
    const fetchMock = vi
      .fn(async (_input: string | URL) => ({
        json: async () => ({
          features: [
            {
              geometry: { coordinates: [2.65, 39.58], type: "Point" },
              properties: {
                city: "Palma",
                country: "Spain",
                name: "Operational entrance",
                osm_id: 991,
                osm_type: "N"
              },
              type: "Feature"
            }
          ],
          type: "FeatureCollection"
        }),
        ok: true,
        status: 200,
        url: String(_input)
      }))
      .mockImplementationOnce(async (_input: string | URL) => ({
        json: async () => ({ features: [], type: "FeatureCollection" }),
        ok: true,
        status: 200,
        url: String(_input)
      }));

    vi.stubGlobal("fetch", fetchMock);

    const emptyProvider = new PhotonGeocodingProvider();
    expect(
      await emptyProvider.searchAddresses({ query: "no result expected" })
    ).toEqual([]);

    const reverseProvider = new PhotonGeocodingProvider();
    await expect(
      reverseProvider.reverseGeocode({ latitude: 39.58, longitude: 2.65 })
    ).resolves.toMatchObject({
      formattedAddress: "Operational entrance, Palma, Spain",
      provider: "photon",
      providerPlaceId: "N:991"
    });
  });

  it("keeps geocoding endpoints server protected", () => {
    const server = readProjectFile("src/features/geocoding/server.ts");
    const env = readProjectFile("src/config/env.ts");
    const request = readProjectFile("src/features/geocoding/request.ts");
    const searchRoute = readProjectFile("app/api/geocoding/search/route.ts");
    const reverseRoute = readProjectFile("app/api/geocoding/reverse/route.ts");
    const form = readProjectFile(
      "src/features/operations/components/location-form.tsx"
    );
    const autocomplete = readProjectFile(
      "src/features/operations/components/address-autocomplete.tsx"
    );
    const map = readProjectFile(
      "src/features/operations/components/location-map-panel.tsx"
    );

    expect(server).toContain("getEventAccessForUser(user.id, eventId)");
    expect(server).toContain("NominatimGeocodingProvider");
    expect(server).toContain("PhotonGeocodingProvider");
    expect(env).toContain('"nominatim"');
    expect(env).toContain('"photon"');
    expect(server).toContain('access?.role !== "coordinator"');
    expect(server).toContain("checkRateLimit");
    expect(searchRoute).toContain("requireCoordinatorGeocodingAccess()");
    expect(reverseRoute).toContain("requireCoordinatorGeocodingAccess()");
    expect(request).toContain("query.length < 3");
    expect(request).toContain("query.length > 180");
    expect(form).not.toContain('type="number"');
    expect(form).not.toContain('label={t("driver.latitude")}');
    expect(form).not.toContain('label={t("driver.longitude")}');
    expect(autocomplete).toContain("AbortController");
    expect(autocomplete).toContain("requestIdRef");
    expect(autocomplete).toContain("}, 320)");
    expect(autocomplete).toContain('role="combobox"');
    expect(autocomplete).toContain("aria-activedescendant");
    expect(map).toContain("draggable: true");
    expect(map).toContain("marker.onDrag(point)");
  });
});
