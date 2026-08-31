import { Alert } from "react-native";
import { router } from "expo-router";

import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import {
  useCoordinatorIncident,
  useCoordinatorIncidentMutation
} from "./coordinator.queries";

export function CoordinatorIncidentDetailScreen({
  incidentId
}: {
  incidentId: string;
}) {
  const { text } = useMobileI18n();
  const incidentQuery = useCoordinatorIncident(incidentId);
  const mutation = useCoordinatorIncidentMutation();
  const incident = incidentQuery.data;
  if (incidentQuery.isLoading)
    return (
      <Screen>
        <LoadingState label={text("coordinator.loading")} />
      </Screen>
    );
  if (!incident)
    return (
      <Screen>
        <ErrorState
          message={text("coordinator.incidentUnavailable")}
          onRetry={() => void incidentQuery.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );

  function updateStatus(status: "dismissed" | "resolved" | "under_review") {
    const run = () => void mutation.mutateAsync({ incidentId, status });
    if (status === "under_review") return run();
    Alert.alert(
      text(`coordinator.incidentActions.${status}.title`),
      text(`coordinator.incidentActions.${status}.description`),
      [
        { style: "cancel", text: text("common.cancel") },
        {
          onPress: run,
          style: status === "dismissed" ? "destructive" : "default",
          text: text(`coordinator.incidentActions.${status}.confirm`)
        }
      ]
    );
  }

  return (
    <Screen>
      <AppHeader
        onBack={() => router.back()}
        backLabel={text("common.back")}
        title={text("coordinator.incidentDetail")}
      />
      <AppCard>
        <AppText variant="cardTitle">
          {text("coordinator.incidentType", {
            type: text(`driver.incidentTypes.${incident.type}`)
          })}
        </AppText>
        <AppText>{incident.description}</AppText>
        <AppText tone="muted">{incident.driverName ?? "--"}</AppText>
        <StatusBadge
          status={incident.status}
          label={text(`statuses.incident.${incident.status}`)}
        />
      </AppCard>
      {mutation.isError ? (
        <AppText tone="danger">{text("coordinator.actionFailed")}</AppText>
      ) : null}
      {incident.status === "open" ? (
        <AppButton
          disabled={mutation.isPending}
          label={text(
            mutation.isPending ? "coordinator.updating" : "coordinator.review"
          )}
          onPress={() => updateStatus("under_review")}
        />
      ) : null}
      {["open", "under_review"].includes(incident.status) ? (
        <>
          <AppButton
            disabled={mutation.isPending}
            label={text("coordinator.resolve")}
            onPress={() => updateStatus("resolved")}
            variant="primary"
          />
          <AppButton
            disabled={mutation.isPending}
            label={text("coordinator.dismiss")}
            onPress={() => updateStatus("dismissed")}
            variant="danger"
          />
        </>
      ) : null}
    </Screen>
  );
}
