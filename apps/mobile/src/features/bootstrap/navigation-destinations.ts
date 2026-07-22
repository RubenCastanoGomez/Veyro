export const navigationDestinations = [
  { key: "auth", route: "/(auth)/login" },
  { key: "eventSelection", route: "/select-event" },
  { key: "driver", route: "/(driver)/home" },
  { key: "client", route: "/(client)/home" },
  { key: "coordinator", route: "/(coordinator)/overview" },
  { key: "unauthorized", route: "/unauthorized" },
  { key: "offline", route: "/offline" },
  { key: "upgradeRequired", route: "/upgrade-required" }
] as const;

export type StructuralRoute = (typeof navigationDestinations)[number]["route"];
