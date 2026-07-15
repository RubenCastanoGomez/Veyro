import "server-only";

import {
  createHaversineRoutingProvider,
  createFallbackRoutingProvider,
  createTomTomRoutingProvider,
  defaultAssignmentConfig,
  getRequiredVehicleCapacity,
  getCoordinateFailureReason,
  isAutomaticTransferEligible,
  selectBestAssignment,
  RoutingProviderError,
  travelMinutes,
  type AssignmentCandidate,
  type AssignmentDriver,
  type AssignmentLocation,
  type AssignmentTransfer,
  type AssignmentVehicle,
  type PlannedTransfer,
  type RejectedCandidate
} from "@/lib/assignment-engine";
import { getServerEnv } from "@/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

const plannedStatuses = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
] as const;

export type AutomaticAssignmentOutcome =
  | {
      candidate: AssignmentCandidate;
      status: "assigned";
    }
  | {
      reason: string;
      status: "needs_attention";
    }
  | {
      reason: string;
      status: "not_eligible";
    };

function toDate(value: string | null): Date | null {
  return value ? new Date(value) : null;
}

function buildCandidateMetadata(
  candidate: AssignmentCandidate,
  rejectedCandidates: RejectedCandidate[]
): Json {
  return {
    driverId: candidate.driver.id,
    vehicleId: candidate.vehicle.id,
    explanation: candidate.explanation,
    locationAgeMinutes: Number(candidate.locationAgeMinutes.toFixed(2)),
    marginBeforeNextMinutes:
      candidate.marginBeforeNextMinutes === null
        ? null
        : Number(candidate.marginBeforeNextMinutes.toFixed(2)),
    marginBeforePickupMinutes: Number(
      candidate.marginBeforePickupMinutes.toFixed(2)
    ),
    nextTransferId: candidate.nextTransfer?.id ?? null,
    previousTransferId: candidate.previousTransfer?.id ?? null,
    rejectedCandidateCount: rejectedCandidates.length,
    rejectedCandidates,
    routeToPickup: {
      confidence: candidate.routeToPickup.confidence,
      distanceMeters: candidate.routeToPickup.distanceMeters,
      durationSeconds: candidate.routeToPickup.durationSeconds,
      fallbackReason: candidate.routeToPickup.fallbackReason ?? null,
      noTrafficDurationSeconds:
        candidate.routeToPickup.noTrafficDurationSeconds ?? null,
      provider: candidate.routeToPickup.provider,
      trafficDelaySeconds: candidate.routeToPickup.trafficDelaySeconds ?? null
    },
    score: candidate.score,
    serviceRoute: {
      confidence: candidate.serviceRoute.confidence,
      distanceMeters: candidate.serviceRoute.distanceMeters,
      durationSeconds: candidate.serviceRoute.durationSeconds,
      fallbackReason: candidate.serviceRoute.fallbackReason ?? null,
      noTrafficDurationSeconds:
        candidate.serviceRoute.noTrafficDurationSeconds ?? null,
      provider: candidate.serviceRoute.provider,
      trafficDelaySeconds: candidate.serviceRoute.trafficDelaySeconds ?? null
    }
  };
}

async function markNeedsAttention({
  actorUserId,
  eventId,
  metadata,
  reason,
  transferId
}: {
  actorUserId?: string | null;
  eventId: string;
  metadata: Json;
  reason: string;
  transferId: string;
}) {
  const admin = createSupabaseAdminClient();

  await admin
    .from("transfers")
    .update({
      assignment_metadata: metadata,
      reassignment_reason: reason,
      status: "needs_attention"
    })
    .eq("id", transferId)
    .eq("event_id", eventId)
    .is("assigned_driver_id", null)
    .in("status", ["requested", "assigning", "needs_attention"]);

  await Promise.all([
    admin.from("transfer_assignment_attempts").insert({
      failure_reason: reason,
      metadata,
      status: "failed",
      transfer_id: transferId
    }),
    admin.from("transfer_events").insert({
      actor_user_id: actorUserId ?? null,
      event_type: "assignment_failed",
      metadata: { reason, ...((metadata as Record<string, Json>) ?? {}) },
      transfer_id: transferId
    })
  ]);
}

