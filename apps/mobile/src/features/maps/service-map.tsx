import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Camera,
  type CameraRef,
  GeoJSONSource,
  Layer,
  Map
} from "@maplibre/maplibre-react-native";

import type {
  AuthorizedRouteResponse,
  DriverTransferDto,
  MobileCoordinateDto
} from "@veyro/api-contracts";
import { AppButton, IconButton } from "@mobile/components";
import { useMobileTheme } from "@mobile/theme";

import { coordinateBounds, toLngLat } from "./service-map.geometry";

const OPEN_FREE_MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

type Props = {
  driverLabel: string;
  driverLocation: MobileCoordinateDto | null;
  fitLabel: string;
  navigateLabel: string;
  onNavigate: () => void;
  recenterLabel: string;
  route: AuthorizedRouteResponse | null;
  transfer: DriverTransferDto;
};

function pointFeature(
  point: MobileCoordinateDto,
  title: string
): GeoJSON.Feature<GeoJSON.Point> {
  return {
    geometry: { coordinates: toLngLat(point), type: "Point" },
    properties: { title },
    type: "Feature"
  };
}

export function ServiceMap({
  driverLabel,
  driverLocation,
  fitLabel,
  navigateLabel,
  onNavigate,
  recenterLabel,
  route,
  transfer
}: Props) {
  const theme = useMobileTheme();
  const cameraRef = useRef<CameraRef>(null);
  const [mapReady, setMapReady] = useState(false);
  const coordinates = useMemo(
    () =>
      [driverLocation, transfer.origin, transfer.destination].filter(
        (point): point is MobileCoordinateDto => Boolean(point)
      ),
    [driverLocation, transfer.destination, transfer.origin]
  );
  const fitCoordinates = useMemo(
    () =>
      route && route.geometry.length >= 2
        ? [...route.geometry, ...coordinates]
        : coordinates,
    [coordinates, route]
  );
  const bounds = useMemo(
    () => coordinateBounds(fitCoordinates),
    [fitCoordinates]
  );
  const routeFeature = useMemo<GeoJSON.Feature<GeoJSON.LineString> | null>(
    () =>
      route && route.geometry.length >= 2
        ? {
            geometry: {
              coordinates: route.geometry.map(toLngLat),
              type: "LineString"
            },
            properties: {},
            type: "Feature"
          }
        : null,
    [route]
  );

  const fitRoute = useCallback(
    (duration = 0) => {
      if (!bounds) return;
      cameraRef.current?.fitBounds(bounds, {
        duration,
        padding: { bottom: 72, left: 40, right: 40, top: 40 }
      });
    },
    [bounds]
  );

  useEffect(() => {
    if (mapReady) fitRoute();
  }, [fitRoute, mapReady, route?.estimatedArrivalAt]);

  return (
    <View style={styles.container}>
      <Map
        attribution
        attributionPosition={{ bottom: 8, right: 8 }}
        compass
        compassPosition={{ top: 12, left: 12 }}
        mapStyle={OPEN_FREE_MAP_STYLE}
        onDidFinishLoadingMap={() => setMapReady(true)}
        style={styles.map}
      >
        <Camera
          initialViewState={{
            center: toLngLat(transfer.origin),
            zoom: 12
          }}
          maxZoom={19}
          minZoom={3}
          ref={cameraRef}
        />
        {routeFeature ? (
          <GeoJSONSource data={routeFeature} id="driver-service-route">
            <Layer
              id="driver-service-route-line"
              paint={{
                "line-color": theme.colors.mapRoute,
                "line-opacity": 0.9,
                "line-width": 5
              }}
              type="line"
            />
          </GeoJSONSource>
        ) : null}
        {driverLocation ? (
          <GeoJSONSource
            data={pointFeature(driverLocation, driverLabel)}
            id="driver-current-location"
          >
            <Layer
              id="driver-current-location-dot"
              paint={{
                "circle-color": theme.colors.mapRoute,
                "circle-radius": 8,
                "circle-stroke-color": theme.colors.mapHalo,
                "circle-stroke-width": 3
              }}
              type="circle"
            />
          </GeoJSONSource>
        ) : null}
        <GeoJSONSource
          data={pointFeature(transfer.origin, transfer.origin.name)}
          id="transfer-pickup"
        >
          <Layer
            id="transfer-pickup-dot"
            paint={{
              "circle-color": theme.colors.mapPickup,
              "circle-radius": 8,
              "circle-stroke-color": theme.colors.mapHalo,
              "circle-stroke-width": 3
            }}
            type="circle"
          />
        </GeoJSONSource>
        <GeoJSONSource
          data={pointFeature(transfer.destination, transfer.destination.name)}
          id="transfer-destination"
        >
          <Layer
            id="transfer-destination-dot"
            paint={{
              "circle-color": theme.colors.mapDestination,
              "circle-radius": 8,
              "circle-stroke-color": theme.colors.mapHalo,
              "circle-stroke-width": 3
            }}
            type="circle"
          />
        </GeoJSONSource>
      </Map>
      <View style={styles.controls}>
        <IconButton
          icon="locate-outline"
          label={recenterLabel}
          onPress={() => {
            const point = driverLocation ?? transfer.origin;
            cameraRef.current?.easeTo({
              center: toLngLat(point),
              duration: 0,
              zoom: 15
            });
          }}
        />
        <IconButton
          icon="scan-outline"
          label={fitLabel}
          onPress={() => fitRoute()}
        />
      </View>
      <View style={styles.actions}>
        <AppButton
          icon="navigate-outline"
          label={navigateLabel}
          onPress={onNavigate}
          variant="primary"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { position: "absolute", right: 12, top: 12, gap: 8 },
  actions: { padding: 12 },
  container: { flex: 1 },
  map: { flex: 1, minHeight: 220 }
});
