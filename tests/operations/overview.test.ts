import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("operations overview", () => {
  it("keeps the coordinator operations board as a decoupled route", () => {
    const page = readProjectFile(
      "app/(coordinator)/coordinator/operations/page.tsx"
    );
    const component = readProjectFile(
      "src/features/operations/components/operations-overview.tsx"
    );

    expect(page).toContain("getCoordinatorIncidentsContext");
    expect(page).toContain("OperationsOverview");
    expect(component).toContain("operations.boardTitle");
    expect(component).toContain("operations.searchOperation");
    expect(component).toContain("operations.capacityReview");
    expect(component).toContain("/coordinator/live-map");
    expect(component).toContain("/coordinator/transfers/${transfer.id}");
  });

  it("limits Operations to active, pending and attention filters", () => {
    const component = readProjectFile(
      "src/features/operations/components/operations-overview.tsx"
    );

    expect(component).toContain(
      'type StatusFilter = "active" | "attention" | "pending"'
    );
    expect(component).toContain('value: "active"');
    expect(component).toContain('value: "pending"');
    expect(component).toContain('value: "attention"');
    expect(component).not.toContain('value: "completed"');
    expect(component).not.toContain('value: "all"');
  });

  it("adds map surfaces for driver details and locations", () => {
    const mapPanel = readProjectFile(
      "src/features/operations/components/location-map-panel.tsx"
    );
    const mapInteractions = readProjectFile(
      "src/features/operations/map-interactions.ts"
    );
    const globalStyles = readProjectFile("app/globals.css");

    expect(
      readProjectFile(
        "app/(coordinator)/coordinator/drivers/[driverId]/page.tsx"
      )
    ).toContain("DriverLocationMap");
    expect(
      readProjectFile("app/(coordinator)/coordinator/locations/page.tsx")
    ).toContain("EventLocationsMap");
    expect(mapPanel).toContain("getTileLayers");
    expect(mapPanel).toContain("buildTileUrl");
    expect(mapPanel).toContain('data-map-interactive-surface="true"');
    expect(mapPanel).toContain("onPointerDown={onPointerDown}");
    expect(mapPanel).toContain("onPointerMove={onPointerMove}");
    expect(mapPanel).toContain("MAP_INTERACTION_SURFACE_CLASS");
    expect(mapPanel).toContain("installMapGestureCapture");
    expect(mapPanel).toContain("getWheelZoomStep");
    expect(mapPanel).toContain("getPinchZoomLevel");
    expect(globalStyles).toContain(".veyro-map-interaction-surface");
    expect(globalStyles).toContain("overscroll-behavior: contain");
    expect(globalStyles).toContain("touch-action: none");
    expect(globalStyles.match(/overscroll-behavior/g)).toHaveLength(1);
    expect(globalStyles.match(/touch-action/g)).toHaveLength(1);
    expect(mapInteractions).toContain(
      'node.addEventListener("wheel", handleWheel, listenerOptions)'
    );
    expect(mapInteractions).toContain("passive: false");
    expect(mapInteractions).not.toContain('window.addEventListener("wheel"');
    expect(mapInteractions).not.toContain('document.addEventListener("wheel"');
    expect(mapPanel).toContain(
      "setZoom((current) => Math.min(18, current + 1))"
    );
    expect(mapPanel).toContain(
      "setZoom((current) => Math.max(3, current - 1))"
    );
    expect(mapPanel).toContain("worldPixelsToLatLng");
    expect(mapPanel).toContain("h-[clamp(320px,45vh,520px)]");
    expect(mapPanel).toContain("overflow-visible lg:grid-cols");
    expect(mapPanel).toContain(
      "h-fit min-w-0 lg:sticky lg:top-24 lg:self-start"
    );
    expect(mapPanel).toContain('data-location-browsing-section="true"');
    expect(mapPanel).toContain('data-location-sticky-map="true"');
    expect(mapPanel).toContain(
      "lg:grid-cols-[minmax(260px,0.92fr)_minmax(360px,1.08fr)]"
    );
    expect(mapPanel).toContain(
      "xl:grid-cols-[minmax(0,0.92fr)_minmax(420px,1.08fr)]"
    );
    expect(mapPanel).toContain("lg:grid-cols-1");
    expect(mapPanel).toContain("aria-pressed={isSelected}");
    expect(mapPanel).toContain("setCenter({");
    expect(
      readProjectFile("app/(coordinator)/coordinator/locations/page.tsx")
    ).toContain('id="create-location"');
  });
});
