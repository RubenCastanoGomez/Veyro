import { router, type Href } from "expo-router";
import { useMemo, useState } from "react";

import type { ClientCreateTransferRequest } from "@veyro/api-contracts";
import { createTransferSchema } from "@veyro/validation";

import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  Screen
} from "@mobile/components";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";

import { useClientLocations, useCreateClientTransfer } from "./client.queries";

export function ClientRequestScreen() {
  const event = useActiveEvent();
  const { text } = useMobileI18n();
  const locations = useClientLocations();
  const createTransfer = useCreateClientTransfer();
  const [originId, setOriginId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [passengerReference, setPassengerReference] = useState("");
  const [passengerCount, setPassengerCount] = useState("1");
  const [luggageCount, setLuggageCount] = useState("0");
  const [requestedPickupAt, setRequestedPickupAt] = useState("");
  const [notes, setNotes] = useState("");
  const [flightNumber, setFlightNumber] = useState("");
  const [isFlightRelated, setFlightRelated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const availableDestinations = useMemo(
    () => (locations.data ?? []).filter((location) => location.id !== originId),
    [locations.data, originId]
  );

  async function submit() {
    if (!event.membership) return;
    const request: ClientCreateTransferRequest = {
      destinationLocationId: destinationId,
      eventId: event.membership.eventId,
      fitsStandardVehicle: "yes",
      flightNumber: flightNumber || null,
      isFlightRelated,
      luggageCount: Number(luggageCount),
      notes: notes || null,
      originLocationId: originId,
      passengerCount: Number(passengerCount),
      passengerReference,
      pickupMode: "scheduled",
      priority: "normal",
      requestedPickupAt
    };
    const parsed = createTransferSchema.safeParse(request);
    if (!parsed.success) {
      setError(text("client.requestValidation"));
      return;
    }
    setError(null);
    try {
      const result = await createTransfer.mutateAsync(request);
      router.replace({
        pathname: "/(client)/transfers/[id]",
        params: { id: result.transferId }
      } as unknown as Href);
    } catch {
      setError(text("client.requestFailed"));
    }
  }

  return (
    <Screen testID="client-request-screen">
      <AppText variant="title">{text("client.requestTransfer")}</AppText>
      <AppText>{text("client.pickup")}</AppText>
      {(locations.data ?? []).map((location) => (
        <AppButton
          key={`origin-${location.id}`}
          label={`${originId === location.id ? "✓ " : ""}${location.name}`}
          onPress={() => {
            setOriginId(location.id);
            if (destinationId === location.id) setDestinationId("");
          }}
        />
      ))}
      <AppText>{text("client.destination")}</AppText>
      {availableDestinations.map((location) => (
        <AppButton
          key={`destination-${location.id}`}
          label={`${destinationId === location.id ? "✓ " : ""}${location.name}`}
          onPress={() => setDestinationId(location.id)}
        />
      ))}
      <AppInput
        label={text("client.passengerReference")}
        onChangeText={setPassengerReference}
        value={passengerReference}
      />
      <AppInput
        keyboardType="number-pad"
        label={text("client.passengerCount")}
        onChangeText={setPassengerCount}
        value={passengerCount}
      />
      <AppInput
        keyboardType="number-pad"
        label={text("client.luggageCount")}
        onChangeText={setLuggageCount}
        value={luggageCount}
      />
      <AppInput
        autoCapitalize="none"
        label={text("client.pickupTime")}
        onChangeText={setRequestedPickupAt}
        placeholder="2026-08-24T18:30:00+02:00"
        value={requestedPickupAt}
      />
      <AppButton
        label={text(
          isFlightRelated ? "client.removeFlight" : "client.addFlight"
        )}
        onPress={() => setFlightRelated((value) => !value)}
      />
      {isFlightRelated ? (
        <AppInput
          label={text("client.flightNumber")}
          onChangeText={setFlightNumber}
          value={flightNumber}
        />
      ) : null}
      <AppInput
        label={text("client.notes")}
        maxLength={2000}
        multiline
        numberOfLines={5}
        onChangeText={setNotes}
        value={notes}
      />
      <AppText tone="muted">{`${notes.length}/2000`}</AppText>
      {error ? <AppText tone="danger">{error}</AppText> : null}
      <AppCard>
        <AppButton
          disabled={createTransfer.isPending}
          label={text("client.submitRequest")}
          onPress={() => void submit()}
          variant="primary"
        />
      </AppCard>
    </Screen>
  );
}
