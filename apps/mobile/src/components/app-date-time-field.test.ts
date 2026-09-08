import { formatPickerValue, parsePickerValue } from "./app-date-time-field";

describe("native date/time field values", () => {
  it("round-trips date and time values without creating an API instant", () => {
    const date = new Date(2026, 8, 1, 12, 0, 0, 0);
    const time = new Date(2026, 8, 1, 18, 35, 0, 0);
    expect(formatPickerValue(date, "date")).toBe("2026-09-01");
    expect(formatPickerValue(time, "time")).toBe("18:35");
    expect(
      formatPickerValue(parsePickerValue("2026-09-01", "date"), "date")
    ).toBe("2026-09-01");
    expect(formatPickerValue(parsePickerValue("18:35", "time"), "time")).toBe(
      "18:35"
    );
  });
});
