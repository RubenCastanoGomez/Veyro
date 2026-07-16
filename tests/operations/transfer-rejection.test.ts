import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { rejectTransferSchema } from "@/lib/validation/operations";
import {
  isTransferRejectable,
  transferRejectionReasons
} from "@/features/operations/transfer-rejection-shared";

const root = process.cwd();
const transferId = "11111111-1111-4111-8111-111111111111";

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("transfer rejection workflow", () => {
  it("accepts a controlled reason and a client-facing note", () => {
    const input = rejectTransferSchema.parse({
      note: "No driver can safely reach the pickup point in time.",
      reason: "cannot_reach_pickup_in_time",
      transferId
    });

    expect(input.reason).toBe("cannot_reach_pickup_in_time");
    expect(input.note).toContain("safely reach");
    expect(transferRejectionReasons).toHaveLength(6);
  });

  it("requires a valid reason and a meaningful note", () => {
    expect(() =>
      rejectTransferSchema.parse({
        note: "",
        reason: "not-a-real-reason",
        transferId
      })
    ).toThrow();

    expect(() =>
      rejectTransferSchema.parse({
        note: "x".repeat(1001),
        reason: "other",
        transferId
      })
    ).toThrow();
  });

  it("allows only attention-required transfers to be rejected", () => {
    expect(isTransferRejectable("needs_attention")).toBe(true);

    for (const status of [
      "requested",
      "assigned",
      "in_progress",
      "completed",
      "cancelled",
      "rejected"
    ] as const) {
      expect(isTransferRejectable(status)).toBe(false);
    }
  });

  it("uses an atomic event-scoped coordinator transition", () => {
    const migration = read(
      "supabase/migrations/20260716101000_transfer_rejection_workflow.sql"
    );
    const action = read("src/features/operations/transfer-rejection.ts");

    expect(migration).toContain("for update");
    expect(migration).toContain("current_transfer.status <> 'needs_attention'");
    expect(migration).toContain("status = 'rejected'");
    expect(migration).toContain(
      "public.has_event_role(target_event_id, 'coordinator')"
    );
    expect(migration).toContain("event_type");
    expect(migration).toContain("'transfer_rejected'");
    expect(action).toContain("getActiveEventIdFromCookie");
    expect(action).toContain('eventAccess?.role !== "coordinator"');
    expect(action).toContain('.eq("event_id", activeEventId)');
    expect(action).toContain('"reject_attention_transfer"');
  });

  it("prevents clients from choosing arbitrary transfer states", () => {
    const migration = read(
      "supabase/migrations/20260716101000_transfer_rejection_workflow.sql"
    );

    expect(migration).toContain("client_id = auth.uid()");
    expect(migration).toContain("status = 'cancelled'");
    expect(migration).not.toContain("status = 'rejected'\n);");
  });

  it("persists delivery outcome without rolling back a valid rejection", () => {
    const action = read("src/features/operations/transfer-rejection.ts");

    expect(action).toContain("notifyRejectedTransferClient");
    expect(action).toContain("client_notification_status: delivery.status");
    expect(action).toContain('delivery.status === "sent"');
    expect(action).toContain("client notification unavailable");
    expect(action).toContain("transferRejectedNotificationPending");
    expect(action).not.toContain("assignment_metadata");
  });

  it("shows the action only for attention and renders rejection for both roles", () => {
    const coordinator = read(
      "app/(coordinator)/coordinator/transfers/[transferId]/page.tsx"
    );
    const client = read("app/(client)/client/transfers/[transferId]/page.tsx");
    const button = read(
      "src/features/operations/components/reject-transfer-button.tsx"
    );

    expect(coordinator).toContain('transfer.status === "needs_attention"');
    expect(coordinator).toContain("<RejectTransferButton");
    expect(coordinator).toContain('transfer.status === "rejected"');
    expect(client).toContain('transfer.status === "rejected"');
    expect(client).toContain("transfer.rejection_note");
    expect(button).toContain("<Modal");
    expect(button).toContain("transferRejectionReasons.map");
    expect(button).toContain("note.trim().length < 3");
  });

  it("keeps rejected transfers outside assignment and active role surfaces", () => {
    const guards = read("src/lib/assignment-engine/guards.ts");
    const actions = read("src/features/operations/actions.ts");
    const manualForm = read(
      "src/features/operations/components/manual-transfer-assignment-form.tsx"
    );
    const clientDashboard = read("app/(client)/client/dashboard/page.tsx");
    const driverDashboard = read("app/(driver)/driver/dashboard/page.tsx");

    expect(guards).toContain(
      '["requested", "assigning", "needs_attention"].includes(status)'
    );
    expect(actions).toContain(
      '"completed", "cancelled", "rejected", "no_show"'
    );
    expect(manualForm).toContain('"rejected"');
    expect(clientDashboard).toContain('"rejected"');
    expect(driverDashboard).toContain('"rejected"');
  });
});
