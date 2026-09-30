import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  transferNotesSchema,
  updateTransferNotesSchema
} from "@/lib/validation/operations";
import {
  canClientEditTransferNotes,
  TRANSFER_NOTES_MAX_LENGTH
} from "@/features/operations/transfer-notes";
import { getDictionary, translate } from "@/i18n/dictionaries";

const root = process.cwd();
const transferId = "11111111-1111-4111-8111-111111111111";

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("transfer notes", () => {
  it("normalizes optional notes and preserves meaningful line breaks", () => {
    expect(transferNotesSchema.parse(undefined)).toBeNull();
    expect(transferNotesSchema.parse("   ")).toBeNull();
    expect(transferNotesSchema.parse("  Call on arrival\nNorth gate  ")).toBe(
      "Call on arrival\nNorth gate"
    );
  });

  it("accepts the configured limit and rejects longer notes", () => {
    expect(
      transferNotesSchema.parse("a".repeat(TRANSFER_NOTES_MAX_LENGTH))
    ).toHaveLength(TRANSFER_NOTES_MAX_LENGTH);
    expect(() =>
      transferNotesSchema.parse("a".repeat(TRANSFER_NOTES_MAX_LENGTH + 1))
    ).toThrow();
    expect(
      updateTransferNotesSchema.parse({ notes: "Call on arrival", transferId })
    ).toEqual({ notes: "Call on arrival", transferId });
  });

  it("lets clients edit only before the service starts", () => {
    for (const status of [
      "requested",
      "assigning",
      "assigned",
      "confirmed",
      "needs_attention"
    ] as const) {
      expect(canClientEditTransferNotes(status)).toBe(true);
    }

    for (const status of [
      "driver_en_route",
      "driver_arrived",
      "passenger_on_board",
      "in_progress",
      "completed",
      "cancelled",
      "rejected",
      "no_show"
    ] as const) {
      expect(canClientEditTransferNotes(status)).toBe(false);
    }
  });

  it("enforces the database limit without making old notes mandatory", () => {
    const initialSchema = read(
      "supabase/migrations/20260629120000_initial_schema.sql"
    );
    const migration = read(
      "supabase/migrations/20260722135051_transfer_notes_workflow.sql"
    );

    expect(initialSchema).toContain("notes text");
    expect(initialSchema).not.toContain("notes text not null");
    expect(migration).toContain("char_length(notes) <= 2000");
    expect(migration).toContain("transfer_note_updated");
  });

  it("authorizes updates in the server action without trusting event or client ids", () => {
    const action = read("src/features/operations/actions.ts");
    const schema = read("packages/validation/operations.ts");
    const noteAction = action.slice(
      action.indexOf("export async function updateTransferNotesAction"),
      action.indexOf("export async function cancelTransferAction")
    );

    expect(schema).toContain("export const updateTransferNotesSchema");
    expect(noteAction).toContain("getActiveEventIdFromCookie");
    expect(noteAction).toContain(
      "getEventAccessForUser(userId, activeEventId)"
    );
    expect(noteAction).toContain(
      'access?.role !== "client" && access?.role !== "coordinator"'
    );
    expect(noteAction).toContain("transfer.client_id !== userId");
    expect(noteAction).toContain("canClientEditTransferNotes(transfer.status)");
    expect(noteAction).toContain('.eq("event_id", activeEventId)');
    expect(noteAction).toContain("createSupabaseAdminClient");
    expect(noteAction).toContain(".update({ notes: parsed.data.notes })");
    expect(noteAction).not.toContain("parsed.data.eventId");
    expect(noteAction).not.toContain("parsed.data.clientId");
  });

  it("records safe audit metadata without copying the note contents", () => {
    const action = read("src/features/operations/actions.ts");

    expect(action).toContain('event_type: "transfer_note_updated"');
    expect(action).toContain("actor_role: access.role");
    expect(action).toContain("has_note: Boolean(parsed.data.notes)");
    expect(action).not.toContain("previous_note");
    expect(action).not.toContain("new_note");
  });

  it("renders editing for client and coordinator and read-only notes for drivers", () => {
    const coordinator = read(
      "app/(coordinator)/coordinator/transfers/[transferId]/page.tsx"
    );
    const client = read("app/(client)/client/transfers/[transferId]/page.tsx");
    const driverDashboard = read("app/(driver)/driver/dashboard/page.tsx");
    const driverTransfers = read("app/(driver)/driver/transfers/page.tsx");
    const panel = read(
      "src/features/operations/components/transfer-notes-panel.tsx"
    );

    expect(coordinator).toContain("<TransferNotesPanel");
    expect(coordinator).toContain("canEdit");
    expect(client).toContain("canClientEditTransferNotes(transfer.status)");
    expect(panel).toContain("updateTransferNotesAction");
    expect(panel).toContain("whitespace-pre-wrap break-words");
    expect(panel).toContain("TRANSFER_NOTES_MAX_LENGTH");
    expect(driverDashboard).toContain('t("transfer.serviceNotes")');
    expect(driverTransfers).toContain('t("transfer.serviceNotes")');
    expect(driverDashboard).not.toContain("updateTransferNotesAction");
    expect(driverTransfers).not.toContain("updateTransferNotesAction");
  });

  it("provides the full notes workflow in English and Spanish", () => {
    expect(translate(getDictionary("en"), "transfer.additionalNotes")).toBe(
      "Additional notes or instructions"
    );
    expect(translate(getDictionary("es"), "transfer.additionalNotes")).toBe(
      "Notas o indicaciones adicionales"
    );
    expect(translate(getDictionary("en"), "transfer.noAdditionalNotes")).toBe(
      "No additional notes."
    );
    expect(translate(getDictionary("es"), "actions.transferNotesUpdated")).toBe(
      "Nota actualizada correctamente."
    );
  });
});
