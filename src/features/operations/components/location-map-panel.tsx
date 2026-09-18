"use client";

/* eslint-disable @next/next/no-img-element */

import {
  Building2,
  Car,
  CarFront,
  Crosshair,
  ExternalLink,
  LocateFixed,
  MapPin,
  Minus,
  Navigation,
  Plane,
  Plus,
  Route,
  Utensils,
  Warehouse
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StatusPill } from "@/components/ui/status-pill";
import { useI18n, useT } from "@/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { LocationType } from "@/types/domain";

import {
  buildTileUrl,
  estimateBoundsZoom,
  getBoundsCenter,
  getTileLayers,
  liveMapTypeOptions,
  projectToWorldPixels,
  worldPixelsToLatLng,
  worldPixelsToTile,
  type LiveMapType
} from "../map-provider";
import {
  MAP_INTERACTION_SURFACE_CLASS,
  clampMapZoom,
  createMapWheelZoomState,
  getPinchZoomLevel,
  getWheelZoomStep,
  installMapGestureCapture
} from "../map-interactions";
import type { DriverRow, LocationRow, TransferRow, VehicleRow } from "../types";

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

type MarkerDragState = {
  markerId: string;
  pointerId: number;
};

type Point = {
  id: string;
  latitude: number;
  longitude: number;
};

const locationIconByType: Record<
  LocationType,
  React.ComponentType<{ className?: string }>
> = {
  airport: Plane,
  hotel: Building2,
  other: MapPin,
  parking: Car,
  restaurant: Utensils,
  standby: Warehouse,
  venue: MapPin
};

function pointFromLocation(location: LocationRow): Point {
  return {
    id: location.id,
    latitude: Number(location.latitude),
    longitude: Number(location.longitude)
  };
}

