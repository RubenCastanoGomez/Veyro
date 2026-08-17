import type { MobileCoordinateDto } from "@veyro/api-contracts";

export type LngLat = [longitude: number, latitude: number];
export type LngLatBounds = [
  west: number,
  south: number,
  east: number,
  north: number
];

export function toLngLat(point: MobileCoordinateDto): LngLat {
  return [point.longitude, point.latitude];
}

export function coordinateBounds(
  points: MobileCoordinateDto[]
): LngLatBounds | null {
  if (points.length === 0) return null;

  return points.reduce<LngLatBounds>(
    (bounds, point) => [
      Math.min(bounds[0], point.longitude),
      Math.min(bounds[1], point.latitude),
      Math.max(bounds[2], point.longitude),
      Math.max(bounds[3], point.latitude)
    ],
    [
      points[0].longitude,
      points[0].latitude,
      points[0].longitude,
      points[0].latitude
    ]
  );
}
