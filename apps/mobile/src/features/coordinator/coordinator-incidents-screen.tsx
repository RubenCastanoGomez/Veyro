import { router, type Href } from "expo-router";
import { useState } from "react";
import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useCoordinatorIncidents } from "./coordinator.queries";

export function CoordinatorIncidentsScreen() {
  const { text } = useMobileI18n();
  const [mode, setMode] = useState<"open" | "recent" | "under_review">("open");
  const incidents = useCoordinatorIncidents(mode);
  const items = incidents.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Screen testID="coordinator-incidents-screen">
      <AppText variant="title">{text("coordinator.incidents")}</AppText>
      {(["open", "under_review", "recent"] as const).map((value) => (
        <AppButton
          key={value}
          label={text(`coordinator.incidentModes.${value}`)}
          onPress={() => setMode(value)}
          variant={mode === value ? "primary" : "secondary"}
        />
      ))}
      {items.map((item) => (
        <AppCard key={item.id}>
          <AppText>
            {text("coordinator.incidentType", { type: item.type })}
          </AppText>
          <AppText tone="muted">{item.description}</AppText>
          <AppText tone="muted">
            {text("coordinator.statusValue", { status: item.status })}
          </AppText>
          <AppButton
            label={text("coordinator.details")}
            onPress={() =>
              router.push({
                pathname: "/(coordinator)/incidents/[id]",
                params: { id: item.id }
              } as unknown as Href)
            }
          />
        </AppCard>
      ))}
      {incidents.hasNextPage ? (
        <AppButton
          disabled={incidents.isFetchingNextPage}
          label={text("coordinator.loadMore")}
          onPress={() => void incidents.fetchNextPage()}
        />
      ) : null}
      {!items.length && !incidents.isLoading ? (
        <AppText tone="muted">{text("coordinator.noIncidents")}</AppText>
      ) : null}
    </Screen>
  );
}
