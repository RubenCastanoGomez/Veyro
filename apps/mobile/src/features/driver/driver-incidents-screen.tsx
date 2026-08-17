import { router } from "expo-router";
import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useDriverIncidents } from "./driver.queries";

export function DriverIncidentsScreen() {
  const { text } = useMobileI18n();
  const incidents = useDriverIncidents();
  return (
    <Screen testID="driver-incidents-screen">
      <AppText variant="title">{text("driver.incidents")}</AppText>
      <AppButton
        label={text("driver.newIncident")}
        onPress={() => router.push("/(driver)/incidents/new")}
        variant="primary"
      />
      {(incidents.data ?? []).map((incident) => (
        <AppCard key={incident.id}>
          <AppText>
            {text("driver.incidentType", {
              type: text(`driver.incidentTypes.${incident.type}`)
            })}
          </AppText>
          <AppText tone="muted">
            {incident.status +
              " · " +
              new Date(incident.createdAt).toLocaleString()}
          </AppText>
          <AppText numberOfLines={3}>{incident.description}</AppText>
          <AppButton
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
        <AppText tone="muted">{text("driver.noIncidents")}</AppText>
      ) : null}
    </Screen>
  );
}
