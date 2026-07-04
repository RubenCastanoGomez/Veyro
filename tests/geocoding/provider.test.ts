import { readFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { GoogleGeocodingProvider } from "@/features/geocoding/google";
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

  it("keeps geocoding endpoints server protected", () => {
    const server = readProjectFile("src/features/geocoding/server.ts");
    const searchRoute = readProjectFile("app/api/geocoding/search/route.ts");
    const reverseRoute = readProjectFile("app/api/geocoding/reverse/route.ts");
    const form = readProjectFile(
      "src/features/operations/components/location-form.tsx"
    );
    const autocomplete = readProjectFile(
      "src/features/operations/components/address-autocomplete.tsx"
    );

    expect(server).toContain("getEventAccessForUser(user.id, eventId)");
    expect(server).toContain('access?.role !== "coordinator"');
    expect(server).toContain("checkRateLimit");
    expect(searchRoute).toContain("requireCoordinatorGeocodingAccess()");
    expect(reverseRoute).toContain("requireCoordinatorGeocodingAccess()");
    expect(searchRoute).toContain("query.length < 3");
    expect(searchRoute).toContain("query.length > 180");
    expect(form).not.toContain('type="number"');
    expect(form).not.toContain('label={t("driver.latitude")}');
    expect(form).not.toContain('label={t("driver.longitude")}');
    expect(autocomplete).toContain("AbortController");
    expect(autocomplete).toContain('role="combobox"');
    expect(autocomplete).toContain("aria-activedescendant");
  });
});
