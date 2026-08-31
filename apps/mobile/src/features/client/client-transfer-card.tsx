import { router, type Href } from "expo-router";

import type { ClientTransferDto } from "@veyro/api-contracts";

import {
  AppButton,
  AppCard,
  AppText,
  StatusBadge,
  TripSummary
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

export function ClientTransferCard({
  transfer
}: {
  transfer: ClientTransferDto;
}) {
  const { text } = useMobileI18n();
  return (
    <AppCard>
      <StatusBadge
        status={transfer.publicState}
        label={text(`client.states.${transfer.publicState}`)}
      />
      <TripSummary
        origin={transfer.origin.name}
        destination={transfer.destination.name}
        time={new Date(transfer.requestedPickupAt).toLocaleString()}
      />
      {transfer.assignedDriver ? (
        <AppText tone="muted">
          {text("client.driverValue", { name: transfer.assignedDriver.name })}
        </AppText>
      ) : null}
      {transfer.assignedVehicle ? (
        <AppText
          variant="caption"
          tone="muted"
        >{`${transfer.assignedVehicle.make} ${transfer.assignedVehicle.model} · ${transfer.assignedVehicle.plate}`}</AppText>
      ) : null}
      {transfer.estimatedDriverArrivalAt ? (
        <AppText variant="bodyStrong">
          {text("client.estimatedArrival", {
            time: new Date(
              transfer.estimatedDriverArrivalAt
            ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          })}
        </AppText>
      ) : null}
      <AppButton
        icon="arrow-forward-outline"
        variant="tertiary"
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