export async function assignTransferAutomatically({
  actorUserId = null,
  eventId,
  source,
  transferId
}: {
  actorUserId?: string | null;
  eventId: string;
  source: "coordinator" | "transfer_created";
  transferId: string;
}): Promise<AutomaticAssignmentOutcome> {
  const admin = createSupabaseAdminClient();
  const env = getServerEnv();
  const config = {
    ...defaultAssignmentConfig,
    averageKph: env.ROUTING_AVERAGE_SPEED_KMH,
    urbanFactor: env.ROUTING_URBAN_FACTOR
  };
  const [
    transferResult,
    locationsResult,
    driversResult,
    vehiclesResult,
    membershipsResult,
    locationsCurrentResult,
    plannedResult
  ] = await Promise.all([
    admin
      .from("transfers")
      .select("*")
      .eq("id", transferId)
      .eq("event_id", eventId)
      .maybeSingle(),
    admin.from("event_locations").select("*").eq("event_id", eventId),
    admin.from("drivers").select("*").eq("event_id", eventId),
    admin.from("vehicles").select("*").eq("event_id", eventId),
    admin
      .from("event_memberships")
      .select("user_id")
      .eq("event_id", eventId)
      .eq("role", "driver")
      .eq("status", "active"),
    admin.from("driver_locations").select("*").eq("event_id", eventId),
    admin
      .from("transfers")
      .select("*")
      .eq("event_id", eventId)
      .in("status", [...plannedStatuses])
  ]);
  const transferRow = transferResult.data;

  if (
    !transferRow ||
    !isAutomaticTransferEligible({
      assignedDriverId: transferRow.assigned_driver_id,
      status: transferRow.status
    })
  ) {
    return { reason: "transfer_not_pending", status: "not_eligible" };
  }

  const locationById = new Map(
    (locationsResult.data ?? []).map((location) => [
      location.id,
      {
        id: location.id,
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
        name: location.name
      } satisfies AssignmentLocation
    ])
  );
  const origin = locationById.get(transferRow.origin_location_id);
  const destination = locationById.get(transferRow.destination_location_id);

  const coordinateFailureReason = getCoordinateFailureReason(
    origin,
    destination
  );

  if (coordinateFailureReason) {
    const reason = coordinateFailureReason;
    await markNeedsAttention({
      actorUserId,
      eventId,
      metadata: { source },
      reason,
      transferId
    });
    return { reason, status: "needs_attention" };
  }

  let routingProvider;

  try {
    const primaryProvider =
      env.ROUTING_PROVIDER === "tomtom"
        ? createTomTomRoutingProvider({
            apiKey: env.TOMTOM_ROUTING_API_KEY ?? "",
            baseUrl: env.TOMTOM_ROUTING_API_URL || undefined
          })
        : createHaversineRoutingProvider(config);
    routingProvider =
      env.ROUTING_FALLBACK_PROVIDER === "haversine" &&
      primaryProvider.name !== "haversine"
        ? createFallbackRoutingProvider({
            fallback: createHaversineRoutingProvider(config),
            primary: primaryProvider
          })
        : primaryProvider;
  } catch (error) {
    const reason =
      error instanceof RoutingProviderError
        ? error.code
        : "routing_unavailable";
    await markNeedsAttention({
      actorUserId,
      eventId,
      metadata: { routingProvider: env.ROUTING_PROVIDER, source },
      reason,
      transferId
    });
    return { reason, status: "needs_attention" };
  }

  const activeDriverUsers = new Set(
    (membershipsResult.data ?? []).map((membership) => membership.user_id)
  );
  const currentLocationByDriver = new Map(
    (locationsCurrentResult.data ?? []).map((location) => [
      location.driver_id,
      location
    ])
  );
  const drivers: AssignmentDriver[] = (driversResult.data ?? [])
    .filter((driver) => activeDriverUsers.has(driver.user_id))
    .map((driver) => {
      const currentLocation = currentLocationByDriver.get(driver.id);
      const latitude =
        currentLocation?.latitude ?? driver.last_known_latitude ?? null;
      const longitude =
        currentLocation?.longitude ?? driver.last_known_longitude ?? null;

      return {
        activeIncidentId: driver.active_incident_id,
        assignedVehicleId: driver.assigned_vehicle_id,
        id: driver.id,
        lastLocation:
          latitude !== null && longitude !== null
            ? {
                latitude: Number(latitude),
                longitude: Number(longitude)
              }
            : null,
        lastLocationUpdatedAt: toDate(
          currentLocation?.recorded_at ?? driver.last_location_updated_at
        ),
        shiftEndsAt: toDate(driver.shift_ends_at),
        shiftStartedAt: toDate(driver.shift_started_at),
        status: driver.status
      };
    });
  const vehicles: AssignmentVehicle[] = (vehiclesResult.data ?? []).map(
    (vehicle) => ({
      capacity: vehicle.capacity,
      category: vehicle.category,
      id: vehicle.id,
      status: vehicle.status
    })
  );
  const assignmentTransfer: AssignmentTransfer = {
    destination: destination as AssignmentLocation,
    fitsStandardVehicle: transferRow.fits_standard_vehicle,
    id: transferRow.id,
    isFlightRelated: transferRow.is_flight_related,
    luggageCount: transferRow.luggage_count,
    origin: origin as AssignmentLocation,
    passengerCount: transferRow.passenger_count,
    priority: transferRow.priority,
    requiresCapacityReview: transferRow.requires_capacity_review,
    requestedPickupAt: new Date(transferRow.requested_pickup_at)
  };
  let plannedTransfers: PlannedTransfer[];

  try {
    plannedTransfers = await Promise.all(
      (plannedResult.data ?? [])
        .filter(
          (planned) =>
            planned.id !== transferId &&
            planned.assigned_driver_id &&
            locationById.has(planned.origin_location_id) &&
            locationById.has(planned.destination_location_id)
        )
        .map(async (planned) => {
          const plannedOrigin = locationById.get(
            planned.origin_location_id
          ) as AssignmentLocation;
          const plannedDestination = locationById.get(
            planned.destination_location_id
          ) as AssignmentLocation;
          const requestedPickupAt = new Date(planned.requested_pickup_at);
          const fallbackRoute = planned.estimated_arrival_at
            ? null
            : await routingProvider.estimateTravelTime(
                plannedOrigin,
                plannedDestination,
                { departureAt: requestedPickupAt }
              );

          return {
            assignedDriverId: planned.assigned_driver_id ?? "",
            destination: plannedDestination,
            estimatedArrivalAt: planned.estimated_arrival_at
              ? new Date(planned.estimated_arrival_at)
              : new Date(
                  requestedPickupAt.getTime() +
                    travelMinutes(fallbackRoute!) * 60 * 1000
                ),
            id: planned.id,
            isFlightRelated: planned.is_flight_related,
            origin: plannedOrigin,
            requestedPickupAt,
            status: planned.status
          };
        })
    );
  } catch (error) {
    const reason =
      error instanceof RoutingProviderError
        ? error.code
        : "routing_unavailable";
    await markNeedsAttention({
      actorUserId,
      eventId,
      metadata: { routingProvider: routingProvider.name, source },
      reason,
      transferId
    });
    return { reason, status: "needs_attention" };
  }

  await admin
    .from("transfers")
    .update({ status: "assigning" })
    .eq("id", transferId)
    .eq("event_id", eventId)
    .is("assigned_driver_id", null)
    .in("status", ["requested", "needs_attention", "assigning"]);

  await admin.from("transfer_events").insert({
    actor_user_id: actorUserId,
    event_type: "assignment_started",
    metadata: { routingProvider: routingProvider.name, source },
    transfer_id: transferId
  });

  let result;

  try {
    result = await selectBestAssignment({
      config,
      drivers,
      plannedTransfers,
      routingProvider,
      transfer: assignmentTransfer,
      vehicles
    });
  } catch (error) {
    const reason =
      error instanceof RoutingProviderError
        ? error.code
        : "routing_unavailable";
    await markNeedsAttention({
      actorUserId,
      eventId,
      metadata: { routingProvider: routingProvider.name, source },
      reason,
      transferId
    });
    return { reason, status: "needs_attention" };
  }

  if (result.status === "needs_attention") {
    await markNeedsAttention({
      actorUserId,
      eventId,
      metadata: {
        rejected: result.rejected,
        routingProvider: routingProvider.name,
        source
      },
      reason: result.failureReason,
      transferId
    });
    return { reason: result.failureReason, status: "needs_attention" };
  }

  for (const candidate of result.candidates) {
    const metadata = buildCandidateMetadata(candidate, result.rejected);
    const { data: claimed, error } = await admin.rpc(
      "claim_automatic_transfer_assignment",
      {
        target_assignment_metadata: metadata,
        target_assignment_score: candidate.score.total,
        target_assignment_type: candidate.isChained ? "chained" : "automatic",
        target_driver_id: candidate.driver.id,
        target_estimated_arrival_at: candidate.estimatedDropoffAt.toISOString(),
        target_estimated_pickup_at: candidate.arrivalAtPickup.toISOString(),
        target_event_id: eventId,
        target_required_capacity:
          getRequiredVehicleCapacity(assignmentTransfer),
        target_routing_distance_meters: candidate.serviceRoute.distanceMeters,
        target_routing_duration_seconds: candidate.serviceRoute.durationSeconds,
        target_routing_provider: candidate.serviceRoute.provider,
        target_transfer_id: transferId,
        target_vehicle_id: candidate.vehicle.id
      }
    );

    if (!error && claimed) {
      await Promise.all([
        admin.from("transfer_assignment_attempts").insert({
          candidate_driver_id: candidate.driver.id,
          candidate_vehicle_id: candidate.vehicle.id,
          metadata,
          score: candidate.score.total,
          status: "confirmed",
          transfer_id: transferId
        }),
        admin.from("transfer_events").insert({
          actor_user_id: actorUserId,
          event_type: "driver_assigned",
          metadata: {
            assignmentType: candidate.isChained ? "chained" : "automatic",
            driverId: candidate.driver.id,
            explanation: candidate.explanation,
            score: candidate.score.total,
            source,
            vehicleId: candidate.vehicle.id
          },
          transfer_id: transferId
        }),
        admin.from("transfer_events").insert({
          actor_user_id: actorUserId,
          event_type: "vehicle_assigned",
          metadata: {
            assignmentType: candidate.isChained ? "chained" : "automatic",
            driverId: candidate.driver.id,
            source,
            vehicleId: candidate.vehicle.id
          },
          transfer_id: transferId
        })
      ]);

      return { candidate, status: "assigned" };
    }

    await admin.from("transfer_assignment_attempts").insert({
      candidate_driver_id: candidate.driver.id,
      candidate_vehicle_id: candidate.vehicle.id,
      failure_reason: error ? "claim_failed" : "concurrent_schedule_conflict",
      metadata: { source },
      score: candidate.score.total,
      status: "rejected",
      transfer_id: transferId
    });
  }

  await markNeedsAttention({
    actorUserId,
    eventId,
    metadata: { rejected: result.rejected, source },
    reason: "concurrent_schedule_conflict",
    transferId
  });

  return {
    reason: "concurrent_schedule_conflict",
    status: "needs_attention"
  };
}
