export type LiveMapType = "hybrid" | "satellite" | "standard" | "terrain";

export type TileLayer = {
  attribution: string;
  opacity?: number;
  urlTemplate: string;
};

export type MapProviderStatus =
  | {
      mapTypes: LiveMapType[];
      provider: "open-web-tiles";
      status: "ready";
    }
  | {
      message: string;
      provider: "none";
      status: "missing_provider";
    };

export const liveMapTypeOptions: { label: string; value: LiveMapType }[] = [
  { label: "Map", value: "standard" },
  { label: "Satellite", value: "satellite" },
  { label: "Hybrid", value: "hybrid" },
  { label: "Terrain", value: "terrain" }
];

export function getMapProviderStatus(
  provider = process.env.NEXT_PUBLIC_MAP_TILE_PROVIDER ?? "open"
): MapProviderStatus {
  if (provider === "disabled" || provider === "none") {
    return {
      message: "Map provider is not configured.",
      provider: "none",
      status: "missing_provider"
    };
  }

  return {
    mapTypes: ["standard", "satellite", "hybrid", "terrain"],
    provider: "open-web-tiles",
    status: "ready"
  };
}

export function getTileLayers(mapType: LiveMapType): TileLayer[] {
  if (mapType === "satellite") {
    return [
      {
        attribution: "Tiles Esri",
        urlTemplate:
          "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      }
    ];
  }

  if (mapType === "hybrid") {
    return [
      {
        attribution: "Tiles Esri",
        urlTemplate:
          "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
      },
      {
        attribution: "Labels CARTO",
        opacity: 0.9,
        urlTemplate:
          "https://a.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}.png"
      }
    ];
  }

  if (mapType === "terrain") {
    return [
      {
        attribution: "Tiles Esri",
        urlTemplate:
          "https://services.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}"
      }
    ];
  }

  return [
    {
      attribution: "Tiles OpenStreetMap",
      urlTemplate: "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    }
  ];
}

export function projectToWorldPixels({
  latitude,
  longitude,
  zoom
}: {
  latitude: number;
  longitude: number;
  zoom: number;
}) {
  const sinLatitude = Math.sin((latitude * Math.PI) / 180);
  const scale = 256 * 2 ** zoom;

  return {
    x: ((longitude + 180) / 360) * scale,
    y:
      (0.5 - Math.log((1 + sinLatitude) / (1 - sinLatitude)) / (4 * Math.PI)) *
      scale
  };
}

export function worldPixelsToTile(value: number) {
  return Math.floor(value / 256);
}

export function worldPixelsToLatLng({
  x,
  y,
  zoom
}: {
  x: number;
  y: number;
  zoom: number;
}) {
  const scale = 256 * 2 ** zoom;
  const longitude = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const latitude =
    (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));

  return { latitude, longitude };
}

export function buildTileUrl(
  template: string,
  tile: { x: number; y: number; z: number }
) {
  return template
    .replace("{x}", String(tile.x))
    .replace("{y}", String(tile.y))
    .replace("{z}", String(tile.z));
}

export function getBoundsCenter(
  points: { latitude: number; longitude: number }[]
) {
  if (points.length === 0) {
    return { latitude: 39.57, longitude: 2.65 };
  }

  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);

  return {
    latitude: (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
    longitude: (Math.min(...longitudes) + Math.max(...longitudes)) / 2
  };
}

export function estimateBoundsZoom(
  points: { latitude: number; longitude: number }[]
) {
  if (points.length <= 1) {
    return 13;
  }

  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const latRange = Math.max(...latitudes) - Math.min(...latitudes);
  const lngRange = Math.max(...longitudes) - Math.min(...longitudes);
  const range = Math.max(latRange, lngRange);

  if (range > 1.5) {
    return 8;
  }

  if (range > 0.7) {
    return 9;
  }

  if (range > 0.25) {
    return 10;
  }

  if (range > 0.12) {
    return 11;
  }

  if (range > 0.05) {
    return 12;
  }

  return 13;
}
