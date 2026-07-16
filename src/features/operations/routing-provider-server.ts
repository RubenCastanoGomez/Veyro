import "server-only";

import { getServerEnv } from "@/config/env";
import {
  createFallbackRoutingProvider,
  createHaversineRoutingProvider,
  createTomTomRoutingProvider,
  defaultAssignmentConfig,
  type AssignmentConfig,
  type RoutingProvider
} from "@/lib/assignment-engine";

export type ConfiguredRouting = {
  config: AssignmentConfig;
  configuredProvider: "haversine" | "tomtom";
  provider: RoutingProvider;
};

export function getConfiguredRouting(): ConfiguredRouting {
  const env = getServerEnv();
  const config: AssignmentConfig = {
    ...defaultAssignmentConfig,
    averageKph: env.ROUTING_AVERAGE_SPEED_KMH,
    urbanFactor: env.ROUTING_URBAN_FACTOR
  };
  const primary =
    env.ROUTING_PROVIDER === "tomtom"
      ? createTomTomRoutingProvider({
          apiKey: env.TOMTOM_ROUTING_API_KEY ?? "",
          baseUrl: env.TOMTOM_ROUTING_API_URL || undefined
        })
      : createHaversineRoutingProvider(config);
  const provider =
    env.ROUTING_FALLBACK_PROVIDER === "haversine" &&
    primary.name !== "haversine"
      ? createFallbackRoutingProvider({
          fallback: createHaversineRoutingProvider(config),
          primary
        })
      : primary;

  return {
    config,
    configuredProvider: env.ROUTING_PROVIDER,
    provider
  };
}
