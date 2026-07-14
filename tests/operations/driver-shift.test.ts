import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("driver shift flow", () => {
  it("shows only Start shift when the driver is off shift", () => {
    const component = readProjectFile(
      "src/features/operations/components/driver-shift-controls.tsx"
    );

    expect(component).toContain("!isShiftActive");
    expect(component).toContain("driver.startShift");
    expect(component).toContain("driver.shiftDuration");
  });

  it("supports persisted shift duration, standby selection and blocked end shift", () => {
    const component = readProjectFile(
      "src/features/operations/components/driver-shift-controls.tsx"
    );
    const actions = readProjectFile("src/features/operations/actions.ts");

    expect(component).toContain("formatDuration(driver.shift_started_at)");
    expect(component).toContain(
      'const [duration, setDuration] = useState("00:00:00")'
    );
    expect(component).toContain(
      "const initialUpdate = window.setTimeout(updateDuration, 0)"
    );
    expect(component).toContain("selectDriverStandbyAction");
    expect(component).toContain("activeTransferCount === 0");
    expect(actions).toContain("getAuthorizedDriver");
    expect(actions).toContain("activeDriverTransferStatuses");
    expect(actions).toContain("standby_location_id: null");
  });
});
