import { z } from "zod";

export const mapTileLayerSchema = z.enum(["hybrid", "satellite", "standard"]);

const coordinateSchema = z.coerce.number().int().nonnegative();

export type MapTileRequest = {
  layer: z.infer<typeof mapTileLayerSchema>;
  x: number;
  y: number;
  z: number;
};

export function parseMapTileRequest(input: {
  layer: string;
  x: string;
  y: string;
  z: string;
}): MapTileRequest | null {
  const parsed = z
    .object({
      layer: mapTileLayerSchema,
      x: coordinateSchema,
      y: coordinateSchema,
      z: coordinateSchema.max(22)
    })
    .safeParse(input);

  if (!parsed.success) {
    return null;
  }

  const maxCoordinate = 2 ** parsed.data.z;

  if (parsed.data.x >= maxCoordinate || parsed.data.y >= maxCoordinate) {
    return null;
  }

  return parsed.data;
}

export function buildTomTomMapTileRequest(
  tile: MapTileRequest,
  apiKey: string
): { headers: Record<string, string>; url: string } {
  if (tile.layer === "standard") {
    return {
      headers: {
        Accept: "image/png",
        "TomTom-Api-Key": apiKey,
        "TomTom-Api-Version": "2"
      },
      url: `https://api.tomtom.com/maps/orbis/display/raster/tile/${tile.z}/${tile.x}/${tile.y}?apiVersion=2&style=street-light&tileSize=256`
    };
  }

  if (tile.layer === "satellite") {
    return {
      headers: {
        Accept: "image/jpeg",
        "TomTom-Api-Key": apiKey,
        "TomTom-Api-Version": "2"
      },
      url: `https://api.tomtom.com/maps/orbis/display/satellite/tile/${tile.z}/${tile.x}/${tile.y}?apiVersion=2&style=main`
    };
  }

  return {
    headers: { Accept: "image/png" },
    url: `https://api.tomtom.com/map/1/tile/hybrid/main/${tile.z}/${tile.x}/${tile.y}.png?key=${encodeURIComponent(apiKey)}`
  };
}
