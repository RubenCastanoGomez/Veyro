import { composeLocalDateTime } from "./client-request-draft";

describe("Client request date and time", () => {
  it("builds a valid local ISO instant", () => {
    expect(composeLocalDateTime("2026-08-24", "18:30")).toMatch(
      /^2026-08-24T\d{2}:30:00\.000Z$/
    );
  });

  it.each([
    ["2026-02-30", "18:30"],
    ["2026-08-24", "25:00"],
    ["24/08/2026", "18:30"],
    ["2026-08-24", ""]
  ])("rejects invalid local input %s %s", (date, time) => {
    expect(composeLocalDateTime(date, time)).toBeNull();
  });
});
