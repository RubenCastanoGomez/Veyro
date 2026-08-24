import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  mobileDriverIncidentSchema,
  mobileDriverLocationSchema,
  mobileDriverTransitionSchema
} from "@veyro/validation";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const migration = read(
  "supabase/migrations/20260817160212_mobile_driver_operations.sql"
);

describe("mobile Driver database security", () => {
  it("derives location ownership from auth and an active Driver membership", () => {
    const signature = migration.slice(
      migration.indexOf("function public.update_current_driver_location"),
      migration.indexOf("function public.mobile_driver_transition_transfer")
    );
    expect(signature).toContain("auth.uid()");
    expect(signature).toContain("membership.role = 'driver'");
    expect(signature).toContain("membership.status = 'active'");
    expect(signature).toContain("shift.status = 'active'");
    expect(signature).not.toContain("target_driver_id");
    expect(signature).not.toContain("target_user_id");
  });

  it("uses one atomic current row with installation and replay protection", () => {
    expect(migration).toContain("tracking_installation_conflict");
    expect(migration).toContain("location_sequence_replayed");
    expect(migration).toContain("on conflict (event_id, driver_id) do update");
    expect(migration).toContain("for update");
    expect(migration).toContain("location_timestamp_expired");
  });

  it("makes lifecycle and incident commands idempotent and event scoped", () => {
    expect(migration).toContain("mobile_driver_command_receipts");
    expect(migration).toContain("pg_advisory_xact_lock");
    expect(migration).toContain("idempotency_key_conflict");
    expect(migration).toContain("transfer.event_id = target_event_id");
    expect(migration).toContain(
      "transfer.assigned_driver_id = current_driver.id"
    );
    expect(migration).toContain("active_shift_required");
  });

  it("keeps push tokens private and claims outbox jobs concurrently", () => {
    expect(migration).toContain("notification_outbox");
    expect(migration).toContain("for update skip locked");
    expect(migration).toContain(
      "revoke all on table public.notification_outbox from public, anon, authenticated"
    );
    expect(migration).toContain(
      "grant all on table public.notification_outbox to service_role"
    );
    expect(migration).toContain("Users manage their own device installations");
  });

  it("registers push installations through authenticated RPCs", () => {
    const registration = migration.slice(
      migration.indexOf("function public.register_mobile_device_installation"),
      migration.indexOf("function public.update_current_driver_location")
    );
    const mobileRegistration = read(
      "apps/mobile/src/features/notifications/notifications.ts"
    );

    expect(registration).toContain("auth.uid()");
    expect(registration).not.toContain("target_user_id");
    expect(registration).not.toContain("target_driver_id");
    expect(migration).toContain(
      "revoke all on function public.register_mobile_device_installation"
    );
    expect(migration).toContain(
      "grant execute on function public.register_mobile_device_installation"
    );
    expect(mobileRegistration).toContain(
      'rpc(\n    "register_mobile_device_installation"'
    );
    expect(mobileRegistration).toContain(
      'rpc(\n    "disable_mobile_device_installation"'
    );
    expect(mobileRegistration).not.toContain('.from("device_installations")');
    expect(migration).not.toContain(
      "grant select, insert, update, delete on table public.device_installations to authenticated"
    );
  });

  it("binds idempotency receipts to the full requested transition", () => {
    expect(migration).toContain(
      "receipt.response ->> 'expected_status' is distinct from expected_status::text"
    );
    expect(migration).toContain(
      "receipt.response ->> 'next_status' is distinct from next_status::text"
    );
    expect(migration).toContain("raise exception 'idempotency_key_conflict'");
  });

  it("keeps TomTom and service credentials on the server", () => {
    const route = read("app/api/mobile/v1/routing/driver-route/route.ts");
    const mobile = read("apps/mobile/src/features/maps/driver-route.ts");
    const transport = read("apps/mobile/src/services/mobile-api.ts");
    expect(route).toContain("TOMTOM_ROUTING_API_KEY");
    expect(route).toContain('.eq("assigned_driver_id", driver.id)');
    expect(route).toContain("checkRateLimit");
    expect(mobile).not.toContain("TOMTOM");
    expect(mobile).not.toContain("service_role");
    expect(route).toContain('"X-Correlation-Id"');
    expect(route).toContain("geometry: []");
    expect(route).not.toContain("geometry: [origin, destination]");
    expect(transport).toContain("const requestCorrelationId = randomUUID()");
    expect(transport).toContain('"X-Correlation-Id": requestCorrelationId');
  });

  it("provides route, fit and recenter controls without continuous polling", () => {
    const map = read("apps/mobile/src/features/maps/service-map.tsx");
    const screen = read("apps/mobile/app/(driver)/transfers/[id]/map.tsx");
    expect(map).toContain("@maplibre/maplibre-react-native");
    expect(map).toContain("<GeoJSONSource data={routeFeature}");
    expect(map).toContain('type="line"');
    expect(map).toContain("recenterLabel");
    expect(map).toContain("cameraRef.current?.fitBounds(bounds");
    expect(map).toContain("route.geometry.length >= 2");
    expect(map).not.toContain("react-native-maps");
    expect(map).not.toContain("GOOGLE_MAPS_ANDROID_API_KEY");
    expect(screen).toContain("refetchInterval: 15_000");
    expect(screen).toContain("refetchIntervalInBackground: false");
    expect(screen).not.toContain("TOMTOM");
  });

  it("does not let best-effort native cleanup block logout", () => {
    const profile = read(
      "apps/mobile/src/features/driver/driver-profile-screen.tsx"
    );
    expect(profile).toContain("Promise.allSettled");
    expect(profile).toContain("await auth.signOut()");
    expect(profile.indexOf("Promise.allSettled")).toBeLessThan(
      profile.indexOf("await auth.signOut()")
    );
  });

  it("validates push event membership before deep-link navigation", () => {
    const observer = read(
      "apps/mobile/src/features/notifications/notification-observer.tsx"
    );
    expect(observer).toContain('item.status === "active"');
    expect(observer).toContain('membership.role === "driver"');
    expect(observer).toContain("await event.selectEvent(eventId)");
    expect(observer.indexOf("await event.selectEvent(eventId)")).toBeLessThan(
      observer.indexOf("router.push")
    );
  });

  it("adapts tracking on transfer changes without repeating permission prompts", () => {
    const provider = read(
      "apps/mobile/src/features/location/driver-tracking-provider.tsx"
    );
    const home = read("apps/mobile/src/features/driver/driver-home-screen.tsx");
    expect(provider).toContain("requestPermissions: false");
    expect(provider).toContain('AppState.addEventListener("change"');
    expect(provider).toContain("void stopDriverTracking()");
    expect(home).toContain("updateTracking(currentTransferStatus)");
    expect(home).toContain("resumeTracking(currentTransferStatus)");
    expect(home).toContain("data?.currentTransfer?.status ?? null");
    expect(home).toContain("void stopTracking()");
  });

  it("confirms the irreversible completion command before sending it", () => {
    const detail = read(
      "apps/mobile/src/features/driver/driver-transfer-detail-screen.tsx"
    );
    expect(detail).toContain('if (action === "complete")');
    expect(detail).toContain("Alert.alert(");
    expect(detail).toContain('text("driver.completeTransferConfirmation")');
    expect(detail).toContain("item.origin.instructions");
    expect(detail).toContain("item.destination.instructions");
  });

  it("shows event context and safe current-service guidance on Driver Home", () => {
    const home = read("apps/mobile/src/features/driver/driver-home-screen.tsx");
    expect(home).toContain("event.membership?.eventName");
    expect(home).toContain("data.currentTransfer.status");
    expect(home).toContain("data.currentTransfer.isFlightRelated");
    expect(home).toContain("data.currentTransfer.allowedActions[0]");
    expect(home).not.toContain("data.driverId.slice");
  });

  it("uses a deterministic composite cursor for transfer pagination", () => {
    const service = read("apps/mobile/src/features/driver/driver.service.ts");
    expect(service).toContain('const transferCursorSeparator = "|"');
    expect(service).toContain(
      '.order("id", { ascending: mode !== "history" })'
    );
    expect(service).toContain("decodeDriverTransferCursor(cursor)");
    expect(service).toContain("id.${comparison}.${decoded.id}");
  });
});

