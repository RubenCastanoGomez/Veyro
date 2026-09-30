import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";

import { getDriverLocationFreshness } from "@veyro/domain";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge,
  TripSummary
} from "@mobile/components";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { useDriverTracking } from "@mobile/features/location";
import { useNetwork } from "@mobile/features/network";

import { formatDuration } from "./driver-format";
import { DriverLocationNotice } from "./driver-location-notice";
import {
  acknowledgeDriverLocationNotice,
  hasAcknowledgedDriverLocationNotice
} from "./driver-location-notice.service";
import {
  useDriverHome,
  useEndDriverShift,
  useStartDriverShift
} from "./driver.queries";

export function DriverHomeScreen() {
  const { text } = useMobileI18n();
  const event = useActiveEvent();
  const home = useDriverHome();
  const startShift = useStartDriverShift();
  const endShift = useEndDriverShift();
  const tracking = useDriverTracking();
  const network = useNetwork();
  const [elapsedTick, tick] = useState(0);
  const [locationNoticeBusy, setLocationNoticeBusy] = useState(false);
  const [locationNoticeVisible, setLocationNoticeVisible] = useState(false);
  const data = home.data;

  useEffect(() => {
    const timer = setInterval(() => tick((value) => value + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  const trackingStatus = tracking.status;
  const stopTracking = tracking.stop;
  const resumeTracking = tracking.resume;
  const updateTracking = tracking.update;
  const activeShiftId = data?.shift?.id;
  const currentTransferStatus = data?.currentTransfer?.status ?? null;

  useEffect(() => {
    if (!activeShiftId) {
      if (["active", "limited"].includes(trackingStatus)) {
        void stopTracking();
      }
      return;
    }
    if (trackingStatus === "idle") {
      void resumeTracking(currentTransferStatus);
      return;
    }
    if (!["active", "limited"].includes(trackingStatus)) return;
    void updateTracking(currentTransferStatus);
  }, [
    activeShiftId,
    currentTransferStatus,
    resumeTracking,
    stopTracking,
    trackingStatus,
    updateTracking
  ]);

  async function start() {
    await startShift.mutateAsync();
    await tracking.start(data?.currentTransfer?.status ?? null);
  }

  function confirmStart() {
    Alert.alert(
      text("driver.startShiftTitle"),
      text("driver.startShiftExplanation"),
      [
        { style: "cancel", text: text("common.cancel") },
        {
          text: text("driver.startShiftConfirm"),
          onPress: () => void start()
        }
      ]
    );
  }

  async function requestStart() {
    if (!event.membership) return;
    try {
      setLocationNoticeBusy(true);
      if (await hasAcknowledgedDriverLocationNotice(event.membership.eventId)) {
        confirmStart();
      } else {
        setLocationNoticeVisible(true);
      }
    } catch {
      Alert.alert(
        text("common.error"),
        text("legal.locationNotice.checkFailed")
      );
    } finally {
      setLocationNoticeBusy(false);
    }
  }

  async function acknowledgeLocationNotice() {
    if (!event.membership) return;
    try {
      setLocationNoticeBusy(true);
      await acknowledgeDriverLocationNotice(event.membership.eventId);
      setLocationNoticeVisible(false);
      confirmStart();
    } catch {
      Alert.alert(
        text("common.error"),
        text("legal.locationNotice.acknowledgeFailed")
      );
    } finally {
      setLocationNoticeBusy(false);
    }
  }

  async function end() {
    await endShift.mutateAsync();
    await tracking.stop();
  }

  function requestEnd() {
    Alert.alert(
      text("driver.endShiftTitle"),
      text("driver.endShiftExplanation"),
      [
        { style: "cancel", text: text("common.cancel") },
        {
          onPress: () => void end(),
          style: "destructive",
          text: text("driver.endShiftConfirm")
        }
      ]
    );
  }

  if (home.isLoading)
    return (
      <Screen>
        <LoadingState label={text("driver.loading")} />
      </Screen>
    );
  if (home.isError || !data)
    return (
      <Screen>
        <ErrorState
          message={text("driver.loadFailed")}
          onRetry={() => void home.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );

  const shiftDuration = data.shift
    ? data.shift.durationSeconds + elapsedTick * 30
    : 0;
  const freshness = getDriverLocationFreshness(data.lastLocationAt);

  return (
    <Screen testID="driver-home-screen">
      <AppHeader
        subtitle={text("driver.event", {
          name: event.membership?.eventName ?? text("driver.notAvailable")
        })}
        title={text("driver.homeTitle")}
      />

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <StatusBadge
            label={text(data.shift ? "driver.shiftActive" : "driver.offShift")}
            tone={data.shift ? "positive" : "neutral"}
          />
          <StatusBadge
            label={text(`statuses.network.${network.status}`)}
            tone={network.status === "online" ? "positive" : "neutral"}
          />
          <StatusBadge
            label={text(`statuses.tracking.${tracking.status}`)}
            tone={tracking.status === "active" ? "positive" : "neutral"}
          />
        </View>
        {data.shift ? (
          <>
            <AppText variant="caption" tone="muted">
              {text("driver.shiftSince", {
                time: new Date(data.shift.startedAt).toLocaleTimeString()
              })}
            </AppText>
            <AppText variant="caption" tone="muted">
              {text("driver.currentDuration", {
                duration: formatDuration(shiftDuration)
              })}
            </AppText>
          </>
        ) : (
          <AppButton
            icon="play-outline"
            loading={startShift.isPending || locationNoticeBusy}
            disabled={startShift.isPending || locationNoticeBusy}
            label={text("driver.startShift")}
            onPress={() => void requestStart()}
            variant="primary"
          />
        )}
        {startShift.error || endShift.error ? (
          <AppText tone="danger">
            {text(
              endShift.error
                ? "driver.endShiftFailed"
                : "driver.startShiftFailed"
            )}
          </AppText>
        ) : null}
      </View>
      {tracking.status === "denied" ? (
        <AppButton
          label={text("driver.openSettings")}
          onPress={() => void tracking.openSettings()}
        />
      ) : null}

      <AppCard>
        <AppText variant="secondary" tone="muted">
          {text("driver.currentService")}
        </AppText>
        {data.currentTransfer ? (
          <>
            <StatusBadge
              status={data.currentTransfer.status}
              label={text(`statuses.transfer.${data.currentTransfer.status}`)}
            />
            <TripSummary
              origin={data.currentTransfer.origin.name}
              destination={data.currentTransfer.destination.name}
              time={new Date(
                data.currentTransfer.requestedPickupAt
              ).toLocaleString()}
            />
            <AppText variant="secondary" tone="muted">
              {text("driver.passengersLuggage", {
                luggage: data.currentTransfer.luggageCount,
                passengers: data.currentTransfer.passengerCount
              })}
            </AppText>
            {data.currentTransfer.isFlightRelated ? (
              <AppText variant="secondary" tone="muted">
                {text("driver.flightSummary", {
                  flight:
                    [
                      data.currentTransfer.airline,
                      data.currentTransfer.flightNumber,
                      data.currentTransfer.flightTerminal
                    ]
                      .filter(Boolean)
                      .join(" · ") || text("driver.notAvailable")
                })}
              </AppText>
            ) : null}
            {data.currentTransfer.allowedActions[0] ? (
              <AppText variant="caption" tone="muted">
                {text("driver.nextAction", {
                  action: text(
                    "driver.actions." + data.currentTransfer.allowedActions[0]
                  )
                })}
              </AppText>
            ) : null}
            {data.currentTransfer.notes ? (
              <AppText variant="secondary" numberOfLines={2}>
                {text("driver.notes", { notes: data.currentTransfer.notes })}
              </AppText>
            ) : null}
            <AppButton
              icon="arrow-forward-outline"
              label={text("driver.openService")}
              onPress={() =>
                router.push({
                  pathname: "/(driver)/transfers/[id]",
                  params: { id: data.currentTransfer?.id ?? "" }
                })
              }
              variant="primary"
            />
          </>
        ) : (
          <AppText tone="muted">{text("driver.noCurrentService")}</AppText>
        )}
      </AppCard>

      <AppCard>
        <AppText variant="secondary" tone="muted">
          {text("driver.nextService")}
        </AppText>
        {data.nextTransfer ? (
          <TripSummary
            origin={data.nextTransfer.origin.name}
            destination={data.nextTransfer.destination.name}
            time={new Date(
              data.nextTransfer.requestedPickupAt
            ).toLocaleString()}
          />
        ) : (
          <AppText tone="muted">{text("driver.noNextService")}</AppText>
        )}
      </AppCard>

      {data.activeIncident ? (
        <AppCard>
          <StatusBadge tone="warning" label={text("driver.activeIncident")} />
          <AppText>{data.activeIncident.description}</AppText>
          <AppButton
            label={text("driver.openIncident")}
            onPress={() =>
              router.push({
                pathname: "/(driver)/incidents/[id]",
                params: { id: data.activeIncident?.id ?? "" }
              })
            }
          />
        </AppCard>
      ) : null}
      <AppCard>
        <AppText variant="section">{text("driver.operation")}</AppText>
        <AppText variant="secondary">
          {text("driver.activityValue", {
            activity: text(`statuses.activity.${data.activity}`)
          })}
        </AppText>
        <AppText variant="secondary" tone="muted">
          {text("driver.statusValue", {
            status: text(`statuses.driver.${data.driverStatus}`)
          })}
        </AppText>
        <AppText variant="secondary" tone="muted">
          {text("driver.locationValue", {
            status: text(`statuses.freshness.${freshness}`)
          })}
        </AppText>
        <AppText variant="secondary" tone="muted">
          {data.vehicle
            ? text("driver.vehicleValue", {
                vehicle: `${data.vehicle.make} ${data.vehicle.model} · ${data.vehicle.plate}`
              })
            : text("driver.noVehicle")}
        </AppText>
        {data.shift ? (
          <AppButton
            loading={endShift.isPending}
            label={text("driver.endShift")}
            icon="stop-circle-outline"
            onPress={requestEnd}
            variant="danger"
          />
        ) : null}
      </AppCard>
      <DriverLocationNotice
        busy={locationNoticeBusy}
        onAcknowledge={() => void acknowledgeLocationNotice()}
        onClose={() => setLocationNoticeVisible(false)}
        visible={locationNoticeVisible}
      />
    </Screen>
  );
}
