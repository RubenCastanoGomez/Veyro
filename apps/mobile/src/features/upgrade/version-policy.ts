export type VersionStatus =
  "recommended" | "resolving" | "supported" | "upgrade_required";

export function compareVersions(current: string, target: string) {
  const left = current
    .split(".")
    .map((value) => Number.parseInt(value, 10) || 0);
  const right = target
    .split(".")
    .map((value) => Number.parseInt(value, 10) || 0);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
}

export function resolveVersionStatus(
  current: string,
  minimum: string | null,
  latest: string | null
): VersionStatus {
  if (minimum && compareVersions(current, minimum) < 0)
    return "upgrade_required";
  if (latest && compareVersions(current, latest) < 0) return "recommended";
  return "supported";
}
