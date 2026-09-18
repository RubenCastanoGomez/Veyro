import { describe, expect, it } from "vitest";

import {
  buildTomTomMapTileRequest,
  parseMapTileRequest
} from "@/features/operations/map-tile-server";

describe("server map tiles", () => {
  it("accepts bounded tile coordinates and rejects malformed requests", () => {
    expect(
      parseMapTileRequest({ layer: "standard", x: "4156", y: "3114", z: "13" })
    ).toEqual({ layer: "standard", x: 4156, y: 3114, z: 13 });
    expect(
      parseMapTileRequest({ layer: "standard", x: "8192", y: "3114", z: "13" })
    ).toBeNull();
    expect(
      parseMapTileRequest({ layer: "terrain", x: "1", y: "1", z: "2" })
    ).toBeNull();
  });

  it("keeps the TomTom key server-side and selects the expected service", () => {
    const apiKey = "test-key";
    const standard = buildTomTomMapTileRequest(
      { layer: "standard", x: 1, y: 2, z: 3 },
      apiKey
    );
    const satellite = buildTomTomMapTileRequest(
      { layer: "satellite", x: 1, y: 2, z: 3 },
      apiKey
    );
    const hybrid = buildTomTomMapTileRequest(
      { layer: "hybrid", x: 1, y: 2, z: 3 },
      apiKey
    );

    expect(standard.url).toContain("/maps/orbis/display/raster/tile/3/1/2");
    expect(standard.url).not.toContain(apiKey);
    expect(standard.headers["TomTom-Api-Key"]).toBe(apiKey);
    expect(satellite.url).toContain("/maps/orbis/display/satellite/tile/3/1/2");
    expect(hybrid.url).toContain("/map/1/tile/hybrid/main/3/1/2.png");
    expect(hybrid.url).toContain("key=test-key");
  });
});
