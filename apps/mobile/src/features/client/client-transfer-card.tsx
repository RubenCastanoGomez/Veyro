import { router, type Href } from "expo-router";

import type { ClientTransferDto } from "@veyro/api-contracts";

import { AppButton, AppCard, AppText, StatusBadge } from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

export function ClientTransferCard({
  transfer
}: {
  transfer: ClientTransferDto;
}) {
  const { text } = useMobileI18n();
  return (
    <AppCard>
      <AppText>{`${transfer.origin.name} → ${transfer.destination.name}`}</AppText>
      <AppText tone="muted">
        {new Date(transfer.requestedPickupAt).toLocaleString()}
      </AppText>
      <StatusBadge label={text(`client.states.${transfer.publicState}`)} />
      {transfer.assignedDriver ? (
        <AppText tone="muted">
          {text("client.driverValue", { name: transfer.assignedDriver.name })}
        </AppText>
      ) : null}
      <AppButton
        label={text("client.details")}
        onPress={() =>
          router.push({
            pathname: "/(client)/transfers/[id]",
            params: { id: transfer.id }
          } as unknown as Href)
        }
      />
    </AppCard>
  );
}
