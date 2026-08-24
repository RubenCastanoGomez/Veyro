import { Alert } from "react-native";
import { useState } from "react";

import type { ClientTransferDto } from "@veyro/api-contracts";

import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  AppText,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

import {
  useCancelClientTransfer,
  useClientTransfer,
  useUpdateClientTransferNotes
} from "./client.queries";
import { getPublicRejectionReason } from "./client-rejection-reason";

export function ClientTransferDetailScreen({
  transferId
}: {
  transferId: string;
}) {
  const { text } = useMobileI18n();
  const transfer = useClientTransfer(transferId);
  if (transfer.isLoading)
    return (
      <Screen>
        <LoadingState label={text("client.loading")} />
      </Screen>
    );
  if (!transfer.data)
    return (
      <Screen>
        <ErrorState
          message={text("client.transferUnavailable")}
          onRetry={() => void transfer.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );
  return (
    <ClientTransferDetailContent
      data={transfer.data}
      key={transfer.data.updatedAt}
      onRefresh={() => void transfer.refetch()}
    />
  );
}

function ClientTransferDetailContent({
  data,
  onRefresh
}: {
  data: ClientTransferDto;
  onRefresh: () => void;
}) {
  const { text } = useMobileI18n();
  const updateNotes = useUpdateClientTransferNotes();
  const cancel = useCancelClientTransfer();
  const [notes, setNotes] = useState(data.notes ?? "");
  const [message, setMessage] = useState<string | null>(null);

  async function saveNotes() {
    try {
      const result = await updateNotes.mutateAsync({
        expectedUpdatedAt: data.updatedAt,
        notes: notes.trim() || null,
        transferId: data.id
      });
      setMessage(
        text(result.queued ? "client.noteQueued" : "client.noteSaved")
      );
    } catch {
      setMessage(text("client.conflictOrFailure"));
      onRefresh();
    }
  }

  function confirmCancel() {
    Alert.alert(text("client.cancelTitle"), text("client.cancelDescription"), [
      { style: "cancel", text: text("common.cancel") },
      {
        onPress: () =>
          void cancel
            .mutateAsync({
              expectedUpdatedAt: data.updatedAt,
              transferId: data.id
            })
            .then(() => setMessage(text("client.cancelled")))
            .catch(() => setMessage(text("client.conflictOrFailure"))),
        style: "destructive",
        text: text("client.confirmCancel")
      }
    ]);
  }

  return (
    <Screen testID="client-transfer-detail-screen">
      <AppHeader title={text("client.transferDetail")} />
      <AppCard>
        <StatusBadge label={text(`client.states.${data.publicState}`)} />
        <AppText>{`${data.origin.name} → ${data.destination.name}`}</AppText>
        <AppText tone="muted">
          {new Date(data.requestedPickupAt).toLocaleString()}
        </AppText>
        <AppText tone="muted">
          {text("client.passengersLuggage", {
            luggage: data.luggageCount,
            passengers: data.passengerCount
          })}
        </AppText>
      </AppCard>
      <AppCard>
        <AppText>{text("client.liveStatus")}</AppText>
        <AppText tone="muted">
          {data.assignedDriver
            ? text("client.driverValue", { name: data.assignedDriver.name })
            : text("client.driverNotAssigned")}
        </AppText>
        {data.assignedVehicle ? (
          <AppText tone="muted">
            {text("client.vehicleValue", {
              vehicle: `${data.assignedVehicle.make} ${data.assignedVehicle.model} · ${data.assignedVehicle.plate}`
            })}
          </AppText>
        ) : null}
        {data.estimatedDriverArrivalAt ? (
          <AppText>
            {text("client.estimatedArrival", {
              time: new Date(data.estimatedDriverArrivalAt).toLocaleTimeString()
            })}
          </AppText>
        ) : null}
        {data.nearbyAvailableDriversCount !== null ? (
          <AppText tone="muted">
            {text("client.nearbyDrivers", {
              count: data.nearbyAvailableDriversCount
            })}
          </AppText>
        ) : null}
      </AppCard>
      {data.isFlightRelated ? (
        <AppCard>
          <AppText>{text("client.flight")}</AppText>
          <AppText tone="muted">
            {[data.airline, data.flightNumber, data.flightTerminal]
              .filter(Boolean)
              .join(" · ")}
          </AppText>
        </AppCard>
      ) : null}
      <AppCard>
        <AppText>{text("client.notes")}</AppText>
        {data.canEditNotes ? (
          <>
            <AppInput
              label={text("client.notes")}
              maxLength={2000}
              multiline
              onChangeText={setNotes}
              value={notes}
            />
            <AppButton
              disabled={updateNotes.isPending}
              label={text(
                updateNotes.isPending ? "client.savingNote" : "client.saveNotes"
              )}
              onPress={() => void saveNotes()}
            />
          </>
        ) : (
          <AppText style={{ flexWrap: "wrap" }}>
            {data.notes || text("client.noNotes")}
          </AppText>
        )}
      </AppCard>
      {data.rejectionReason ? (
        <AppText tone="danger">
          {text("client.rejectionReason", {
            reason: text(
              `client.rejectionReasons.${getPublicRejectionReason(data.rejectionReason)}`
            )
          })}
        </AppText>
      ) : null}
      {data.timeline.length ? (
        <AppCard>
          <AppText>{text("client.timeline")}</AppText>
          {data.timeline.map((event) => (
            <AppText key={`${event.type}-${event.at}`} tone="muted">
              {`${text(`client.timelineEvents.${event.type}`)} · ${new Date(event.at).toLocaleString()}`}
            </AppText>
          ))}
        </AppCard>
      ) : null}
      {data.canCancel ? (
        <AppButton
          disabled={cancel.isPending}
          label={text(
            cancel.isPending ? "client.cancelling" : "client.cancelTransfer"
          )}
          onPress={confirmCancel}
          variant="danger"
        />
      ) : null}
      {message ? <AppText>{message}</AppText> : null}
    </Screen>
  );
}