describe("mobile Driver portable validation", () => {
  it("accepts a valid current point and rejects replay-shaped or invalid coordinates", () => {
    const valid = {
      accuracyMeters: 8,
      headingDegrees: 90,
      installationId: "11111111-1111-4111-8111-111111111111",
      latitude: 39.5696,
      longitude: 2.6502,
      recordedAt: "2026-08-17T12:00:00.000Z",
      sequence: 1,
      source: "background",
      speedMetersPerSecond: 5
    };
    expect(mobileDriverLocationSchema.safeParse(valid).success).toBe(true);
    expect(
      mobileDriverLocationSchema.safeParse({ ...valid, latitude: 91 }).success
    ).toBe(false);
    expect(
      mobileDriverLocationSchema.safeParse({ ...valid, sequence: 0 }).success
    ).toBe(false);
  });

  it("validates lifecycle concurrency and incident size", () => {
    expect(
      mobileDriverTransitionSchema.safeParse({
        idempotencyKey: "22222222-2222-4222-8222-222222222222",
        expectedStatus: "assigned",
        nextStatus: "confirmed",
        transferId: "33333333-3333-4333-8333-333333333333"
      }).success
    ).toBe(true);
    expect(
      mobileDriverIncidentSchema.safeParse({
        clientMutationId: "22222222-2222-4222-8222-222222222222",
        description: "short",
        type: "other"
      }).success
    ).toBe(false);
  });
});
