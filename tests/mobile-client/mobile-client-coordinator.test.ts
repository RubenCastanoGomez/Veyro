import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("mobile Client and Coordinator BFF security", () => {
  it("derives actor, role and event membership from the verified JWT", () => {
    const helper = read("src/lib/mobile/server.ts");

    expect(helper).toContain("client.auth.getUser()");
    expect(helper).toContain('.from("event_memberships")');
    expect(helper).toContain('.eq("user_id", userData.user.id)');
    expect(helper).toContain('.eq("role", role)');
    expect(helper).toContain('.eq("status", "active")');
    expect(helper).not.toContain("user_metadata");
  });

  it("scopes every Client transfer read and mutation to owner and event", () => {
    const service = read("src/features/mobile/client-server.ts");

    expect(service).toContain('.eq("client_id", input.userId)');
    expect(service).toContain('.eq("event_id", input.eventId)');
    expect(service).toContain("canClientEditTransferNotes");
    expect(service).toContain("cancellableStatuses");
    expect(service).toContain("assignTransferAutomatically");
    expect(service).not.toContain('.select("*")');
  });

  it("binds transfer creation idempotency to command, event and payload", () => {
    const service = read("src/features/mobile/client-server.ts");
    const route = read("app/api/mobile/v1/client/transfers/route.ts");

    expect(route).toContain("getRequiredIdempotencyKey(request)");
    expect(service).toContain('command_type !== "client_create_transfer"');
    expect(service).toContain("existing.data.event_id !== input.eventId");
    expect(service).toContain(
      "response.requestFingerprint !== requestFingerprint"
    );
    expect(service).toContain('createHash("sha256")');
  });

  it("returns only safe aggregate and assigned-driver data to Client", () => {
    const contracts = read("packages/api-contracts/contracts.ts");
    const service = read("src/features/mobile/client-server.ts");
    const mobileClient = read(
      "apps/mobile/src/features/client/client.service.ts"
    );

    expect(contracts).toContain("nearbyAvailableDriversCount: number | null");
    expect(contracts).toContain(
      "assignedDriver: ClientAssignedDriverDto | null"
    );
    expect(service).toContain("getClientTransferLiveStatusForActor");
    expect(mobileClient).not.toContain("driver_locations");
    expect(mobileClient).not.toContain("TOMTOM");
    expect(contracts).not.toContain("nearbyDrivers: CoordinatorDriverDto[]");
  });

  it("keeps Coordinator commands server-side and event-scoped", () => {
    const routes = [
      "app/api/mobile/v1/coordinator/transfers/[transferId]/notes/route.ts",
      "app/api/mobile/v1/coordinator/transfers/[transferId]/reject/route.ts",
      "app/api/mobile/v1/coordinator/transfers/[transferId]/assign/route.ts",
      "app/api/mobile/v1/coordinator/incidents/[incidentId]/route.ts"
    ].map(read);

    for (const route of routes) {
      expect(route).toMatch(
        /requireMobileEventRole\(\s*request,\s*body\.eventId,\s*"coordinator"\s*\)/
      );
      expect(route).not.toContain('.from("transfers").update');
      expect(route).not.toContain("service_role");
    }
  });

  it("keeps Coordinator routing and TomTom secrets on the server", () => {
    const route = read(
      "app/api/mobile/v1/routing/coordinator-driver-route/route.ts"
    );
    const map = read(
      "apps/mobile/src/features/coordinator/coordinator-live-map-screen.tsx"
    );

    expect(route).toMatch(
      /requireMobileEventRole\(\s*request,\s*parsed\.eventId,\s*"coordinator"\s*\)/
    );
    expect(route).toContain("TOMTOM_ROUTING_API_KEY");
    expect(route).toContain('.eq("event_id", parsed.eventId)');
    expect(route).toContain('.eq("status", "active")');
    expect(map).toContain("@maplibre/maplibre-react-native");
    expect(map).toContain("coordinator-selected-route-line");
    expect(map).not.toContain("TOMTOM");
  });
});

