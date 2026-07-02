import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readRouteLayout(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("protected route layouts", () => {
  it("guards private role groups server-side", () => {
    expect(readRouteLayout("app/(client)/client/layout.tsx")).toContain(
      'requireRole(["client"])'
    );
    expect(readRouteLayout("app/(driver)/driver/layout.tsx")).toContain(
      'requireRole(["driver"])'
    );
    expect(
      readRouteLayout("app/(coordinator)/coordinator/layout.tsx")
    ).toContain('requireRole(["coordinator"])');
  });
});
