import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";

import type {
  CoordinatorRejectTransferRequest,
  CoordinatorTransferDto
} from "@veyro/api-contracts";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppInput,
  AppSelect,
  AppText,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge,
  TripSummary
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import {
  useCoordinatorAssignMutation,
  useCoordinatorNotesMutation,
  useCoordinatorRejectMutation,
  useCoordinatorTransfer
} from "./coordinator.queries";

export function CoordinatorTransferDetailScreen({
  transferId
}: {
  transferId: string;
}) {
  const { text } = useMobileI18n();
  const transfer = useCoordinatorTransfer(transferId);
  if (transfer.isLoading)
    return (
      <Screen>
        <LoadingState label={text("coordinator.loading")} />
      </Screen>
    );
  if (!transfer.data)
    return (
      <Screen>
        <ErrorState
          message={text("coordinator.transferUnavailable")}
          onRetry={() => void transfer.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );
  return (
    <CoordinatorTransferDetailContent
      data={transfer.data}
      key={transfer.data.updatedAt}
      onRefresh={() => void transfer.refetch()}
    />
  );
}

function CoordinatorTransferDetailContent({
  data,
  onRefresh
}: {
  data: CoordinatorTransferDto;
  onRefresh: () => void;
}) {
  const { text } = useMobileI18n();
  const notesMutation = useCoordinatorNotesMutation();
  const rejectMutation = useCoordinatorRejectMutation();
  const assignMutation = useCoordinatorAssignMutation();
  const [notes, setNotes] = useState(data.notes ?? "");
  const [rejectionReason, setRejectionReason] =
    useState<CoordinatorRejectTransferRequest["reason"]>("other");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function confirmAssignmentRetry() {
    Alert.alert(
      text("coordinator.retryAssignmentTitle"),
      text("coordinator.retryAssignmentDescription"),
      [
        { style: "cancel", text: text("common.cancel") },
        {
          onPress: () =>
            void assignMutation
              .mutateAsync(data.id)
              .then(() => setMessage(text("coordinator.assignmentRetried")))
              .catch(() => setMessage(text("coordinator.actionFailed"))),
          text: text("coordinator.retryAssignment")
        }
      ]
    );
  }

  function confirmRejection() {
    Alert.alert(
      text("coordinator.rejectTitle"),
      text("coordinator.rejectDescription"),
      [
        { style: "cancel", text: text("common.cancel") },
        {
          onPress: () =>
            void rejectMutation
              .mutateAsync({
                request: {
                  expectedUpdatedAt: data.updatedAt,
                  note: reason.trim(),
                  reason: rejectionReason
                },
                transferId: data.id
              })
              .then(() => setMessage(text("coordinator.rejected")))
              .catch(() => setMessage(text("coordinator.actionFailed"))),
          style: "destructive",
          text: text("coordinator.reject")
        }
      ]
    );
  }

  return (
    <Screen testID="coordinator-transfer-detail-screen">
      <AppHeader
        onBack={() => router.back()}
        backLabel={text("common.back")}
        title={text("coordinator.transferDetail")}
      />
      <AppCard>
        <AppText variant="secondary" tone="muted">
          {data.passengerReference}
        </AppText>
        <StatusBadge
          status={data.status}
          label={text(`statuses.transfer.${data.status}`)}
          tone={data.status === "needs_attention" ? "danger" : "neutral"}
        />
        <TripSummary
          origin={data.originName}
          destination={data.destinationName}
          time={new Date(data.requestedPickupAt).toLocaleString()}
        />
        {["requested", "assigning", "needs_attention"].includes(data.status) ? (
          <AppButton
            icon="refresh-outline"
            loading={assignMutation.isPending}
            label={text(
              assignMutation.isPending
                ? "coordinator.retryingAssignment"
                : "coordinator.retryAssignment"
            )}
            onPress={confirmAssignmentRetry}
            variant="primary"
          />
        ) : null}
        <AppText tone="muted">{data.clientName}</AppText>
        {data.clientPhone ? (
          <AppText tone="muted">{data.clientPhone}</AppText>
        ) : null}
        <AppText tone="muted">
          {data.assignedDriverName ?? text("coordinator.unassigned")}
        </AppText>
        {data.driverPhone ? (
          <AppText tone="muted">{data.driverPhone}</AppText>
        ) : null}
        <AppText tone="muted">
          {text("coordinator.passengersLuggage", {
            luggage: data.luggageCount,
            passengers: data.passengerCount
          })}
        </AppText>
        {data.flightNumber ? (
          <AppText>
            {text("coordinator.flightValue", { flight: data.flightNumber })}
          </AppText>
        ) : null}
      </AppCard>
      <AppCard>
        <AppInput
          label={text("coordinator.notes")}
          maxLength={2000}
          multiline
          onChangeText={setNotes}
          value={notes}
        />
        <AppButton
          loading={notesMutation.isPending}
          icon="checkmark-outline"
          disabled={notesMutation.isPending}
          label={text(
            notesMutation.isPending
              ? "coordinator.saving"
              : "coordinator.saveNotes"
          )}
          onPress={() =>
            void notesMutation
              .mutateAsync({
                expectedUpdatedAt: data.updatedAt,
                notes: notes.trim() || null,
                transferId: data.id
              })
              .then(() => setMessage(text("coordinator.saved")))
              .catch(() => {
                setMessage(text("coordinator.conflict"));
                onRefresh();
              })
          }
        />
      </AppCard>
      {data.timeline.length ? (
        <AppCard>
          <AppText variant="section">{text("coordinator.timeline")}</AppText>
          {data.timeline.map((event) => (
            <AppText
              key={`${event.type}-${event.at}`}
              tone="muted"
            >{`${text(`coordinator.timelineEvents.${event.type}`)} · ${new Date(event.at).toLocaleString()}`}</AppText>
          ))}
        </AppCard>
      ) : null}
      {data.status === "needs_attention" ? (
        <AppCard>
          <AppSelect
            label={text("coordinator.rejectionReason")}
            onValueChange={setRejectionReason}
            options={(
              [
                "no_available_driver",
                "no_vehicle_capacity",
                "cannot_reach_pickup_in_time",
                "invalid_route_details",
                "operational_conflict",
                "other"
              ] as const
            ).map((value) => ({
              label: text(`coordinator.rejectionReasons.${value}`),
              value
            }))}
            placeholder={text("coordinator.rejectionReason")}
            value={rejectionReason}
          />
          <AppInput
            label={text("coordinator.rejectionNote")}
            maxLength={1000}
            multiline
            onChangeText={setReason}
            value={reason}
          />
          <AppButton
            disabled={reason.trim().length < 3 || rejectMutation.isPending}
            label={text(
              rejectMutation.isPending
                ? "coordinator.rejecting"
                : "coordinator.reject"
            )}
            onPress={confirmRejection}
            variant="danger"
          />
        </AppCard>
      ) : null}
      {message ? <AppText>{message}</AppText> : null}
    </Screen>
  );
}
