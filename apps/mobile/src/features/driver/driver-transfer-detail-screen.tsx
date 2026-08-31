import { router } from "expo-router";
import { randomUUID } from "expo-crypto";
import { Alert } from "react-native";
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
import { useMobileI18n } from "@mobile/features/i18n";
import {
  useDriverTransfer,
  useTransitionDriverTransfer
} from "./driver.queries";

const actionStatus = {
  confirm: "confirmed",
  start_route_to_pickup: "driver_en_route",
  mark_arrived: "driver_arrived",
  passenger_on_board: "passenger_on_board",
  complete: "completed"
} as const;

export function DriverTransferDetailScreen({
  transferId
}: {
  transferId: string;
}) {
  const { text } = useMobileI18n();
  const transfer = useDriverTransfer(transferId);
  const transition = useTransitionDriverTransfer();
  if (transfer.isLoading)
    return (
      <Screen>
        <LoadingState label={text("driver.loading")} />
      </Screen>
    );
  if (!transfer.data)
    return (
      <Screen>
        <ErrorState message={text("driver.transferUnavailable")} />
      </Screen>
    );
  const item = transfer.data;
  function runAction(action: (typeof item.allowedActions)[number]) {
    const execute = () =>
      void transition.mutateAsync({
        expectedStatus: item.status,
        nextStatus: actionStatus[action],
        transferId: item.id
      });
    if (action === "complete") {
      Alert.alert(
        text("driver.completeTransferTitle"),
        text("driver.completeTransferConfirmation"),
        [
          { style: "cancel", text: text("common.cancel") },
          {
            onPress: execute,
            text: text("driver.actions.complete")
          }
        ]
      );
      return;
    }
    execute();
  }
  return (
    <Screen testID="driver-transfer-detail-screen">
      <AppHeader
        onBack={() => router.back()}
        backLabel={text("common.back")}
        title={text("driver.serviceDetail")}
      />
      <AppCard>
        <StatusBadge
          status={item.status}
          label={text(`statuses.transfer.${item.status}`)}
        />
        <TripSummary
          origin={item.origin.name}
          destination={item.destination.name}
          time={new Date(item.requestedPickupAt).toLocaleString()}
        />
        {item.allowedActions.map((action) => (
          <AppButton
            key={action}
            loading={transition.isPending}
            icon="checkmark-circle-outline"
            label={text("driver.actions." + action)}
            onPress={() => runAction(action)}
            variant="primary"
          />
        ))}
        {transition.error ? (
          <AppText accessibilityLiveRegion="polite" tone="danger">
            {text("driver.transitionFailed")}
          </AppText>
        ) : null}
        <AppButton
          icon="map-outline"
          label={text("driver.openMap")}
          onPress={() =>
            router.push({
              pathname: "/(driver)/transfers/[id]/map",
              params: { id: item.id }
            })
          }
        />
      </AppCard>
      <AppCard>
        <AppText>
          {text("driver.passenger", { name: item.passengerReference })}
        </AppText>
        <AppText>
          {text("driver.passengersLuggage", {
            luggage: item.luggageCount,
            passengers: item.passengerCount
          })}
        </AppText>
        <AppText>
          {text("driver.pickupAddress", { address: item.origin.address })}
        </AppText>
        {item.origin.instructions ? (
          <AppText>
            {text("driver.pickupInstructions", {
              instructions: item.origin.instructions
            })}
          </AppText>
        ) : null}
        <AppText>
          {text("driver.destinationAddress", {
            address: item.destination.address
          })}
        </AppText>
        {item.destination.instructions ? (
          <AppText>
            {text("driver.destinationInstructions", {
              instructions: item.destination.instructions
            })}
          </AppText>
        ) : null}
        {item.assignedVehicle ? (
          <AppText>
            {text("driver.vehicleValue", {
              vehicle:
                item.assignedVehicle.make +
                " " +
                item.assignedVehicle.model +
                " · " +
                item.assignedVehicle.plate
            })}
          </AppText>
        ) : null}
      </AppCard>
      {item.isFlightRelated ? (
        <AppCard>
          <AppText variant="section">
            {text("driver.flightInformation")}
          </AppText>
          <AppText>
            {[
              item.airline,
              item.flightNumber,
              item.flightOrigin,
              item.flightTerminal
            ]
              .filter(Boolean)
              .join(" · ")}
          </AppText>
          {item.flightScheduledArrival ? (
            <AppText>
              {new Date(item.flightScheduledArrival).toLocaleString()}
            </AppText>
          ) : null}
        </AppCard>
      ) : null}
      <AppCard>
        <AppText variant="section">{text("driver.serviceNotes")}</AppText>
        <AppText style={{ flexWrap: "wrap" }}>
          {item.notes || text("driver.noNotes")}
        </AppText>
      </AppCard>
      <AppButton
        icon="alert-circle-outline"
        variant="tertiary"
        label={text("driver.reportIncident")}
        onPress={() =>
          router.push({
            pathname: "/(driver)/incidents/new",
            params: { transferId: item.id, nonce: randomUUID() }
          })
        }
      />
    </Screen>
  );
}
