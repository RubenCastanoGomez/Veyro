import { useState } from "react";

import type { CoordinatorTransferDto } from "@veyro/api-contracts";
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  Screen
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
  if (!transfer.data)
    return (
      <Screen>
        <AppText>
          {text(
            transfer.isLoading
              ? "coordinator.loading"
              : "coordinator.transferUnavailable"
          )}
        </AppText>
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
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Screen testID="coordinator-transfer-detail-screen">
      <AppText variant="title">{text("coordinator.transferDetail")}</AppText>
      <AppCard>
        <AppText>{data.passengerReference}</AppText>
        <AppText>{`${data.originName} → ${data.destinationName}`}</AppText>
        <AppText tone="muted">
          {new Date(data.requestedPickupAt).toLocaleString()}
        </AppText>
        <AppText tone="muted">
          {text("coordinator.statusValue", { status: data.status })}
        </AppText>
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
          disabled={notesMutation.isPending}
          label={text("coordinator.saveNotes")}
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
          <AppText>{text("coordinator.timeline")}</AppText>
          {data.timeline.map((event) => (
            <AppText
              key={`${event.type}-${event.at}`}
              tone="muted"
            >{`${event.type} · ${new Date(event.at).toLocaleString()}`}</AppText>
          ))}
        </AppCard>
      ) : null}
      {["requested", "assigning", "needs_attention"].includes(data.status) ? (
        <AppButton
          disabled={assignMutation.isPending}
          label={text("coordinator.retryAssignment")}
          onPress={() =>
            void assignMutation
              .mutateAsync(data.id)
              .then(() => setMessage(text("coordinator.assignmentRetried")))
              .catch(() => setMessage(text("coordinator.actionFailed")))
          }
        />
      ) : null}
      {data.status === "needs_attention" ? (
        <AppCard>
          <AppInput
            label={text("coordinator.rejectionNote")}
            maxLength={1000}
            multiline
            onChangeText={setReason}
            value={reason}
          />
          <AppButton
            disabled={reason.trim().length < 3 || rejectMutation.isPending}
            label={text("coordinator.reject")}
            onPress={() =>
              void rejectMutation
                .mutateAsync({
                  request: {
                    expectedUpdatedAt: data.updatedAt,
                    note: reason,
                    reason: "other"
                  },
                  transferId: data.id
                })
                .then(() => setMessage(text("coordinator.rejected")))
                .catch(() => setMessage(text("coordinator.actionFailed")))
            }
          />
        </AppCard>
      ) : null}
      {message ? <AppText>{message}</AppText> : null}
    </Screen>
  );
}
