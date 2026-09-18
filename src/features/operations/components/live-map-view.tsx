"use client";

/* eslint-disable @next/next/no-img-element */

import {
  CarFront,
  Crosshair,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  X
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { AlertPanel } from "@/components/ui/alert-panel";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/client";
import { statusLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils/cn";
import type {
  DriverStatus,
  TransferStatus,
  VehicleStatus
} from "@/types/domain";

import {
  filterLiveMapDrivers,
  type LiveMapModel,
  type MapTone
} from "../live-map";
import type { LiveDriverRoute } from "../live-route-shared";
import {
  buildTileUrl,
  estimateBoundsZoom,
  getBoundsCenter,
  getTileLayers,
  liveMapTypeOptions,
  projectToWorldPixels,
  worldPixelsToLatLng,
  worldPixelsToTile,
  type LiveMapType,
  type MapProviderStatus
} from "../map-provider";
import {
  MAP_INTERACTION_SURFACE_CLASS,
  clampMapZoom,
  createMapWheelZoomState,
  getPinchZoomLevel,
  getWheelZoomStep,
  installMapGestureCapture
} from "../map-interactions";

type LiveMapViewProps = {
  model: LiveMapModel;
  providerStatus: MapProviderStatus;
};

type DragState = {
  centerWorldX: number;
  centerWorldY: number;
  pointerId: number;
  startX: number;
  startY: number;
};

type PinchState = {
  distance: number;
  zoom: number;
};

const markerClassName: Record<MapTone, string> = {
  danger: "border-red-200 bg-red-600 text-white",
  info: "border-blue-200 bg-blue-600 text-white",
  neutral: "border-line bg-panel text-ink",
  ok: "border-emerald-200 bg-success text-white",
  warning: "border-amber-200 bg-warning text-white"
};

const filterableStatuses: DriverStatus[] = [
  "available",
  "standby",
  "reserved",
  "en_route_to_pickup",
  "waiting",
  "transporting",
  "incident",
  "offline"
];

const filterableVehicleStatuses: (VehicleStatus | "unassigned")[] = [
  "available",
  "assigned",
  "in_service",
  "maintenance",
  "out_of_service",
  "unassigned"
];

const filterableTransferStatuses: (TransferStatus | "none")[] = [
  "requested",
  "assigning",
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress",
  "needs_attention",
  "none"
];

type MapPanel = "details" | "drivers" | "filters" | null;

type LiveRouteViewState = {
  cacheKey: string | null;
  route: LiveDriverRoute | null;
  status: "idle" | "loading" | "ready" | "unavailable";
};

function uniquePoints(model: LiveMapModel) {
  return [
    ...model.drivers
      .filter(
        (driver) =>
          driver.lastKnownLatitude !== null &&
          driver.lastKnownLongitude !== null
      )
      .map((driver) => ({
        latitude: driver.lastKnownLatitude ?? 0,
        longitude: driver.lastKnownLongitude ?? 0
      })),
    ...model.locationMarkers.map((marker) => ({
      latitude: marker.latitude,
      longitude: marker.longitude
    }))
  ];
}

function getLocalizedMapTypeLabel(
  type: LiveMapType,
  t: ReturnType<typeof useT>
) {
  const labels: Record<LiveMapType, string> = {
    hybrid: "Hybrid",
    satellite: "Satellite",
    standard: "Map",
    terrain: "Terrain"
  };

  return t(`map.type.${type}`) === `map.type.${type}`
    ? labels[type]
    : t(`map.type.${type}`);
}

export function LiveMapView({ model, providerStatus }: LiveMapViewProps) {
  const t = useT();
  const points = useMemo(() => uniquePoints(model), [model]);
  const initialCenter = useMemo(() => getBoundsCenter(points), [points]);
  const initialZoom = useMemo(() => estimateBoundsZoom(points), [points]);
  const [center, setCenter] = useState(initialCenter);
  const [zoom, setZoom] = useState(initialZoom);
  const [mapType, setMapType] = useState<LiveMapType>("standard");
  const [showLocations, setShowLocations] = useState(true);
  const [enabledStatuses, setEnabledStatuses] = useState<Set<DriverStatus>>(
    () => new Set(filterableStatuses)
  );
  const [enabledVehicleStatuses, setEnabledVehicleStatuses] = useState<
    Set<VehicleStatus | "unassigned">
  >(() => new Set(filterableVehicleStatuses));
  const [enabledTransferStatuses, setEnabledTransferStatuses] = useState<
    Set<TransferStatus | "none">
  >(() => new Set(filterableTransferStatuses));
  const [activePanel, setActivePanel] = useState<MapPanel>(null);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [liveRouteState, setLiveRouteState] = useState<LiveRouteViewState>({
    cacheKey: null,
    route: null,
    status: "idle"
  });
  const [size, setSize] = useState({ height: 520, width: 900 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const wheelZoomRef = useRef(createMapWheelZoomState());
  const gestureZoomRef = useRef(zoom);
  const liveRouteCacheRef = useRef(new Map<string, LiveDriverRoute>());
  const lastFittedRouteRef = useRef<string | null>(null);
  const zoomRef = useRef(zoom);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    const node = containerRef.current;

    if (!node) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) {
        return;
      }

      setSize({
        height: Math.max(360, entry.contentRect.height),
        width: Math.max(320, entry.contentRect.width)
      });
    });

    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = containerRef.current;

    if (!node) {
      return;
    }

    return installMapGestureCapture(node, {
      onGestureChange(scale) {
        if (pointersRef.current.size >= 2) {
          return;
        }

        setZoom(
          getPinchZoomLevel({
            currentDistance: scale,
            initialDistance: 1,
            initialZoom: gestureZoomRef.current
          })
        );
      },
      onGestureEnd() {
        gestureZoomRef.current = zoomRef.current;
      },
      onGestureStart() {
        gestureZoomRef.current = zoomRef.current;
      },
      onWheel(event) {
        const zoomStep = getWheelZoomStep(wheelZoomRef.current, {
          ctrlKey: event.ctrlKey,
          deltaMode: event.deltaMode,
          deltaY: event.deltaY,
          timeStamp: event.timeStamp
        });

        if (zoomStep !== 0) {
          setZoom((current) => clampMapZoom(current + zoomStep));
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!activePanel) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setActivePanel(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activePanel]);

  const visibleDrivers = useMemo(() => {
    return filterLiveMapDrivers(model.drivers, {
      statuses: enabledStatuses,
      transferStatuses: enabledTransferStatuses,
      vehicleStatuses: enabledVehicleStatuses
    });
  }, [
    enabledStatuses,
    enabledTransferStatuses,
    enabledVehicleStatuses,
    model.drivers
  ]);
  const mapTypeOptions = useMemo(
    () =>
      liveMapTypeOptions
        .filter(
          (option) =>
            providerStatus.status === "ready" &&
            providerStatus.mapTypes.includes(option.value)
        )
        .map((option) => ({
          label: getLocalizedMapTypeLabel(option.value, t),
          value: option.value
        })),
    [providerStatus, t]
  );

  const visibleDriverIds = useMemo(
    () => new Set(visibleDrivers.map((driver) => driver.id)),
    [visibleDrivers]
  );
  const selectedDriver =
    visibleDrivers.find((driver) => driver.id === selectedDriverId) ?? null;
  const selectedTransfer = selectedDriver?.activeTransferId
    ? (model.activeTransfers.find(
        (transfer) => transfer.id === selectedDriver.activeTransferId
      ) ?? null)
    : null;
  const centerWorld = projectToWorldPixels({
    latitude: center.latitude,
    longitude: center.longitude,
    zoom
  });

  const viewport = {
    left: centerWorld.x - size.width / 2,
    top: centerWorld.y - size.height / 2
  };

  function toScreen(point: { latitude: number; longitude: number }) {
    const world = projectToWorldPixels({
      latitude: point.latitude,
      longitude: point.longitude,
      zoom
    });

    return {
      x: world.x - viewport.left,
      y: world.y - viewport.top
    };
  }

  const driverMarkers = model.driverMarkers.filter((marker) =>
    visibleDriverIds.has(marker.id.replace("driver-", ""))
  );
  const locationMarkers = showLocations ? model.locationMarkers : [];
  const layers = getTileLayers(mapType);
  const tileRange = useMemo(() => {
    const startX = worldPixelsToTile(viewport.left) - 1;
    const endX = worldPixelsToTile(viewport.left + size.width) + 1;
    const startY = worldPixelsToTile(viewport.top) - 1;
    const endY = worldPixelsToTile(viewport.top + size.height) + 1;
    const maxTile = 2 ** zoom;
    const tiles: {
      left: number;
      x: number;
      y: number;
      z: number;
      top: number;
    }[] = [];

    for (let x = startX; x <= endX; x += 1) {
      for (let y = startY; y <= endY; y += 1) {
        if (y < 0 || y >= maxTile) {
          continue;
        }

        const wrappedX = ((x % maxTile) + maxTile) % maxTile;

        tiles.push({
          left: x * 256 - viewport.left,
          top: y * 256 - viewport.top,
          x: wrappedX,
          y,
          z: zoom
        });
      }
    }

    return tiles;
  }, [size.height, size.width, viewport.left, viewport.top, zoom]);
  const selectedRouteCacheKey =
    selectedDriver &&
    selectedTransfer &&
    selectedDriver.lastKnownLatitude !== null &&
    selectedDriver.lastKnownLongitude !== null
      ? [
          selectedDriver.id,
          selectedTransfer.id,
          selectedTransfer.status,
          selectedDriver.lastKnownLatitude.toFixed(4),
          selectedDriver.lastKnownLongitude.toFixed(4)
        ].join(":")
      : null;
  const activeRoute =
    selectedRouteCacheKey && liveRouteState.cacheKey === selectedRouteCacheKey
      ? liveRouteState.route
      : null;
  const visibleRouteStatus = !selectedTransfer
    ? "idle"
    : !selectedRouteCacheKey
      ? "unavailable"
      : liveRouteState.cacheKey === selectedRouteCacheKey
        ? liveRouteState.status
        : "loading";
  const routePolyline = activeRoute?.points
    .map((point) => {
      const position = toScreen(point);
      return `${position.x.toFixed(2)},${position.y.toFixed(2)}`;
    })
    .join(" ");

  useEffect(() => {
    if (!selectedRouteCacheKey || !selectedDriverId || !selectedTransfer) {
      return;
    }

    const cached = liveRouteCacheRef.current.get(selectedRouteCacheKey);
    let cancelled = false;

    if (cached) {
      queueMicrotask(() => {
        if (!cancelled) {
          setLiveRouteState({
            cacheKey: selectedRouteCacheKey,
            route: cached,
            status: "ready"
          });
        }
      });
      return () => {
        cancelled = true;
      };
    }

    const controller = new AbortController();
    const searchParams = new URLSearchParams({
      driverId: selectedDriverId,
      transferId: selectedTransfer.id
    });

    void fetch(`/api/routing/driver-route?${searchParams}`, {
      cache: "no-store",
      signal: controller.signal
    })
      .then(async (response) => {
        const payload = (await response.json()) as {
          route?: LiveDriverRoute;
        };

        if (
          !response.ok ||
          !payload.route ||
          payload.route.driverId !== selectedDriverId ||
          payload.route.transferId !== selectedTransfer.id
        ) {
          throw new Error("live_route_unavailable");
        }

        if (!cancelled) {
          if (liveRouteCacheRef.current.size >= 50) {
            const oldestKey = liveRouteCacheRef.current.keys().next().value;

            if (oldestKey) {
              liveRouteCacheRef.current.delete(oldestKey);
            }
          }

          liveRouteCacheRef.current.set(selectedRouteCacheKey, payload.route);
          setLiveRouteState({
            cacheKey: selectedRouteCacheKey,
            route: payload.route,
            status: "ready"
          });
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }

        if (!cancelled) {
          setLiveRouteState({
            cacheKey: selectedRouteCacheKey,
            route: null,
            status: "unavailable"
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [selectedDriverId, selectedRouteCacheKey, selectedTransfer]);

  useEffect(() => {
    if (!activeRoute || !selectedDriverId || !selectedTransfer) {
      return;
    }

    const routeIdentity = `${selectedDriverId}:${selectedTransfer.id}`;

    if (lastFittedRouteRef.current === routeIdentity) {
      return;
    }

    lastFittedRouteRef.current = routeIdentity;
    setCenter(getBoundsCenter(activeRoute.points));
    setZoom(estimateBoundsZoom(activeRoute.points));
  }, [activeRoute, selectedDriverId, selectedTransfer]);

  function recenterAll() {
    const nextPoints = uniquePoints(model);
    setCenter(getBoundsCenter(nextPoints));
    setZoom(estimateBoundsZoom(nextPoints));
  }

  function fitDrivers() {
    const driverPoints = visibleDrivers
      .filter(
        (driver) =>
          driver.lastKnownLatitude !== null &&
          driver.lastKnownLongitude !== null
      )
      .map((driver) => ({
        latitude: driver.lastKnownLatitude ?? 0,
        longitude: driver.lastKnownLongitude ?? 0
      }));

    setCenter(getBoundsCenter(driverPoints));
    setZoom(estimateBoundsZoom(driverPoints));
  }

  function selectDriver(driverId: string) {
    if (selectedDriverId === driverId) {
      setSelectedDriverId(null);
      setActivePanel(null);
      lastFittedRouteRef.current = null;
      return;
    }

    const driver = model.drivers.find((item) => item.id === driverId);

    if (!driver) {
      return;
    }

    setSelectedDriverId(driver.id);
    setActivePanel("details");
    lastFittedRouteRef.current = null;

    if (
      driver.lastKnownLatitude !== null &&
      driver.lastKnownLongitude !== null
    ) {
      setCenter({
        latitude: driver.lastKnownLatitude,
        longitude: driver.lastKnownLongitude
      });
      setZoom(14);
    }
  }

  function toggleStatus(status: DriverStatus) {
    setEnabledStatuses((current) => {
      const next = new Set(current);

      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }

      return next;
    });
  }

  function toggleVehicleStatus(status: VehicleStatus | "unassigned") {
    setEnabledVehicleStatuses((current) => {
      const next = new Set(current);

      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }

      return next;
    });
  }

  function toggleTransferStatus(status: TransferStatus | "none") {
    setEnabledTransferStatuses((current) => {
      const next = new Set(current);

      if (next.has(status)) {
        next.delete(status);
      } else {
        next.add(status);
      }

      return next;
    });
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY
    });

    if (pointersRef.current.size === 2) {
      const distance = pointerDistance();

      pinchRef.current = distance ? { distance, zoom } : null;
      dragRef.current = null;
      return;
    }

    dragRef.current = {
      centerWorldX: centerWorld.x,
      centerWorldY: centerWorld.y,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY
    };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY
      });
    }

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const distance = pointerDistance();

      if (distance) {
        setZoom(
          getPinchZoomLevel({
            currentDistance: distance,
            initialDistance: pinchRef.current.distance,
            initialZoom: pinchRef.current.zoom
          })
        );
      }

      return;
    }

    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    const nextWorld = {
      x: drag.centerWorldX - (event.clientX - drag.startX),
      y: drag.centerWorldY - (event.clientY - drag.startY),
      zoom
    };

    setCenter(worldPixelsToLatLng(nextWorld));
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(event.pointerId);

    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }

    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
    }
  }

  function pointerDistance() {
    const points = Array.from(pointersRef.current.values());

    if (points.length < 2 || !points[0] || !points[1]) {
      return null;
    }

    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  if (providerStatus.status === "missing_provider") {
    return (
      <AlertPanel title={t("map.providerMissing")} tone="warning">
        {t("map.providerMissingBody")}
      </AlertPanel>
    );
  }

  return (
    <div className="grid gap-4">
      <section className="material-elevated overflow-hidden rounded-[32px]">
        <div
          ref={containerRef}
          aria-label="Coordinator live map"
          className={`${MAP_INTERACTION_SURFACE_CLASS} relative h-[620px] select-none overflow-hidden bg-surface`}
          role="application"
          tabIndex={0}
          onPointerCancel={onPointerUp}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
        >
          <div className="pointer-events-none absolute inset-x-3 top-3 z-30 grid gap-2 lg:inset-x-4 lg:top-4">
            <div
              className="pointer-events-auto liquid-edge min-w-0 overflow-x-auto rounded-[22px] border border-white/50 bg-panel/92 p-1.5 shadow-floating backdrop-blur-2xl backdrop-saturate-150"
              data-testid="map-type-controls"
              onPointerDown={(event) => event.stopPropagation()}
            >
              <SegmentedControl
                aria-label={t("map.mapType")}
                className="min-w-max"
                name="map-type"
                options={mapTypeOptions}
                value={mapType}
                onChange={(value) => setMapType(value as LiveMapType)}
              />
            </div>

            <div className="flex min-w-0 items-center gap-2">
              <div
                className="pointer-events-auto liquid-edge flex min-w-0 flex-1 items-center gap-2 overflow-x-auto rounded-[22px] border border-white/50 bg-panel/92 p-2 shadow-floating backdrop-blur-2xl backdrop-saturate-150"
                data-testid="map-action-controls"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Button
                  className="shrink-0"
                  size="sm"
                  variant="glass"
                  onClick={recenterAll}
                >
                  <Crosshair className="h-4 w-4" aria-hidden="true" />
                  {t("map.recenter")}
                </Button>
                <Button
                  className="shrink-0"
                  size="sm"
                  variant="glass"
                  onClick={fitDrivers}
                >
                  <LocateFixed className="h-4 w-4" aria-hidden="true" />
                  {t("map.fitDrivers")}
                </Button>
                <Button
                  className="shrink-0"
                  size="sm"
                  variant={activePanel === "filters" ? "primary" : "glass"}
                  onClick={() =>
                    setActivePanel((current) =>
                      current === "filters" ? null : "filters"
                    )
                  }
                >
                  {t("map.filters")}
                </Button>
                <Button
                  className="shrink-0"
                  size="sm"
                  variant={activePanel === "drivers" ? "primary" : "glass"}
                  onClick={() =>
                    setActivePanel((current) =>
                      current === "drivers" ? null : "drivers"
                    )
                  }
                >
                  {t("map.drivers")} ({visibleDrivers.length})
                </Button>
                <Button
                  className="shrink-0"
                  disabled={!selectedDriver}
                  size="sm"
                  variant={activePanel === "details" ? "primary" : "glass"}
                  onClick={() =>
                    setActivePanel((current) =>
                      current === "details" ? null : "details"
                    )
                  }
                >
                  {t("map.details")}
                </Button>
              </div>

              <div
                className="pointer-events-auto material-glass-subtle flex h-11 shrink-0 items-center rounded-2xl px-3 text-xs font-medium text-muted"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="ml-1 hidden sm:inline">
                  {t("map.realtimeActive")}
                </span>
              </div>
            </div>
          </div>

          {layers.map((layer) =>
            tileRange.map((tile) => (
              <img
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute h-64 w-64 select-none"
                draggable={false}
                key={`${layer.urlTemplate}-${tile.z}-${tile.x}-${tile.y}`}
                src={buildTileUrl(layer.urlTemplate, tile)}
                style={{
                  left: `${tile.left.toFixed(3)}px`,
                  opacity: layer.opacity ?? 1,
                  top: `${tile.top.toFixed(3)}px`
                }}
              />
            ))
          )}

          <div className="pointer-events-none absolute bottom-2 left-2 z-20 rounded bg-panel/85 px-2 py-1 text-[10px] text-muted shadow-sm">
            {[...new Set(layers.map((layer) => layer.attribution))].join(" · ")}
          </div>

          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            {routePolyline ? (
              <>
                <polyline
                  fill="none"
                  points={routePolyline}
                  stroke="rgb(var(--color-panel))"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity="0.9"
                  strokeWidth="9"
                />
                <polyline
                  fill="none"
                  points={routePolyline}
                  stroke="rgb(var(--color-action))"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="5"
                />
              </>
            ) : null}
          </svg>

          {locationMarkers.map((marker) => {
            const position = toScreen(marker);

            return (
              <button
                className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
                key={marker.id}
                style={{
                  left: `${position.x.toFixed(3)}px`,
                  top: `${position.y.toFixed(3)}px`
                }}
                type="button"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <span className="material-glass-regular flex h-9 w-9 items-center justify-center rounded-2xl text-muted">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-line/60 bg-panel/90 px-2 py-1 text-[11px] font-semibold text-ink shadow-soft backdrop-blur-xl">
                  {marker.label}
                </span>
              </button>
            );
          })}

          {driverMarkers.map((marker) => {
            const position = toScreen(marker);
            const driverId = marker.id.replace("driver-", "");
            const isSelected = selectedDriver?.id === driverId;

            return (
              <button
                className="absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
                key={marker.id}
                style={{
                  left: `${position.x.toFixed(3)}px`,
                  top: `${position.y.toFixed(3)}px`
                }}
                type="button"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => selectDriver(driverId)}
              >
                <span
                  className={cn(
                    "flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-glow transition-transform",
                    markerClassName[marker.tone],
                    isSelected && "scale-110 ring-4 ring-action/25"
                  )}
                >
                  <CarFront className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-line/60 bg-panel/95 px-2 py-1 text-[11px] font-semibold text-ink shadow-soft">
                  {marker.label}
                </span>
              </button>
            );
          })}

          {model.drivers.length === 0 ? (
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="glass-surface-strong max-w-sm rounded-glass p-5">
                <StatusPill tone="warning">{t("map.noDrivers")}</StatusPill>
                <p className="mt-3 text-sm leading-6 text-muted">
                  {t("map.noDriversBody")}
                </p>
              </div>
            </div>
          ) : null}

          <div className="absolute bottom-20 right-4 z-30 flex flex-col gap-2 sm:bottom-4">
            <Button
              aria-label={t("map.zoomIn")}
              size="icon"
              variant="glass"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => setZoom((current) => Math.min(18, current + 1))}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              aria-label={t("map.zoomOut")}
              size="icon"
              variant="glass"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => setZoom((current) => Math.max(3, current - 1))}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          {activePanel ? (
            <button
              aria-label={t("map.closePanel")}
              className="absolute inset-0 z-[35] cursor-default bg-transparent"
              type="button"
              onClick={() => setActivePanel(null)}
              onPointerDown={(event) => event.stopPropagation()}
            />
          ) : null}

          {activePanel ? (
            <div className="pointer-events-none absolute bottom-3 left-3 right-3 top-[132px] z-40 flex items-end justify-center overflow-hidden sm:top-[112px] md:bottom-4 md:left-4 md:right-4 md:items-start md:justify-start">
              <div
                aria-label={t("map.controlsPanel")}
                aria-modal="false"
                className="material-glass-prominent liquid-edge pointer-events-auto flex max-h-full min-h-0 w-full max-w-[390px] flex-col overflow-hidden rounded-glass p-4 shadow-floating"
                data-map-gesture-pass-through="true"
                role="dialog"
                onPointerDown={(event) => event.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-ink">
                      {activePanel === "filters"
                        ? t("map.filters")
                        : activePanel === "drivers"
                          ? t("map.drivers")
                          : t("map.driverDetails")}
                    </h3>
                    <p className="mt-1 text-xs font-medium text-muted">
                      {visibleDrivers.length} {t("map.drivers").toLowerCase()}
                    </p>
                  </div>
                  <Button
                    aria-label={t("map.closePanel")}
                    size="icon"
                    type="button"
                    variant="ghost"
                    onClick={() => setActivePanel(null)}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                {activePanel === "filters" ? (
                  <div className="scrollbar-soft mt-4 grid min-h-0 gap-4 overflow-y-auto pr-1">
                    <label className="flex items-center gap-2 rounded-2xl border border-line/70 bg-panel/60 px-3 py-2 text-sm font-medium text-ink">
                      <input
                        checked={showLocations}
                        className="h-4 w-4 accent-[rgb(var(--color-action))]"
                        type="checkbox"
                        onChange={(event) =>
                          setShowLocations(event.target.checked)
                        }
                      />
                      <span>{t("map.locations")}</span>
                    </label>
                    <div className="grid gap-2">
                      <p className="text-xs font-semibold uppercase tracking-normal text-muted">
                        {t("map.driverStatus")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {filterableStatuses.map((status) => (
                          <button
                            className={cn(
                              "focus-ring rounded-full border px-3 py-2 text-xs font-semibold transition-colors",
                              enabledStatuses.has(status)
                                ? "border-action/40 bg-action/12 text-action"
                                : "border-line/70 bg-panel/60 text-muted"
                            )}
                            key={status}
                            type="button"
                            onClick={() => toggleStatus(status)}
                          >
                            {statusLabel(t, status)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-2">
                      <p className="text-xs font-semibold uppercase tracking-normal text-muted">
                        {t("map.vehicleStatus")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {filterableVehicleStatuses.map((status) => (
                          <button
                            className={cn(
                              "focus-ring rounded-full border px-3 py-2 text-xs font-semibold transition-colors",
                              enabledVehicleStatuses.has(status)
                                ? "border-action/40 bg-action/12 text-action"
                                : "border-line/70 bg-panel/60 text-muted"
                            )}
                            key={status}
                            type="button"
                            onClick={() => toggleVehicleStatus(status)}
                          >
                            {statusLabel(t, status)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-2">
                      <p className="text-xs font-semibold uppercase tracking-normal text-muted">
                        {t("map.transferStatus")}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {filterableTransferStatuses.map((status) => (
                          <button
                            className={cn(
                              "focus-ring rounded-full border px-3 py-2 text-xs font-semibold transition-colors",
                              enabledTransferStatuses.has(status)
                                ? "border-action/40 bg-action/12 text-action"
                                : "border-line/70 bg-panel/60 text-muted"
                            )}
                            key={status}
                            type="button"
                            onClick={() => toggleTransferStatus(status)}
                          >
                            {statusLabel(t, status)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}

                {activePanel === "drivers" ? (
                  <div className="scrollbar-soft mt-4 grid min-h-0 gap-3 overflow-y-auto pr-1">
                    {visibleDrivers.map((driver) => (
                      <button
                        className={cn(
                          "interactive-lift rounded-panel border p-4 text-left shadow-soft transition-colors",
                          selectedDriver?.id === driver.id
                            ? "border-action/50 bg-action/10"
                            : "border-line/70 bg-panel/70"
                        )}
                        key={driver.id}
                        type="button"
                        onClick={() => selectDriver(driver.id)}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-semibold text-ink">
                            Driver {driver.userLabel}
                          </p>
                          <StatusPill tone={driver.tone}>
                            {statusLabel(t, driver.status)}
                          </StatusPill>
                        </div>
                        <p className="mt-2 text-sm text-muted">
                          {driver.vehicleLabel}
                        </p>
                        <p className="mt-1 text-xs font-medium text-muted">
                          {driver.nextDestinationName} · {t("operations.eta")}{" "}
                          {driver.etaLabel}
                        </p>
                      </button>
                    ))}
                  </div>
                ) : null}

                {activePanel === "details" ? (
                  selectedDriver ? (
                    <dl className="scrollbar-soft mt-4 grid min-h-0 gap-3 overflow-y-auto pr-1 text-sm">
                      {[
                        [t("operations.driver"), selectedDriver.userLabel],
                        [
                          t("operations.status"),
                          statusLabel(t, selectedDriver.status)
                        ],
                        [t("operations.vehicle"), selectedDriver.vehicleLabel],
                        [t("vehicles.plate"), selectedDriver.vehiclePlate],
                        [
                          t("map.vehicleStatus"),
                          statusLabel(t, selectedDriver.vehicleStatus)
                        ],
                        [
                          t("roles.transfers"),
                          selectedTransfer?.passengerReference ??
                            t("map.noTransfer")
                        ],
                        [
                          t("map.transferStatus"),
                          statusLabel(
                            t,
                            selectedTransfer?.status ??
                              selectedDriver.transferStatus
                          )
                        ],
                        [
                          t("map.nextDestination"),
                          selectedDriver.nextDestinationName
                        ],
                        [t("operations.eta"), selectedDriver.etaLabel],
                        [
                          t("map.distance"),
                          activeRoute
                            ? `${(activeRoute.distanceMeters / 1000).toFixed(1)} km`
                            : (selectedTransfer?.distanceLabel ?? "--")
                        ],
                        [
                          t("map.activeDriverRoute"),
                          visibleRouteStatus === "loading"
                            ? t("map.routeLoading")
                            : visibleRouteStatus === "ready"
                              ? t("map.roadRoute")
                              : visibleRouteStatus === "unavailable"
                                ? t("map.routeUnavailable")
                                : t("map.noTransfer")
                        ],
                        [
                          t("map.lastLocation"),
                          selectedDriver.lastLocationLabel
                        ],
                        [
                          t("map.locationFreshness"),
                          t(
                            `map.locationFreshnessValues.${selectedDriver.locationFreshness}`
                          )
                        ]
                      ].map(([label, value]) => (
                        <div
                          className="flex items-center justify-between gap-3"
                          key={label}
                        >
                          <dt className="text-muted">{label}</dt>
                          <dd className="max-w-44 truncate text-right font-medium text-ink">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p className="mt-3 text-sm leading-6 text-muted">
                      {t("map.selectDriverDetails")}
                    </p>
                  )
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
