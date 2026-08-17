import { coordinateBounds, toLngLat } from "./service-map.geometry";

describe("service map geometry", () => {
  it("converts API coordinates to MapLibre longitude-latitude order", () => {
    expect(toLngLat({ latitude: 39.5696, longitude: 2.6502 })).toEqual([
      2.6502, 39.5696
    ]);
  });

  it("fits all route and marker coordinates", () => {
    expect(
      coordinateBounds([
        { latitude: 39.5696, longitude: 2.6502 },
        { latitude: 39.5517, longitude: 2.7388 },
        { latitude: 39.6953, longitude: 2.6994 }
      ])
    ).toEqual([2.6502, 39.5517, 2.7388, 39.6953]);
  });

  it("returns no bounds when no coordinates are available", () => {
    expect(coordinateBounds([])).toBeNull();
  });
});
