import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("location geocoding workflow", () => {
  it("keeps coordinates internal and invalidates stale address selections", () => {
    const form = readProjectFile(
      "src/features/operations/components/location-form.tsx"
    );

    expect(form).toContain('<input type="hidden" {...register("latitude")} />');
    expect(form).toContain(
      '<input type="hidden" {...register("longitude")} />'
    );
    expect(form).not.toContain('label={t("locations.latitude")}');
    expect(form).not.toContain('label={t("locations.longitude")}');
    expect(form).toContain('setNullableValue("formattedAddress", null)');
    expect(form).toContain('setValue("latitude", ""');
    expect(form).toContain('setValue("longitude", ""');
    expect(form).toContain('latitude === ""');
    expect(form).toContain('longitude === ""');
  });

  it("moves the operational marker and keeps reverse geocoding opt-in", () => {
    const form = readProjectFile(
      "src/features/operations/components/location-form.tsx"
    );
    const map = readProjectFile(
      "src/features/operations/components/location-map-panel.tsx"
    );

    expect(map).toContain("draggable: true");
    expect(map).toContain("onDrag: onPointChange");
    expect(map).toContain("marker.onDrag(point)");
    expect(form).toContain('setValue("markerAdjusted", true');
    expect(form).toContain("/api/geocoding/reverse?");
    expect(form).toContain("}, 650)");
    expect(form).toContain("function useApproximateAddress()");
    expect(form).toContain('t("locations.useThisAddress")');
  });

  it("rechecks active-event permissions and duplicate warnings on the server", () => {
    const actions = readProjectFile("src/features/operations/actions.ts");
    const schema = readProjectFile("packages/validation/operations.ts");
    const rls = readProjectFile(
      "supabase/migrations/20260629120000_initial_schema.sql"
    );

    expect(actions).toContain("ensureCoordinatorForEvent(parsed.data.eventId)");
    expect(actions).toContain("activeEventId !== eventId");
    expect(actions).toContain("findSimilarLocation");
    expect(actions).toContain("!parsed.data.allowDuplicate");
    expect(actions).toContain('.eq("event_id", parsed.data.eventId)');
    expect(schema).toContain("validation.addressSelectionRequired");
    expect(schema).toContain('"nominatim", "photon", "seed"');
    expect(rls).toContain('policy "Event coordinators can manage locations"');
    expect(rls).toContain("public.has_event_role(event_id, 'coordinator')");
  });

  it("keeps English and Spanish location states complete", () => {
    const en = JSON.parse(readProjectFile("messages/en.json")) as Record<
      string,
      Record<string, string>
    >;
    const es = JSON.parse(readProjectFile("messages/es.json")) as Record<
      string,
      Record<string, string>
    >;
    const keys = [
      "addressSearchFailed",
      "addressSearchNotConfigured",
      "addressSearchRateLimited",
      "addressSelected",
      "approximateAddress",
      "changeAddress",
      "confirmLocation",
      "dragMarkerHelp",
      "noAddressesFound",
      "pointAdjustedManually",
      "searchAddressPlaceholder",
      "searchingAddress",
      "selectSuggestionRequired",
      "startTypingAddress",
      "useThisAddress"
    ];

    for (const key of keys) {
      expect(en.locations?.[key]).toBeTruthy();
      expect(es.locations?.[key]).toBeTruthy();
    }

    expect(en.validation?.addressSelectionRequired).toBeTruthy();
    expect(es.validation?.addressSelectionRequired).toBeTruthy();
  });
});
