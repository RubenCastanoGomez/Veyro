import type { AppRole } from "@/types/domain";

export const dashboardPathByRole = {
  client: "/client/dashboard",
  driver: "/driver/dashboard",
  coordinator: "/coordinator/dashboard"
} as const satisfies Record<AppRole, string>;

export function getDashboardPath(role: AppRole): string {
  return dashboardPathByRole[role];
}

export function isAppRole(value: unknown): value is AppRole {
  return value === "client" || value === "driver" || value === "coordinator";
}
