import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("role sidebar", () => {
  it("reads persisted collapse state through a hydration-safe store", () => {
    const shell = readProjectFile("src/components/layout/role-shell.tsx");

    expect(shell).toContain("useSyncExternalStore(");
    expect(shell).toContain("getSidebarPreferenceSnapshot");
    expect(shell).toContain("getSidebarPreferenceServerSnapshot");
    expect(shell).toContain("sidebarPreferenceEvent");
    expect(shell).not.toContain(
      'useState(\n    () =>\n      typeof window !== "undefined"'
    );
  });

  it("keeps account controls out of the sidebar and exposes them in the top toolbar", () => {
    const shell = readProjectFile("src/components/layout/role-shell.tsx");
    const roleNav = readProjectFile("src/components/layout/role-nav.tsx");
    const switcher = readProjectFile("src/i18n/client.tsx");

    expect(shell).toContain("accountToolbar");
    expect(shell).toContain('LanguageSwitcher className="shrink-0" compact');
    expect(shell).toContain('ThemeToggle className="shrink-0" compact');
    expect(shell).toContain("signOutAction");
    expect(shell).toContain('import { createPortal } from "react-dom";');
    expect(shell).toContain("const desktopSidebar = (");
    expect(shell).toContain('data-testid="desktop-sidebar"');
    expect(shell).toContain(
      "{isMounted ? createPortal(desktopSidebar, document.body) : null}"
    );
    const sidebarIndex = shell.indexOf("!fixed left-4 top-4 z-40");
    const mainOffsetIndex = shell.indexOf(
      'isCollapsed ? "lg:pl-[128px]" : "lg:pl-[288px]"'
    );

    expect(sidebarIndex).toBeGreaterThan(-1);
    expect(mainOffsetIndex).toBeGreaterThan(-1);
    expect(sidebarIndex).toBeLessThan(mainOffsetIndex);
    expect(shell).toContain("h-fit");
    expect(shell).toContain("max-h-[calc(100dvh-2rem)]");
    expect(shell).toContain("overflow-y-auto p-4");
    expect(shell).toContain('isCollapsed ? "lg:pl-[128px]" : "lg:pl-[288px]"');
    expect(shell).toContain("mx-auto min-w-0 max-w-[1720px]");
    expect(shell).toContain('className="app-shell-bg min-h-screen text-ink"');
    expect(shell).toContain("roles.expandSidebar");
    expect(shell).toContain("roles.collapseSidebar");
    expect(shell).toContain('data-testid="role-topbar"');
    expect(shell).toContain('data-testid="mobile-event-switcher"');
    expect(shell).toContain('"active-event-select-mobile"');
    expect(shell).toContain("min-h-[60px]");
    expect(shell).toContain("!absolute bottom-3 left-3 top-3");
    expect(shell).not.toContain(
      'className="fixed left-3 top-3 z-40 lg:hidden"'
    );
    expect(shell).not.toContain("sticky top-4 hidden h-fit");
    expect(shell).not.toContain("className={`fixed left-4");
    expect(shell).not.toContain("fixed left-6 top-5");
    expect(shell).not.toContain("createPortal(desktopSidebar, window");
    expect(shell).not.toContain("app-shell-bg min-h-screen overflow-x-hidden");
    expect(shell).not.toContain("hidden h-[calc(100dvh-2rem)]");
    expect(shell).not.toContain("max-h-[calc(100vh-2rem)]");
    expect(shell).not.toContain("max-h-[calc(100dvh-2.5rem)]");
    expect(shell).not.toContain("translate-x");
    expect(shell).not.toContain("mt-6 min-h-0 flex-1");
    expect(shell).not.toContain("compact={isCollapsed}");
    expect(shell).not.toContain("mt-auto grid gap-3");
    expect(shell).not.toContain("ShieldCheck");
    expect(roleNav).toContain(
      'variant === "rail" && "scrollbar-soft grid gap-1 overflow-y-auto p-1"'
    );
    expect(roleNav).toContain('variant !== "rail" && "interactive-lift"');
    expect(roleNav).not.toContain(
      'variant === "rail" && "scrollbar-soft grid gap-1 overflow-y-auto pr-1"'
    );
    expect(switcher).toContain("h-11 w-11");
  });
});
