import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("responsive role operations", () => {
  it("uses one aligned role toolbar and a separate mobile event row", () => {
    const shell = readProjectFile("src/components/layout/role-shell.tsx");

    expect(shell).toContain('data-testid="role-topbar"');
    expect(shell).toContain("min-h-[60px]");
    expect(shell).toContain("items-center gap-2");
    expect(shell).toContain('data-testid="mobile-event-switcher"');
    expect(shell).toContain('"active-event-select-mobile"');
    expect(shell).toContain("w-full min-w-0");
    expect(shell).toContain("lg:hidden");
  });

  it("separates map type and map action controls without wrapping them", () => {
    const map = readProjectFile(
      "src/features/operations/components/live-map-view.tsx"
    );

    expect(map).toContain('data-testid="map-type-controls"');
    expect(map).toContain('data-testid="map-action-controls"');
    expect(map).toContain("overflow-x-auto");
    expect(map).toContain('className="shrink-0"');
    expect(map).not.toContain(
      "flex min-w-0 flex-1 flex-wrap items-center justify-center"
    );
  });

  it("renders actionable transfer cards below desktop width", () => {
    const list = readProjectFile(
      "app/(coordinator)/coordinator/transfers/page.tsx"
    );
    const detail = readProjectFile(
      "app/(coordinator)/coordinator/transfers/[transferId]/page.tsx"
    );

    expect(list).toContain('data-testid="mobile-transfer-list"');
    expect(list).toContain("grid gap-3 xl:hidden");
    expect(list).toContain("table-surface hidden overflow-x-auto xl:block");
    expect(list).toContain('t("common.details")');
    expect(list).toContain('t("assignment.assignTransfer")');
    expect(list).toContain('transfer.status === "needs_attention"');
    expect(list).toContain('t("transfer.reject")');
    expect(detail).toContain('id="assignment"');
    expect(detail).toContain('id="reject-transfer"');
  });
});