describe("mobile encrypted cache, outbox and privacy", () => {
  it("configures SQLCipher with a SecureStore key and versioned local schema", () => {
    const config = read("apps/mobile/app.config.ts");
    const database = read("apps/mobile/src/storage/private-database.ts");

    expect(config).toContain('"expo-sqlite"');
    expect(config).toContain("useSQLCipher: true");
    expect(database).toContain("PRAGMA key = \"x'${key}'\";");
    expect(database).toContain("PRAGMA user_version = 1");
    expect(database).toContain("secureStorage.setItem(DATABASE_KEY, created)");
    expect(database).not.toContain("AsyncStorage");
  });

  it("uses a stateful outbox with retry, conflict and interrupted-send recovery", () => {
    const outbox = read("apps/mobile/src/storage/outbox.ts");
    const sync = read(
      "apps/mobile/src/features/offline/offline-sync-provider.tsx"
    );

    for (const status of [
      "pending",
      "sending",
      "acknowledged",
      "conflict",
      "failed"
    ]) {
      expect(outbox).toContain(status);
    }
    expect(outbox).toContain("updated_at <= ?");
    expect(sync).toContain("error.status === 409");
    expect(sync).toContain('setStatus(item.id, "conflict")');
    expect(sync).not.toContain("driver_location");
  });

  it("clears tracking, query cache, credentials and encrypted private data on logout", () => {
    const auth = read("apps/mobile/src/features/auth/auth-provider.tsx");

    expect(auth).toContain("stopDriverTracking()");
    expect(auth).toContain("disableMobilePushNotifications()");
    expect(auth).toContain("queryClient.clear()");
    expect(auth).toContain("purgePrivateDatabase()");
    expect(auth).toContain("secureStorage.removeItem(MOBILE_AUTH_STORAGE_KEY)");
  });

  it("namespaces cache and queries by event to prevent cross-event frames", () => {
    const clientQueries = read(
      "apps/mobile/src/features/client/client.queries.ts"
    );
    const coordinatorQueries = read(
      "apps/mobile/src/features/coordinator/coordinator.queries.ts"
    );
    const event = read(
      "apps/mobile/src/features/event-context/event-context-provider.tsx"
    );

    expect(clientQueries).toContain('"event-scoped", eventId, "client"');
    expect(coordinatorQueries).toContain(
      '"event-scoped", eventId, "coordinator"'
    );
    expect(event).toContain(
      'removeQueries({ queryKey: ["mobile", "event-scoped"] })'
    );
  });
});

describe("mobile Client and Coordinator push notifications", () => {
  const migration = read(
    "supabase/migrations/20260824120000_mobile_client_coordinator_notifications.sql"
  );

  it("enqueues only identifier payloads with deterministic dedupe keys", () => {
    expect(migration).toContain("on conflict (dedupe_key) do nothing");
    expect(migration).toContain("jsonb_build_object('transferId', new.id");
    expect(migration).toContain("jsonb_build_object('incidentId', new.id");
    expect(migration).not.toContain("passenger_reference");
    expect(migration).not.toContain("flight_number");
    expect(migration).not.toContain("latitude");
    expect(migration).not.toContain("longitude");
  });

  it("restricts privileged trigger functions and active Coordinator recipients", () => {
    expect(migration).toContain("security definer");
    expect(migration).toContain("set search_path = ''");
    expect(migration).toContain("membership.role = 'coordinator'");
    expect(migration).toContain("membership.status = 'active'");
    expect(migration).toContain("from public, anon, authenticated");
  });

  it("validates event membership before role-specific deep linking", () => {
    const observer = read(
      "apps/mobile/src/features/notifications/notification-observer.tsx"
    );

    expect(observer).toContain('item.status === "active"');
    expect(observer).toContain("await event.selectEvent(eventId)");
    expect(observer).toContain('membership.role === "coordinator"');
    expect(observer).toContain('membership.role === "client"');
    expect(observer.indexOf("await event.selectEvent(eventId)")).toBeLessThan(
      observer.indexOf("router.push")
    );
  });

  it("reconciles Expo receipts and disables invalid installations", () => {
    const dispatcher = read(
      "src/features/notifications/mobile-push-dispatcher.ts"
    );
    const worker = read("app/api/internal/mobile-notifications/route.ts");

    expect(dispatcher).toContain("/api/v2/push/getReceipts");
    expect(dispatcher).toContain(
      'receipt.details?.error === "DeviceNotRegistered"'
    );
    expect(dispatcher).toContain("expo_push_token: null");
    expect(dispatcher).toContain("reconcileExpoReceipts()");
    expect(worker).toContain("export const POST = GET");
    expect(worker).toContain("CRON_SECRET");
  });
});

describe("mobile role navigation and functional shells", () => {
  it("provides the final Client route tree", () => {
    const layout = read("apps/mobile/app/(client)/_layout.tsx");
    const request = read(
      "apps/mobile/src/features/client/client-request-screen.tsx"
    );

    for (const route of ["home", "request", "transfers/index", "profile"]) {
      expect(layout).toContain(`name="${route}"`);
    }
    expect(request).toContain("useCreateClientTransfer");
    expect(request).toContain("useClientLocations");
    expect(request).toContain("notes");
  });

  it("provides Coordinator overview, map, transfers, incidents and More", () => {
    const layout = read("apps/mobile/app/(coordinator)/_layout.tsx");

    for (const route of [
      "overview",
      "live-map",
      "transfers/index",
      "incidents/index",
      "more/index"
    ]) {
      expect(layout).toContain(`name="${route}"`);
    }
    expect(
      read(
        "apps/mobile/src/features/coordinator/coordinator-overview-screen.tsx"
      )
    ).toContain("useCoordinatorOverview");
    expect(
      read(
        "apps/mobile/src/features/coordinator/coordinator-live-map-screen.tsx"
      )
    ).toContain("onPress={() => setSelectedId(driver.driverId)}");
  });
});
