import type { GeoPoint } from "./types";

const earthRadiusKm = 6371;

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

export function haversineDistanceKm(from: GeoPoint, to: GeoPoint): number {
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);

  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadiusKm * c;
}

export function estimateTravelMinutes(
  from: GeoPoint,
  to: GeoPoint,
  averageKph: number
): number {
  const distanceKm = haversineDistanceKm(from, to);
  const minutes = (distanceKm / averageKph) * 60;

  return Math.max(1, Math.ceil(minutes));
}
