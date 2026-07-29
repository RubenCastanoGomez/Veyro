import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("event context", () => {
  it("uses a validated active event cookie instead of a global role alone", () => {
    const server = readProjectFile("src/features/event-context/server.ts");
    const guards = readProjectFile("src/features/auth/guards.ts");
    const actions = readProjectFile("src/features/auth/actions.ts");

    expect(server).toContain('activeEventCookieName = "veyro_active_event_id"');
    expect(server).toContain('.eq("status", "active")');
    expect(server).toContain('.eq("status", "active")');
    expect(server).toContain("choosePrimaryMemberships");
    expect(guards).toContain("resolveActiveEventForUser");
    expect(guards).toContain('redirect("/select-event")');
    expect(guards).toContain("dashboardPathForEventRole(profile.role)");
    expect(actions).toContain("getAvailableEventAccessForUser(user.id)");
    expect(actions).toContain("activeEventCookieName");
    expect(actions).toContain('redirect("/select-event")');
  });

  it("provides a selector and POST activation action for zero, one and multiple events", () => {
    const page = readProjectFile("app/select-event/page.tsx");
    const autoActivate = readProjectFile(
      "src/features/event-context/components/auto-activate-event.tsx"
    );
    const actions = readProjectFile("src/features/event-context/actions.ts");

    expect(page).toContain("availableEvents.length === 1");
    expect(page).toContain("AutoActivateEvent");
    expect(page).toContain("selectActiveEventAction");
    expect(page).toContain("eventContext.noEventsTitle");
    expect(page).toContain("eventContext.openEvent");
    expect(autoActivate).toContain("selectActiveEventAction");
    expect(autoActivate).toContain("requestSubmit()");
    expect(actions).toContain("getEventAccessForUser(user.id, eventId)");
    expect(actions).toContain("cookieStore.set(");
    expect(actions).toContain("getActiveEventCookieOptions()");
    expect(existsSync(join(root, "app/select-event/activate/route.ts"))).toBe(
      false
    );
  });

  it("keeps Events out of coordinator operations and blocks operational creation", () => {
    const shell = readProjectFile("src/components/layout/role-shell.tsx");
    const eventPage = readProjectFile(
      "app/(coordinator)/coordinator/events/page.tsx"
    );
    const eventDetailPage = readProjectFile(
      "app/(coordinator)/coordinator/events/[eventId]/page.tsx"
    );
    const operationsActions = readProjectFile(
      "src/features/operations/actions.ts"
    );

    expect(shell).not.toContain('href: "/coordinator/events"');
    expect(shell).toContain("selectActiveEventAction");
    expect(shell).toContain("profile.availableEvents");
    expect(eventPage).toContain('redirect("/unauthorized")');
    expect(eventDetailPage).toContain('redirect("/unauthorized")');
    expect(operationsActions).toContain("eventCreationRestricted");
    expect(operationsActions).toContain("getActiveEventIdFromCookie");
  });

  it("documents database support for active memberships and stricter event access", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260702090000_event_context_memberships.sql"
    );

    expect(migration).toContain("add column if not exists status");
    expect(migration).toContain(
      "status in ('invited', 'active', 'disabled', 'revoked')"
    );
    expect(migration).toContain("event_memberships_user_status_idx");
    expect(migration).toContain("and status = 'active'");
    expect(migration).toContain("Operational users cannot create events");
    expect(migration).toContain("Operational users cannot update events");
  });
});
