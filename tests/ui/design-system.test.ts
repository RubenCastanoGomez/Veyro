import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("visual design system", () => {
  it("defines the approved Veyro brand tokens separately from status colors", () => {
    const css = readProjectFile("app/globals.css");

    expect(css).toContain("--color-brand: 10 35 66");
    expect(css).toContain("--color-brand-deep: 4 22 43");
    expect(css).toContain("--color-brand-foreground: 247 244 236");
    expect(css).toContain("--color-accent: 47 127 217");
    expect(css).toContain("--color-success");
    expect(css).toContain("--color-warning");
    expect(css).toContain("--color-danger");
  });

  it("defines liquid glass materials with accessible fallbacks", () => {
    const css = readProjectFile("app/globals.css");

    expect(css).toContain("--glass-blur");
    expect(css).toContain(".material-glass-regular");
    expect(css).toContain(".material-elevated");
    expect(css).toContain("@supports not");
    expect(css).toContain("prefers-reduced-motion");
  });

  it("keeps role navigation responsive across desktop and mobile", () => {
    const roleShell = readProjectFile("src/components/layout/role-shell.tsx");
    const roleNav = readProjectFile("src/components/layout/role-nav.tsx");

    expect(roleShell).toContain('variant="rail"');
    expect(roleShell).toContain('variant="mobile"');
    expect(roleShell).toContain("veyro-sidebar-collapsed");
    expect(roleShell).toContain("isMobileOpen");
    expect(roleNav).toContain('variant === "rail"');
    expect(roleNav).toContain('variant === "mobile"');
    expect(roleNav).toContain("collapsed");
  });

  it("links operational metric cards and detail cards to actionable views", () => {
    const dashboard = readProjectFile(
      "app/(coordinator)/coordinator/dashboard/page.tsx"
    );
    const locationsMap = readProjectFile(
      "src/features/operations/components/location-map-panel.tsx"
    );
    const vehicles = readProjectFile(
      "app/(coordinator)/coordinator/vehicles/page.tsx"
    );

    expect(dashboard).toContain("/coordinator/transfers?status=active");
    expect(dashboard).toContain("/coordinator/drivers?status=available");
    expect(dashboard).toContain("/coordinator/incidents?status=open");
    expect(locationsMap).toContain("/coordinator/locations/${location.id}");
    expect(vehicles).toContain("/coordinator/vehicles/${vehicle.id}");
  });

  it("lets the client dashboard use the full authenticated content width", () => {
    const clientDashboard = readProjectFile(
      "app/(client)/client/dashboard/page.tsx"
    );
    const coordinatorDashboard = readProjectFile(
      "app/(coordinator)/coordinator/dashboard/page.tsx"
    );
    const driverDashboard = readProjectFile(
      "app/(driver)/driver/dashboard/page.tsx"
    );

    expect(clientDashboard).toContain(
      'className="grid w-full min-w-0 max-w-none gap-5"'
    );
    expect(clientDashboard).not.toContain("mx-auto grid max-w-5xl");
    expect(clientDashboard).not.toContain("max-w-5xl");
    expect(clientDashboard).not.toContain("place-items-center");
    expect(coordinatorDashboard).toContain("CoordinatorDashboardPage");
    expect(driverDashboard).toContain("DriverDashboardPage");
  });

  it("lets the driver dashboard use the full authenticated content width", () => {
    const driverDashboard = readProjectFile(
      "app/(driver)/driver/dashboard/page.tsx"
    );
    const clientDashboard = readProjectFile(
      "app/(client)/client/dashboard/page.tsx"
    );
    const coordinatorDashboard = readProjectFile(
      "app/(coordinator)/coordinator/dashboard/page.tsx"
    );

    expect(driverDashboard).toContain(
      'className="grid w-full min-w-0 max-w-none gap-5"'
    );
    expect(driverDashboard).not.toContain("mx-auto grid max-w-5xl");
    expect(driverDashboard).not.toContain("max-w-5xl");
    expect(driverDashboard).not.toContain("place-items-center");
    expect(clientDashboard).toContain(
      'className="grid w-full min-w-0 max-w-none gap-5"'
    );
    expect(coordinatorDashboard).toContain("CoordinatorDashboardPage");
  });
});
