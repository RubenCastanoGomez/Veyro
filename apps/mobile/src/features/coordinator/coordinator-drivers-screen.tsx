import { AppCard, AppText, Screen } from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useCoordinatorDrivers } from "./coordinator.queries";
export function CoordinatorDriversScreen() {
  const { text } = useMobileI18n();
  const drivers = useCoordinatorDrivers();
  return (
    <Screen>
      <AppText variant="title">{text("coordinator.drivers")}</AppText>
      {(drivers.data ?? []).map((driver) => (
        <AppCard key={driver.id}>
          <AppText>{driver.name}</AppText>
          <AppText tone="muted">
            {text("coordinator.activityValue", { activity: driver.activity })}
          </AppText>
          <AppText tone="muted">
            {text("coordinator.freshnessValue", {
              freshness: driver.freshness
            })}
          </AppText>
          <AppText tone="muted">
            {driver.vehicleLabel ?? text("coordinator.unassigned")}
          </AppText>
          {driver.phone ? <AppText tone="muted">{driver.phone}</AppText> : null}
        </AppCard>
      ))}
    </Screen>
  );
}
