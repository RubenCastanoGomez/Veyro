import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { useMobileTheme } from "@mobile/theme";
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
  StatusBadge,
  IconButton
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
  const theme = useMobileTheme();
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
      duration: 0,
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
      { duration: 0, padding: { bottom: 80, left: 40, right: 40, top: 40 } }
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
        <Map
          attribution
          attributionPosition={{ bottom: 8, right: 8 }}
          mapStyle={STYLE_URL}
          style={styles.map}
        >
          <Camera
            initialViewState={{ center: toLngLat(initial), zoom: 10 }}
            ref={camera}
          />
          {routeFeature ? (
            <GeoJSONSource data={routeFeature} id="coordinator-selected-route">
              <Layer
                id="coordinator-selected-route-line"
                paint={{
                  "line-color": theme.colors.mapRoute,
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
                  "circle-color": theme.colors.mapPickup,
                  "circle-radius": 6,
                  "circle-stroke-color": theme.colors.mapHalo,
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
                      ? theme.colors.mapRoute
                      : driver.freshness === "stale"
                        ? theme.colors.warning
                        : theme.colors.offline,
                  "circle-radius": selectedId === driver.driverId ? 10 : 8,
                  "circle-stroke-color": theme.colors.mapHalo,
                  "circle-stroke-width": selectedId === driver.driverId ? 5 : 3
                }}
                type="circle"
              />
            </GeoJSONSource>
          ))}
        </Map>
        <View style={styles.controls}>
          <IconButton
            icon="scan-outline"
            label={text("coordinator.fitDrivers")}
            onPress={fitDrivers}
          />
          {selected ? (
            <IconButton
              icon="locate-outline"
              label={text("coordinator.recenter")}
              onPress={() =>
                camera.current?.easeTo({
                  center: toLngLat(selected),
                  duration: 0,
                  zoom: 15
                })
              }
            />
          ) : null}
        </View>
        {selected ? (
          <ScrollView
            style={styles.sheetWrap}
            contentContainerStyle={styles.sheetContent}
          >
            <DriverSheet
              driver={selected}
              etaSeconds={route.data?.durationSeconds ?? null}
              routeFailed={route.isError}
              onClose={() => setSelectedId(null)}
              text={text}
            />
          </ScrollView>
        ) : (
          <View
            style={[styles.hint, { backgroundColor: theme.colors.surface }]}
          >
            <AppText variant="caption" tone="muted">
              {text("coordinator.selectDriver")}
            </AppText>
          </View>
        )}
      </View>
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
      <View style={styles.sheetTitle}>
        <AppText variant="cardTitle" style={{ flex: 1 }}>
          {driver.name}
        </AppText>
        <IconButton
          icon="close-outline"
          label={text("common.cancel")}
          onPress={onClose}
        />
      </View>
      <View style={styles.badges}>
        <StatusBadge
          status={driver.activity}
          label={text(`statuses.activity.${driver.activity}`)}
        />
        <StatusBadge
          status={driver.freshness}
          label={text("coordinator.freshnessValue", {
            freshness: text(`statuses.freshness.${driver.freshness}`)
          })}
        />
      </View>
      {driver.originName && driver.destinationName ? (
        <AppText
          variant="secondary"
          numberOfLines={2}
        >{`${driver.originName} → ${driver.destinationName}`}</AppText>
      ) : (
        <AppText variant="secondary" tone="muted">
          {text("coordinator.noCurrentTransfer")}
        </AppText>
      )}
      {driver.vehicleLabel ? (
        <AppText variant="caption" tone="muted">
          {driver.vehicleLabel}
        </AppText>
      ) : null}
      {etaSeconds !== null ? (
        <AppText>
          {text("coordinator.eta", {
            minutes: Math.max(1, Math.ceil(etaSeconds / 60))
          })}
        </AppText>
      ) : null}
      {routeFailed && driver.originName && driver.destinationName ? (
        <AppText tone="danger">{text("coordinator.routeUnavailable")}</AppText>
      ) : null}
      <AppButton
        icon="arrow-forward-outline"
        label={text("coordinator.details")}
        onPress={() =>
          router.push({
            pathname: "/(coordinator)/more/drivers/[id]",
            params: { id: driver.driverId }
          } as Href)
        }
        variant="tertiary"
      />
    </AppCard>
  );
}

const styles = StyleSheet.create({
  controls: { gap: 8, position: "absolute", right: 12, top: 12 },
  hint: {
    position: "absolute",
    left: 12,
    top: 12,
    right: 76,
    padding: 12,
    borderRadius: 12,
    maxWidth: 280
  },
  sheetWrap: {
    position: "absolute",
    bottom: 32,
    left: 12,
    right: 12,
    maxHeight: "48%"
  },
  sheetContent: { maxWidth: 600, width: "100%", alignSelf: "center" },
  sheetTitle: { flexDirection: "row", alignItems: "center", gap: 12 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  map: { flex: 1 },
  mapWrap: { flex: 1, minHeight: 280 },
  screen: { maxWidth: undefined, padding: 0 }
});
