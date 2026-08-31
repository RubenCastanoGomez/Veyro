import { router } from "expo-router";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useDriverIncidents } from "./driver.queries";

export function DriverIncidentsScreen() {
  const { text } = useMobileI18n();
  const incidents = useDriverIncidents();
  return (
    <Screen testID="driver-incidents-screen">
      <AppHeader title={text("driver.incidents")} />
      <AppButton
        icon="add-outline"
        label={text("driver.newIncident")}
        onPress={() => router.push("/(driver)/incidents/new")}
        variant="primary"
      />
      {(incidents.data ?? []).map((incident) => (
        <AppCard key={incident.id}>
          <AppText variant="cardTitle">
            {text("driver.incidentType", {
              type: text(`driver.incidentTypes.${incident.type}`)
            })}
          </AppText>
          <StatusBadge
            status={incident.status}
            label={text(`statuses.incident.${incident.status}`)}
          />
          <AppText tone="muted">
            {new Date(incident.createdAt).toLocaleString()}
          </AppText>
          <AppText numberOfLines={3}>{incident.description}</AppText>
          <AppButton
            icon="arrow-forward-outline"
            variant="tertiary"
            label={text("driver.details")}
            onPress={() =>
              router.push({
                pathname: "/(driver)/incidents/[id]",
                params: { id: incident.id }
              })
            }
          />
        </AppCard>
      ))}
      {!incidents.isLoading && !incidents.data?.length ? (
        <EmptyState message={text("driver.noIncidents")} />
      ) : null}
      {incidents.isLoading ? (
        <LoadingState label={text("driver.loading")} />
      ) : null}
      {incidents.isError ? (
        <ErrorState
          message={text("driver.loadFailed")}
          onRetry={() => void incidents.refetch()}
          retryLabel={text("common.retry")}
        />
      ) : null}
    </Screen>
  );
}
