import { AppCard, AppText, Screen } from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useDriverIncidents } from "./driver.queries";
export function DriverIncidentDetailScreen({
  incidentId
}: {
  incidentId: string;
}) {
  const { text } = useMobileI18n();
  const incidents = useDriverIncidents();
  const item = incidents.data?.find((incident) => incident.id === incidentId);
  return (
    <Screen>
      <AppText variant="title">{text("driver.incidentDetail")}</AppText>
      {item ? (
        <AppCard>
          <AppText>
            {text("driver.incidentType", {
              type: text(`driver.incidentTypes.${item.type}`)
            })}
          </AppText>
          <AppText>{item.status}</AppText>
          <AppText>{item.description}</AppText>
          <AppText tone="muted">
            {new Date(item.createdAt).toLocaleString()}
          </AppText>
        </AppCard>
      ) : (
        <AppText tone="danger">{text("driver.incidentUnavailable")}</AppText>
      )}
    </Screen>
  );
}