function toLatLngPoint(point: Point) {
  return {
    latitude: point.latitude,
    longitude: point.longitude
  };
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

type RealMapMarker = Point & {
  draggable?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onDrag?: (point: { latitude: number; longitude: number }) => void;
  onClick?: () => void;
  selected?: boolean;
  tone?: "action" | "driver" | "muted";
};

type RealMapSurfaceProps = {
  ariaLabel: string;
  center: { latitude: number; longitude: number };
  fitLabel: string;
  heightClassName: string;
  markers: RealMapMarker[];
  mapType: LiveMapType;
  recenterLabel: string;
  setCenter: React.Dispatch<
    React.SetStateAction<{ latitude: number; longitude: number }>
  >;
  setMapType: (mapType: LiveMapType) => void;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  zoom: number;
  onFit: () => void;
  onRecenter: () => void;
};

function RealMapSurface({
  ariaLabel,
  center,
  fitLabel,
  heightClassName,
  markers,
  mapType,
  recenterLabel,
  setCenter,
  setMapType,
  setZoom,
  zoom,
  onFit,
  onRecenter
}: RealMapSurfaceProps) {
  const t = useT();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const markerDragRef = useRef<MarkerDragState | null>(null);
  const pinchRef = useRef<PinchState | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const wheelZoomRef = useRef(createMapWheelZoomState());
  const gestureZoomRef = useRef(zoom);
  const zoomRef = useRef(zoom);
  const [size, setSize] = useState({ height: 420, width: 760 });
  const centerWorld = projectToWorldPixels({
    latitude: center.latitude,
    longitude: center.longitude,
    zoom
  });
  const viewport = {
    left: centerWorld.x - size.width / 2,
    top: centerWorld.y - size.height / 2
  };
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
  const layers = getTileLayers(mapType);
  const mapTypeOptions = liveMapTypeOptions.map((option) => ({
    label: getLocalizedMapTypeLabel(option.value, t),
    value: option.value
  }));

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
        height: Math.max(260, entry.contentRect.height),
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
  }, [setZoom]);

  function toScreen(point: Point) {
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

  function toPointFromClient(clientX: number, clientY: number) {
    const node = containerRef.current;

    if (!node) {
      return null;
    }

    const rect = node.getBoundingClientRect();
    const point = worldPixelsToLatLng({
      x: viewport.left + clientX - rect.left,
      y: viewport.top + clientY - rect.top,
      zoom
    });

    return {
      latitude: Math.max(-85, Math.min(85, point.latitude)),
      longitude: Math.max(-180, Math.min(180, point.longitude))
    };
  }

  function pointerDistance() {
    const points = Array.from(pointersRef.current.values());

    if (points.length < 2 || !points[0] || !points[1]) {
      return null;
    }

    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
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
        const nextZoom = getPinchZoomLevel({
          currentDistance: distance,
          initialDistance: pinchRef.current.distance,
          initialZoom: pinchRef.current.zoom
        });

        setZoom(nextZoom);
      }

      return;
    }

    const drag = dragRef.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    setCenter(
      worldPixelsToLatLng({
        x: drag.centerWorldX - (event.clientX - drag.startX),
        y: drag.centerWorldY - (event.clientY - drag.startY),
        zoom
      })
    );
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

  return (
    <div
      ref={containerRef}
      aria-label={ariaLabel}
      className={cn(
        MAP_INTERACTION_SURFACE_CLASS,
        "relative select-none overflow-hidden rounded-[28px] border border-line/70 bg-surface",
        heightClassName
      )}
      data-map-interactive-surface="true"
      role="application"
      tabIndex={0}
      onPointerCancel={onPointerUp}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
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

      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start gap-2">
        <div
          className="pointer-events-auto liquid-edge flex min-w-0 flex-1 flex-wrap items-center gap-2 rounded-2xl border border-white/45 bg-panel/88 p-2 shadow-floating backdrop-blur-2xl"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <SegmentedControl
            aria-label={t("map.mapType")}
            name={`${ariaLabel}-map-type`}
            options={mapTypeOptions}
            value={mapType}
            onChange={(value) => setMapType(value as LiveMapType)}
          />
          <Button size="sm" type="button" variant="glass" onClick={onRecenter}>
            <Crosshair className="h-4 w-4" aria-hidden="true" />
            {recenterLabel}
          </Button>
          <Button size="sm" type="button" variant="glass" onClick={onFit}>
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            {fitLabel}
          </Button>
        </div>
      </div>

      <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-2">
        <Button
          aria-label={t("map.zoomIn")}
          size="icon"
          type="button"
          variant="glass"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setZoom((current) => Math.min(18, current + 1))}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          aria-label={t("map.zoomOut")}
          size="icon"
          type="button"
          variant="glass"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setZoom((current) => Math.max(3, current - 1))}
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {markers.map((marker) => {
        const position = toScreen(marker);
        const Icon = marker.icon;
        const isDraggable = Boolean(marker.draggable && marker.onDrag);

        function onMarkerPointerDown(
          event: React.PointerEvent<HTMLButtonElement>
        ) {
          event.stopPropagation();

          if (!isDraggable) {
            return;
          }

          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          markerDragRef.current = {
            markerId: marker.id,
            pointerId: event.pointerId
          };
        }

        function onMarkerPointerMove(
          event: React.PointerEvent<HTMLButtonElement>
        ) {
          const drag = markerDragRef.current;

          if (
            !drag ||
            drag.markerId !== marker.id ||
            drag.pointerId !== event.pointerId ||
            !marker.onDrag
          ) {
            return;
          }

          const point = toPointFromClient(event.clientX, event.clientY);

          if (point) {
            marker.onDrag(point);
          }
        }

        function onMarkerPointerUp(
          event: React.PointerEvent<HTMLButtonElement>
        ) {
          const drag = markerDragRef.current;

          if (
            drag?.markerId === marker.id &&
            drag.pointerId === event.pointerId
          ) {
            markerDragRef.current = null;
          }
        }

        return (
          <button
            aria-pressed={marker.selected}
            className="absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
            key={marker.id}
            style={{
              left: `${position.x.toFixed(3)}px`,
              top: `${position.y.toFixed(3)}px`
            }}
            type="button"
            onPointerCancel={onMarkerPointerUp}
            onPointerDown={onMarkerPointerDown}
            onPointerMove={onMarkerPointerMove}
            onPointerUp={onMarkerPointerUp}
            onClick={marker.onClick}
          >
            <span
              className={cn(
                "flex h-11 w-11 items-center justify-center border-2 border-white shadow-glow transition-transform",
                marker.tone === "driver"
                  ? "rounded-full bg-action text-action-foreground"
                  : "rounded-2xl bg-panel text-action",
                isDraggable && "cursor-grab active:cursor-grabbing",
                marker.selected && "scale-110 ring-4 ring-action/25"
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="max-w-40 truncate rounded-full border border-line/60 bg-panel/95 px-2 py-1 text-[11px] font-semibold text-ink shadow-soft">
              {marker.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function getLocationTypeLabel(type: LocationType, t: ReturnType<typeof useT>) {
  const key = `locationTypes.${type}`;
  const value = t(key);

  return value === key ? type : value;
}

function formatDateTime(value: string | null, locale: string) {
  if (!value) {
    return "--";
  }

  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

type EventLocationsMapProps = {
  drivers: DriverRow[];
  locations: LocationRow[];
  transfers: TransferRow[];
};

type LocationDetailMapProps = {
  location: LocationRow;
};

export function LocationDetailMap({ location }: LocationDetailMapProps) {
  const t = useT();
  const point = pointFromLocation(location);
  const [mapType, setMapType] = useState<LiveMapType>("standard");
  const [zoom, setZoom] = useState(15);
  const [center, setCenter] = useState(() => ({
    latitude: point.latitude,
    longitude: point.longitude
  }));
  const Icon = locationIconByType[location.type];

  function centerLocation() {
    setCenter({
      latitude: point.latitude,
      longitude: point.longitude
    });
    setZoom(15);
  }

  return (
    <section className="material-elevated rounded-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-ink">{t("locations.mapTitle")}</h3>
          <p className="mt-1 text-sm text-muted">{location.name}</p>
        </div>
        <StatusPill tone="info">
          {getLocationTypeLabel(location.type, t)}
        </StatusPill>
      </div>
      <RealMapSurface
        ariaLabel={`${t("locations.mapTitle")}: ${location.name}`}
        center={center}
        fitLabel={t("map.fitMarkers")}
        heightClassName="mt-4 h-[clamp(300px,38vh,440px)]"
        mapType={mapType}
        markers={[
          {
            ...point,
            icon: Icon,
            label: location.name,
            selected: true,
            tone: "action" as const
          }
        ]}
        recenterLabel={t("map.recenter")}
        setCenter={setCenter}
        setMapType={setMapType}
        setZoom={setZoom}
        zoom={zoom}
        onFit={centerLocation}
        onRecenter={centerLocation}
      />
    </section>
  );
}

type LocationPickerMapProps = {
  focusKey: string;
  markerAdjusted: boolean;
  name: string;
  point: { latitude: number; longitude: number } | null;
  onPointChange: (point: { latitude: number; longitude: number }) => void;
};

export function LocationPickerMap({
  focusKey,
  markerAdjusted,
  name,
  point,
  onPointChange
}: LocationPickerMapProps) {
  const t = useT();
  const lastFocusKeyRef = useRef(focusKey);
  const [mapType, setMapType] = useState<LiveMapType>("standard");
  const [zoom, setZoom] = useState(point ? 16 : 10);
  const [center, setCenter] = useState(() =>
    point
      ? {
          latitude: point.latitude,
          longitude: point.longitude
        }
      : { latitude: 39.57, longitude: 2.65 }
  );

  useEffect(() => {
    if (lastFocusKeyRef.current === focusKey || !point) {
      return;
    }

    lastFocusKeyRef.current = focusKey;
    setCenter({
      latitude: point.latitude,
      longitude: point.longitude
    });
    setZoom(16);
  }, [focusKey, point]);

  function recenter() {
    if (!point) {
      setCenter({ latitude: 39.57, longitude: 2.65 });
      setZoom(10);
      return;
    }

    setCenter({
      latitude: point.latitude,
      longitude: point.longitude
    });
    setZoom(16);
  }

  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">
            {t("locations.confirmLocation")}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {point
              ? t("locations.dragMarkerHelp")
              : t("locations.selectAddressToPlaceMarker")}
          </p>
        </div>
        {markerAdjusted ? (
          <StatusPill tone="warning">
            {t("locations.pointAdjustedManually")}
          </StatusPill>
        ) : null}
      </div>

      <RealMapSurface
        ariaLabel={t("locations.confirmLocation")}
        center={center}
        fitLabel={t("map.fitMarkers")}
        heightClassName="h-[clamp(280px,38vh,420px)]"
        mapType={mapType}
        markers={
          point
            ? [
                {
                  id: "selected-location",
                  icon: MapPin,
                  label: name || t("locations.selectedAddress"),
                  latitude: point.latitude,
                  longitude: point.longitude,
                  draggable: true,
                  onDrag: onPointChange,
                  selected: true,
                  tone: "action" as const
                }
              ]
            : []
        }
        recenterLabel={t("map.recenter")}
        setCenter={setCenter}
        setMapType={setMapType}
        setZoom={setZoom}
        zoom={zoom}
        onFit={recenter}
        onRecenter={recenter}
      />
    </section>
  );
}

export function EventLocationsMap({
  drivers,
  locations,
  transfers
}: EventLocationsMapProps) {
  const t = useT();
  const [selectedLocationId, setSelectedLocationId] = useState(
    locations[0]?.id ?? null
  );
  const selectedLocation =
    locations.find((location) => location.id === selectedLocationId) ??
    locations[0] ??
    null;
  const points = useMemo(
    () => locations.map((location) => pointFromLocation(location)),
    [locations]
  );
  const [mapType, setMapType] = useState<LiveMapType>("standard");
  const [zoom, setZoom] = useState(() =>
    estimateBoundsZoom(points.map(toLatLngPoint))
  );
  const [center, setCenter] = useState(() =>
    getBoundsCenter(points.map(toLatLngPoint))
  );
  const standbyCountByLocation = useMemo(() => {
    const counts = new Map<string, number>();

    for (const driver of drivers) {
      if (driver.standby_location_id) {
        counts.set(
          driver.standby_location_id,
          (counts.get(driver.standby_location_id) ?? 0) + 1
        );
      }
    }

    return counts;
  }, [drivers]);
  const transferCountByLocation = useMemo(() => {
    const counts = new Map<string, number>();

    for (const transfer of transfers) {
      counts.set(
        transfer.origin_location_id,
        (counts.get(transfer.origin_location_id) ?? 0) + 1
      );
      counts.set(
        transfer.destination_location_id,
        (counts.get(transfer.destination_location_id) ?? 0) + 1
      );
    }

    return counts;
  }, [transfers]);

  if (locations.length === 0) {
    return null;
  }

  function selectLocation(location: LocationRow) {
    setSelectedLocationId(location.id);
    setCenter({
      latitude: Number(location.latitude),
      longitude: Number(location.longitude)
    });
    setZoom(15);
  }

  function fitLocations() {
    setCenter(getBoundsCenter(points.map(toLatLngPoint)));
    setZoom(estimateBoundsZoom(points.map(toLatLngPoint)));
  }

  return (
    <section
      className="grid min-w-0 gap-4"
      data-location-browsing-section="true"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-ink">
          {t("locations.available")}
        </h3>
      </div>
      <div className="grid min-w-0 gap-4 overflow-visible lg:grid-cols-[minmax(260px,0.92fr)_minmax(360px,1.08fr)] lg:items-start xl:grid-cols-[minmax(0,0.92fr)_minmax(420px,1.08fr)]">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {locations.map((location) => {
            const Icon = locationIconByType[location.type];
            const isSelected = selectedLocation?.id === location.id;

            return (
              <article
                className={cn(
                  "material-elevated relative min-w-0 rounded-panel p-4 transition-shadow",
                  isSelected && "border-action/40 ring-2 ring-action/30"
                )}
                key={location.id}
              >
                <button
                  aria-label={`${t("map.centerLocation")}: ${location.name}`}
                  aria-pressed={isSelected}
                  className="focus-ring absolute inset-0 rounded-panel"
                  type="button"
                  onClick={() => selectLocation(location)}
                />
                <div className="pointer-events-none relative">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">
                        {location.name}
                      </p>
                      <p className="mt-1 truncate text-sm text-muted">
                        {location.address}
                      </p>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-line/70 bg-surface/70 text-action">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <StatusPill tone="info">
                      {getLocationTypeLabel(location.type, t)}
                    </StatusPill>
                    <StatusPill tone={location.is_active ? "ok" : "warning"}>
                      {location.is_active
                        ? t("common.active")
                        : t("common.inactive")}
                    </StatusPill>
                  </div>
                  {location.instructions ? (
                    <p className="mt-3 line-clamp-2 text-sm leading-6 text-muted">
                      {location.instructions}
                    </p>
                  ) : null}
                </div>
                <div className="pointer-events-none relative mt-4 flex flex-wrap gap-2 text-xs text-muted">
                  <span>
                    {t("locations.driversInStandby")}:{" "}
                    {standbyCountByLocation.get(location.id) ?? 0}
                  </span>
                  <span>
                    {t("locations.relatedTransfers")}:{" "}
                    {transferCountByLocation.get(location.id) ?? 0}
                  </span>
                </div>
                <Link
                  className="relative z-10 mt-3 inline-flex items-center gap-2 text-sm font-semibold text-action"
                  href={`/coordinator/locations/${location.id}`}
                >
                  {t("locations.detail")}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>

        <aside
          className="h-fit min-w-0 lg:sticky lg:top-24 lg:self-start"
          data-location-sticky-map="true"
        >
          <div className="material-elevated min-w-0 overflow-hidden rounded-[32px] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-ink">
                  {t("locations.mapTitle")}
                </h3>
                <p className="mt-1 text-sm text-muted">
                  {selectedLocation?.name ?? "--"}
                </p>
              </div>
              {selectedLocation ? (
                <Link
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-line/70 bg-panel px-3 text-sm font-semibold text-ink shadow-soft"
                  href={`/coordinator/locations/${selectedLocation.id}`}
                >
                  {t("common.details")}
                </Link>
              ) : null}
            </div>
            <RealMapSurface
              ariaLabel={t("locations.mapTitle")}
              center={center}
              fitLabel={t("map.fitLocations")}
              heightClassName="mt-4 h-[clamp(320px,45vh,520px)]"
              mapType={mapType}
              markers={locations.map((location) => {
                const Icon = locationIconByType[location.type];

                return {
                  ...pointFromLocation(location),
                  icon: Icon,
                  label: location.name,
                  onClick: () => selectLocation(location),
                  selected: selectedLocation?.id === location.id,
                  tone: "action" as const
                };
              })}
              recenterLabel={t("map.recenter")}
              setCenter={setCenter}
              setMapType={setMapType}
              setZoom={setZoom}
              zoom={zoom}
              onFit={fitLocations}
              onRecenter={() => {
                if (selectedLocation) {
                  selectLocation(selectedLocation);
                } else {
                  fitLocations();
                }
              }}
            />
            {selectedLocation ? (
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-muted">
                    {t("locations.address")}
                  </dt>
                  <dd className="mt-1 text-ink">{selectedLocation.address}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted">
                    {t("locations.instructions")}
                  </dt>
                  <dd className="mt-1 text-ink">
                    {selectedLocation.instructions ?? "--"}
                  </dd>
                </div>
              </dl>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  );
}

type DriverLocationMapProps = {
  currentTransfer: TransferRow | null;
  driver: DriverRow;
  locations: LocationRow[];
  standby: LocationRow | null;
  vehicle: VehicleRow | null;
};

export function DriverLocationMap({
  currentTransfer,
  driver,
  locations,
  standby,
  vehicle
}: DriverLocationMapProps) {
  const t = useT();
  const { locale } = useI18n();
  const hasLocation =
    driver.last_known_latitude !== null && driver.last_known_longitude !== null;
  const destination = currentTransfer
    ? (locations.find(
        (location) => location.id === currentTransfer.destination_location_id
      ) ?? null)
    : null;
  const points: Point[] = [
    ...(hasLocation
      ? [
          {
            id: driver.id,
            latitude: Number(driver.last_known_latitude),
            longitude: Number(driver.last_known_longitude)
          }
        ]
      : []),
    ...(standby ? [pointFromLocation(standby)] : []),
    ...(destination ? [pointFromLocation(destination)] : [])
  ];
  const [mapType, setMapType] = useState<LiveMapType>("standard");
  const [zoom, setZoom] = useState(14);
  const [center, setCenter] = useState(() => ({
    latitude: hasLocation ? Number(driver.last_known_latitude) : 39.57,
    longitude: hasLocation ? Number(driver.last_known_longitude) : 2.65
  }));

  if (!hasLocation) {
    return (
      <section className="material-elevated rounded-panel p-4">
        <StatusPill tone="warning">{t("map.noLocationAvailable")}</StatusPill>
        <p className="mt-3 text-sm leading-6 text-muted">
          {t("driver.lastUpdated")}:{" "}
          {formatDateTime(driver.last_location_updated_at, locale)}
        </p>
      </section>
    );
  }

  const driverPoint = points[0];

  function centerDriver() {
    setCenter({
      latitude: Number(driver.last_known_latitude),
      longitude: Number(driver.last_known_longitude)
    });
    setZoom(14);
  }

  function fitDriverContext() {
    setCenter(getBoundsCenter(points.map(toLatLngPoint)));
    setZoom(estimateBoundsZoom(points.map(toLatLngPoint)));
  }

  return (
    <section className="material-elevated rounded-panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {t("map.lastLocation")}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {formatDateTime(driver.last_location_updated_at, locale)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-line/70 bg-panel px-3 text-sm font-semibold text-ink shadow-soft"
            href={`/coordinator/live-map?driverId=${driver.id}`}
          >
            <Navigation className="h-4 w-4 text-action" aria-hidden="true" />
            {t("map.viewInLiveMap")}
          </Link>
          {currentTransfer ? (
            <Link
              className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-action/60 bg-action px-3 text-sm font-semibold text-action-foreground shadow-glow"
              href={`/coordinator/transfers/${currentTransfer.id}`}
            >
              <Route className="h-4 w-4" aria-hidden="true" />
              {t("map.openCurrentTransfer")}
            </Link>
          ) : null}
        </div>
      </div>
      <RealMapSurface
        ariaLabel={t("map.lastLocation")}
        center={center}
        fitLabel={t("map.fitMarkers")}
        heightClassName="mt-4 h-[clamp(300px,38vh,440px)]"
        mapType={mapType}
        markers={[
          ...(driverPoint
            ? [
                {
                  ...driverPoint,
                  icon: CarFront,
                  label: t("operations.driver"),
                  selected: true,
                  tone: "driver" as const
                }
              ]
            : []),
          ...[standby, destination].filter(Boolean).map((location) => {
            const safeLocation = location as LocationRow;
            const Icon = locationIconByType[safeLocation.type];

            return {
              ...pointFromLocation(safeLocation),
              icon: Icon,
              label: safeLocation.name,
              tone: "action" as const
            };
          })
        ]}
        recenterLabel={t("map.recenter")}
        setCenter={setCenter}
        setMapType={setMapType}
        setZoom={setZoom}
        zoom={zoom}
        onFit={fitDriverContext}
        onRecenter={centerDriver}
      />
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-muted">{t("operations.vehicle")}</dt>
          <dd className="mt-1 text-ink">
            {vehicle
              ? `${vehicle.plate} · ${vehicle.make} ${vehicle.model}`
              : "--"}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-muted">{t("map.nextDestination")}</dt>
          <dd className="mt-1 text-ink">{destination?.name ?? "--"}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted">{t("status.standby")}</dt>
          <dd className="mt-1 text-ink">{standby?.name ?? "--"}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted">{t("map.tracking")}</dt>
          <dd className="mt-1 text-ink">{t(`status.${driver.status}`)}</dd>
        </div>
      </dl>
    </section>
  );
}
