import { router } from "expo-router";
import {
  AppCard,
  AppHeader,
  AppText,
  Screen,
  StatusBadge
} from "@mobile/components";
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
      <AppHeader
        onBack={() => router.back()}
        backLabel={text("common.back")}
        title={text("driver.incidentDetail")}
      />
      {item ? (
        <AppCard>
          <AppText variant="cardTitle">
            {text("driver.incidentType", {
              type: text(`driver.incidentTypes.${item.type}`)
            })}
          </AppText>
          <StatusBadge
            status={item.status}
            label={text(`statuses.incident.${item.status}`)}
          />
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
