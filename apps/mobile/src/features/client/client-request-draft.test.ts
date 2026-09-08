import {
  composeLocalDateTime,
  emptyClientTransferDraft,
  updateHydratedDraft
} from "./client-request-draft";

jest.mock("@mobile/storage", () => ({
  privateCache: {
    get: jest.fn(),
    remove: jest.fn(),
    set: jest.fn()
  }
}));

describe("Client request date and time", () => {
  it("builds a valid local ISO instant", () => {
    expect(composeLocalDateTime("2026-08-24", "18:30", "Europe/Madrid")).toBe(
      "2026-08-24T16:30:00.000Z"
    );
  });

  it("uses the selected event timezone instead of the device timezone", () => {
    expect(composeLocalDateTime("2026-01-15", "09:00", "Europe/Madrid")).toBe(
      "2026-01-15T08:00:00.000Z"
    );
    expect(
      composeLocalDateTime("2026-01-15", "09:00", "America/New_York")
    ).toBe("2026-01-15T14:00:00.000Z");
  });

  it.each([
    ["2026-02-30", "18:30"],
    ["2026-08-24", "25:00"],
    ["24/08/2026", "18:30"],
    ["2026-08-24", ""]
  ])("rejects invalid local input %s %s", (date, time) => {
    expect(composeLocalDateTime(date, time, "Europe/Madrid")).toBeNull();
  });

  it("rejects invalid timezones and skipped DST wall times", () => {
    expect(composeLocalDateTime("2026-08-24", "18:30", "Not/AZone")).toBeNull();
    expect(
      composeLocalDateTime("2026-03-29", "02:30", "Europe/Madrid")
    ).toBeNull();
  });

  it("handles UTC events, DST overlap and midnight crossing deterministically", () => {
    expect(composeLocalDateTime("2026-01-15", "09:00", "UTC")).toBe(
      "2026-01-15T09:00:00.000Z"
    );
    expect(composeLocalDateTime("2026-10-25", "02:30", "Europe/Madrid")).toBe(
      "2026-10-25T01:30:00.000Z"
    );
    expect(composeLocalDateTime("2027-01-01", "00:15", "Europe/Madrid")).toBe(
      "2026-12-31T23:15:00.000Z"
    );
  });

  it("blocks edits until encrypted draft hydration completes", () => {
    const earlyEdit = updateHydratedDraft(
      emptyClientTransferDraft,
      (draft) => ({
        ...draft,
        passengerReference: "typed-too-early"
      }),
      false
    );
    expect(earlyEdit.passengerReference).toBe("");

    const hydratedEdit = updateHydratedDraft(
      { ...emptyClientTransferDraft, passengerReference: "stored" },
      (draft) => ({ ...draft, notes: "kept after hydration" }),
      true
    );
    expect(hydratedEdit).toMatchObject({
      notes: "kept after hydration",
      passengerReference: "stored"
    });
  });
});
