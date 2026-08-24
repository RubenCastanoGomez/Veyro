import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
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
  if (!incident)
    return (
      <Screen>
        <AppText>
          {text(
            incidentQuery.isLoading
              ? "coordinator.loading"
              : "coordinator.incidentUnavailable"
          )}
        </AppText>
      </Screen>
    );
  return (
    <Screen>
      <AppText variant="title">{text("coordinator.incidentDetail")}</AppText>
      <AppCard>
        <AppText>
          {text("coordinator.incidentType", { type: incident.type })}
        </AppText>
        <AppText>{incident.description}</AppText>
        <AppText tone="muted">{incident.driverName ?? "--"}</AppText>
        <AppText tone="muted">
          {text("coordinator.statusValue", { status: incident.status })}
        </AppText>
      </AppCard>
      {incident.status === "open" ? (
        <AppButton
          label={text("coordinator.review")}
          onPress={() =>
            void mutation.mutateAsync({ incidentId, status: "under_review" })
          }
        />
      ) : null}
      {["open", "under_review"].includes(incident.status) ? (
        <>
          <AppButton
            label={text("coordinator.resolve")}
            onPress={() =>
              void mutation.mutateAsync({ incidentId, status: "resolved" })
            }
            variant="primary"
          />
          <AppButton
            label={text("coordinator.dismiss")}
            onPress={() =>
              void mutation.mutateAsync({ incidentId, status: "dismissed" })
            }
          />
        </>
      ) : null}
    </Screen>
  );
}
