import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map
} from "@maplibre/maplibre-react-native";

import type {
  CoordinatorDriverMapDto,
  MobileCoordinateDto
} from "@veyro/api-contracts";

import {
  AppButton,
  AppCard,
  AppText,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { toLngLat } from "@mobile/features/maps/service-map.geometry";

import {
  useCoordinatorLiveMap,
  useCoordinatorRoute
} from "./coordinator.queries";

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

function point(
  pointValue: MobileCoordinateDto,
  title: string
): GeoJSON.Feature<GeoJSON.Point> {
  return {
    geometry: { coordinates: toLngLat(pointValue), type: "Point" },
    properties: { title },
    type: "Feature"
  };
}

export function CoordinatorLiveMapScreen() {
  const { text } = useMobileI18n();
  const live = useCoordinatorLiveMap();
  const camera = useRef<CameraRef>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const route = useCoordinatorRoute(selectedId);
  const selected =
    live.data?.drivers.find((driver) => driver.driverId === selectedId) ?? null;
  const routeFeature =
    useMemo<GeoJSON.Feature<GeoJSON.LineString> | null>(() => {
      const geometry = route.data?.geometry ?? [];
      return geometry.length > 1
        ? {
            geometry: {
              coordinates: geometry.map(toLngLat),
              type: "LineString"
            },
            properties: {},
            type: "Feature"
          }
        : null;
    }, [route.data?.geometry]);

  useEffect(() => {
    if (!selected) return;
    camera.current?.easeTo({
      center: toLngLat(selected),
      duration: 300,
      zoom: 14
    });
  }, [selected]);

  function fitDrivers() {
    const drivers = live.data?.drivers ?? [];
    if (!drivers.length) return;
    const longitudes = drivers.map((item) => item.longitude);
    const latitudes = drivers.map((item) => item.latitude);
    camera.current?.fitBounds(
      [
        Math.min(...longitudes),
        Math.min(...latitudes),
        Math.max(...longitudes),
        Math.max(...latitudes)
      ],
      { duration: 350, padding: { bottom: 80, left: 40, right: 40, top: 40 } }
    );
  }

  if (live.isLoading)
    return (
      <Screen>
        <LoadingState label={text("coordinator.loading")} />
      </Screen>
    );
  if (!live.data)
    return (
      <Screen>
        <ErrorState
          message={text("coordinator.loadFailed")}
          onRetry={() => void live.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );
  const initial = live.data.drivers[0] ??
    live.data.locations[0] ?? { latitude: 39.57, longitude: 2.65 };
  return (
    <Screen
      contentStyle={styles.screen}
      scroll={false}
      testID="coordinator-live-map-screen"
    >
      <View style={styles.mapWrap}>
        <Map mapStyle={STYLE_URL} style={styles.map}>
          <Camera
            initialViewState={{ center: toLngLat(initial), zoom: 10 }}
            ref={camera}
          />
          {routeFeature ? (
            <GeoJSONSource data={routeFeature} id="coordinator-selected-route">
              <Layer
                id="coordinator-selected-route-line"
                paint={{
                  "line-color": "#2563EB",
                  "line-opacity": 0.9,
                  "line-width": 5
                }}
                type="line"
              />
            </GeoJSONSource>
          ) : null}
          {live.data.locations.map((location) => (
            <GeoJSONSource
              data={point(location, location.name)}
              id={`event-location-${location.id}`}
              key={location.id}
            >
              <Layer
                id={`event-location-dot-${location.id}`}
                paint={{
                  "circle-color": "#0F8F83",
                  "circle-radius": 6,
                  "circle-stroke-color": "#FFFFFF",
                  "circle-stroke-width": 2
                }}
                type="circle"
              />
            </GeoJSONSource>
          ))}
          {live.data.drivers.map((driver) => (
            <GeoJSONSource
              data={point(driver, driver.name)}
              id={`driver-${driver.driverId}`}
              key={driver.driverId}
              onPress={() => setSelectedId(driver.driverId)}
            >
              <Layer
                id={`driver-dot-${driver.driverId}`}
                paint={{
                  "circle-color":
                    driver.freshness === "fresh"
                      ? "#2563EB"
                      : driver.freshness === "stale"
                        ? "#F59E0B"
                        : "#64748B",
                  "circle-radius": selectedId === driver.driverId ? 10 : 8,
                  "circle-stroke-color": "#FFFFFF",
                  "circle-stroke-width": 3
                }}
                type="circle"
              />
            </GeoJSONSource>
          ))}
        </Map>
        <View style={styles.controls}>
          <AppButton
            label={text("coordinator.fitDrivers")}
            onPress={fitDrivers}
          />
          {selected ? (
            <AppButton
              label={text("coordinator.recenter")}
              onPress={() =>
                camera.current?.easeTo({
                  center: toLngLat(selected),
                  duration: 250,
                  zoom: 15
                })
              }
            />
          ) : null}
        </View>
      </View>
      {selected ? (
        <DriverSheet
          driver={selected}
          etaSeconds={route.data?.durationSeconds ?? null}
          routeFailed={route.isError}
          onClose={() => setSelectedId(null)}
          text={text}
        />
      ) : (
        <AppText tone="muted">{text("coordinator.selectDriver")}</AppText>
      )}
    </Screen>
  );
}

function DriverSheet({
  driver,
  etaSeconds,
  routeFailed,
  onClose,
  text
}: {
  driver: CoordinatorDriverMapDto;
  etaSeconds: number | null;
  routeFailed: boolean;
  onClose: () => void;
  text: ReturnType<typeof useMobileI18n>["text"];
}) {
  return (
    <AppCard>
      <AppText>{driver.name}</AppText>
      <StatusBadge
        label={text(`statuses.activity.${driver.activity}`)}
        tone={driver.activity === "incident" ? "danger" : "neutral"}
      />
      <StatusBadge
        label={text(`statuses.freshness.${driver.freshness}`)}
        tone={
          driver.freshness === "fresh"
            ? "positive"
            : driver.freshness === "stale"
              ? "warning"
              : "danger"
        }
      />
      {driver.originName && driver.destinationName ? (
        <AppText tone="muted">{`${driver.originName} → ${driver.destinationName}`}</AppText>
      ) : null}
      {driver.vehicleLabel ? (
        <AppText tone="muted">{driver.vehicleLabel}</AppText>
      ) : null}
      {driver.phone ? <AppText tone="muted">{driver.phone}</AppText> : null}
      {etaSeconds !== null ? (
        <AppText>
          {text("coordinator.eta", {
            minutes: Math.max(1, Math.ceil(etaSeconds / 60))
          })}
        </AppText>
      ) : null}
      {routeFailed ? (
        <AppText tone="danger">{text("coordinator.routeUnavailable")}</AppText>
      ) : null}
      <AppButton label={text("common.cancel")} onPress={onClose} />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 8, left: 12, position: "absolute", right: 12, top: 12 },
  map: { flex: 1 },
  mapWrap: { flex: 1, minHeight: 420 },
  screen: { maxWidth: undefined, padding: 0 }
});
