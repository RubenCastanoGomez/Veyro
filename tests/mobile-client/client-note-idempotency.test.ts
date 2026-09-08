import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/features/operations/automatic-assignment", () => ({}));
vi.mock("@/features/operations/client-transfer-live-status-server", () => ({}));
vi.mock("@/lib/mobile/server", async () => import("@/lib/mobile/server-error"));

import { updateClientTransferNotes } from "@/features/mobile/client-server";
import { canClientEditTransferNotes } from "@/features/operations/transfer-notes";
import type { TransferStatus } from "@veyro/domain";

const sql = readFileSync(
  "supabase/migrations/20260903210139_mobile_client_note_atomic_retry.sql",
  "utf8"
);
const input = {
  userId: "11111111-1111-4111-8111-111111111111",
  eventId: "22222222-2222-4222-8222-222222222222",
  transferId: "33333333-3333-4333-8333-333333333333",
  expectedUpdatedAt: "2026-09-01T10:00:00.000Z",
  idempotencyKey: "44444444-4444-4444-8444-444444444444",
  notes: "Call on arrival"
};

describe("Client note atomic command", () => {
  it("forwards the same key and expected version to the transaction on retries", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { updatedAt: "2026-09-01T10:01:00Z" },
      error: null
    });
    const admin = { rpc } as never;
    const first = await updateClientTransferNotes({ ...input, admin });
    expect(await updateClientTransferNotes({ ...input, admin })).toEqual(first);
    expect(rpc).toHaveBeenCalledWith("mobile_client_update_transfer_notes", {
      target_user_id: input.userId,
      target_event_id: input.eventId,
      target_transfer_id: input.transferId,
      expected_updated_at: input.expectedUpdatedAt,
      target_idempotency_key: input.idempotencyKey,
      target_notes: input.notes
    });
  });

  it.each([
    ["PT400", 400],
    ["PT403", 403],
    ["PT404", 404],
    ["PT409", 409],
    ["XX000", 500]
  ])("sanitizes RPC error %s to HTTP %s", async (code, status) => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: { code, message: "private details" }
    });
    await expect(
      updateClientTransferNotes({ ...input, admin: { rpc } as never })
    ).rejects.toMatchObject({ status });
  });

  it("validates the note before calling the database", async () => {
    const rpc = vi.fn();
    await expect(
      updateClientTransferNotes({
        ...input,
        notes: "x".repeat(2001),
        admin: { rpc } as never
      })
    ).rejects.toMatchObject({ status: 400 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("keeps database editable states identical to the web policy", () => {
    const statuses =
      sql.match(/current_transfer.status not in \(([^)]+)\)/)?.[1] ?? "";
    const transferStatuses: TransferStatus[] = [
      "requested",
      "assigning",
      "assigned",
      "confirmed",
      "driver_en_route",
      "driver_arrived",
      "passenger_on_board",
      "in_progress",
      "completed",
      "cancelled",
      "rejected",
      "needs_attention",
      "no_show"
    ];
    for (const status of transferStatuses) {
      expect(statuses.includes(`'${status}'`)).toBe(
        canClientEditTransferNotes(status)
      );
    }
  });

  it("locks retries and commits note, audit and receipt in one restricted transaction", () => {
    expect(sql).toContain("pg_advisory_xact_lock");
    expect(sql).toContain("for update");
    expect(sql).toContain("security invoker");
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain("from public, anon, authenticated");
    expect(sql).toContain("to service_role");
    expect(sql).toContain("insert into public.transfer_events");
    expect(sql).toContain("insert into public.mobile_driver_command_receipts");
    expect(sql.indexOf("return pg_catalog.jsonb_build_object")).toBeLessThan(
      sql.indexOf("current_transfer.status not in")
    );
  });
});
