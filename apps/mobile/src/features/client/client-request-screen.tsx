import { router, type Href } from "expo-router";
import { useMemo, useState } from "react";
import { Switch, View } from "react-native";
import { useMobileTheme } from "@mobile/theme";

import type { ClientCreateTransferRequest } from "@veyro/api-contracts";
import { createTransferSchema } from "@veyro/validation";

import {
  AppButton,
  AppCard,
  AppDateTimeField,
  AppHeader,
  AppInput,
  AppSelect,
  AppStepper,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen
} from "@mobile/components";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { useNetwork } from "@mobile/features/network";

import { useClientLocations, useCreateClientTransfer } from "./client.queries";
import {
  composeLocalDateTime,
  useClientTransferDraft
} from "./client-request-draft";

export function ClientRequestScreen() {
  const event = useActiveEvent();
  const { text } = useMobileI18n();
  const network = useNetwork();
  const theme = useMobileTheme();
  const eventId = event.membership?.eventId ?? "";
  const eventTimeZone = event.membership?.timezone ?? "UTC";
  const locations = useClientLocations();
  const createTransfer = useCreateClientTransfer();
  const { clear, draft, isHydrated, setDraft } =
    useClientTransferDraft(eventId);
  const [locationSearch, setLocationSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const locationOptions = useMemo(() => {
    const query = locationSearch.trim().toLocaleLowerCase();
    return (locations.data ?? [])
      .filter(
        (location) =>
          !query ||
          location.name.toLocaleLowerCase().includes(query) ||
          location.address.toLocaleLowerCase().includes(query)
      )
      .map((location) => ({
        description: location.address,
        label: location.name,
        value: location.id
      }));
  }, [locationSearch, locations.data]);

  function update<Key extends keyof typeof draft>(
    key: Key,
    value: (typeof draft)[Key]
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function submit() {
    if (!event.membership || !isHydrated || network.status !== "online") {
      setError(text("client.requestRequiresConnection"));
      return;
    }
    const requestedPickupAt =
      draft.pickupMode === "now"
        ? null
        : composeLocalDateTime(
            draft.pickupDate,
            draft.pickupTime,
            event.membership.timezone
          );
    const flightScheduledArrival = draft.isFlightRelated
      ? composeLocalDateTime(
          draft.flightDate,
          draft.flightTime,
          event.membership.timezone
        )
      : null;
    const request: ClientCreateTransferRequest = {
      airline: draft.airline || null,
      destinationLocationId: draft.destinationId,
      eventId: event.membership.eventId,
      fitsStandardVehicle: draft.fitsStandardVehicle,
      flightNumber: draft.flightNumber || null,
      flightOrigin: draft.flightOrigin || null,
      flightScheduledArrival,
      flightTerminal: draft.flightTerminal || null,
      isFlightRelated: draft.isFlightRelated,
      luggageCount: draft.luggageCount,
      notes: draft.notes || null,
      originLocationId: draft.originId,
      passengerCount: draft.passengerCount,
      passengerReference: draft.passengerReference,
      pickupMode: draft.pickupMode,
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
      await clear();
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
      <AppHeader
        subtitle={text("client.requestSubtitle")}
        title={text("client.requestTransfer")}
      />
      {locations.isLoading || !isHydrated ? (
        <LoadingState label={text("client.loadingLocations")} />
      ) : locations.isError ? (
        <ErrorState
          message={text("client.locationsFailed")}
          onRetry={() => void locations.refetch()}
          retryLabel={text("common.retry")}
        />
      ) : !locations.data?.length ? (
        <EmptyState message={text("client.noLocations")} />
      ) : (
        <>
          <AppCard>
            <AppText variant="section">{text("ui.trip")}</AppText>
            <AppInput
              autoCapitalize="words"
              label={text("client.searchLocations")}
              onChangeText={setLocationSearch}
              value={locationSearch}
            />
            <AppSelect
              icon="radio-button-on-outline"
              label={text("client.pickup")}
              onValueChange={(value) => {
                update("originId", value);
                if (draft.destinationId === value) update("destinationId", "");
              }}
              options={locationOptions.filter(
                (option) => option.value !== draft.destinationId
              )}
              placeholder={text("client.selectPickup")}
              value={draft.originId}
            />
            <AppSelect
              icon="location-outline"
              label={text("client.destination")}
              onValueChange={(value) => update("destinationId", value)}
              options={locationOptions.filter(
                (option) => option.value !== draft.originId
              )}
              placeholder={text("client.selectDestination")}
              value={draft.destinationId}
            />
          </AppCard>

          <AppCard>
            <AppText variant="section">{text("ui.passengers")}</AppText>
            <AppInput
              autoCapitalize="words"
              label={text("client.passengerReference")}
              onChangeText={(value) => update("passengerReference", value)}
              returnKeyType="next"
              value={draft.passengerReference}
            />
            <AppStepper
              label={text("client.passengerCount")}
              max={99}
              min={1}
              onChange={(value) => update("passengerCount", value)}
              value={draft.passengerCount}
            />
            <AppStepper
              label={text("client.luggageCount")}
              max={20}
              onChange={(value) => update("luggageCount", value)}
              value={draft.luggageCount}
            />
            <AppSelect
              label={text("client.vehicleFit")}
              onValueChange={(value) => update("fitsStandardVehicle", value)}
              options={(["yes", "unsure", "no"] as const).map((value) => ({
                label: text(`client.vehicleFits.${value}`),
                value
              }))}
              placeholder={text("client.vehicleFit")}
              value={draft.fitsStandardVehicle}
            />
          </AppCard>

          <AppCard>
            <AppText variant="section">{text("ui.when")}</AppText>
            <AppSelect
              label={text("client.pickupTiming")}
              onValueChange={(value) => update("pickupMode", value)}
              options={(["now", "scheduled"] as const).map((value) => ({
                label: text(`client.pickupModes.${value}`),
                value
              }))}
              placeholder={text("client.pickupTiming")}
              value={draft.pickupMode}
            />
            {draft.pickupMode === "scheduled" ? (
              <>
                <AppDateTimeField
                  label={text("client.pickupDate")}
                  mode="date"
                  onChange={(value) => update("pickupDate", value)}
                  timeZone={eventTimeZone}
                  value={draft.pickupDate}
                />
                <AppDateTimeField
                  label={text("client.pickupTime")}
                  mode="time"
                  onChange={(value) => update("pickupTime", value)}
                  timeZone={eventTimeZone}
                  value={draft.pickupTime}
                />
              </>
            ) : null}
          </AppCard>

          <AppCard>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 16 }}
            >
              <AppText variant="section" style={{ flex: 1 }}>
                {text("client.flight")}
              </AppText>
              <Switch
                accessibilityLabel={text("client.flight")}
                value={draft.isFlightRelated}
                onValueChange={(value) => update("isFlightRelated", value)}
                trackColor={{
                  true: theme.colors.primary,
                  false: theme.colors.border
                }}
              />
            </View>
            {draft.isFlightRelated ? (
              <>
                <AppInput
                  autoCapitalize="characters"
                  label={text("client.flightNumber")}
                  onChangeText={(value) => update("flightNumber", value)}
                  value={draft.flightNumber}
                />
                <AppInput
                  label={text("client.airline")}
                  onChangeText={(value) => update("airline", value)}
                  value={draft.airline}
                />
                <AppInput
                  label={text("client.flightOrigin")}
                  onChangeText={(value) => update("flightOrigin", value)}
                  value={draft.flightOrigin}
                />
                <AppInput
                  label={text("client.flightTerminal")}
                  onChangeText={(value) => update("flightTerminal", value)}
                  value={draft.flightTerminal}
                />
                <AppDateTimeField
                  label={text("client.flightDate")}
                  mode="date"
                  onChange={(value) => update("flightDate", value)}
                  timeZone={eventTimeZone}
                  value={draft.flightDate}
                />
                <AppDateTimeField
                  label={text("client.flightTime")}
                  mode="time"
                  onChange={(value) => update("flightTime", value)}
                  timeZone={eventTimeZone}
                  value={draft.flightTime}
                />
              </>
            ) : null}
          </AppCard>

          <AppCard>
            <AppInput
              label={text("client.notes")}
              maxLength={2000}
              multiline
              numberOfLines={5}
              onChangeText={(value) => update("notes", value)}
              style={{ minHeight: 120, textAlignVertical: "top" }}
              value={draft.notes}
            />
            <AppText tone="muted" variant="caption">
              {`${draft.notes.length}/2000`}
            </AppText>
            <AppText tone="muted" variant="caption">
              {text("common.sensitiveInfoHint")}
            </AppText>
          </AppCard>
        </>
      )}
      {error ? (
        <AppText accessibilityLiveRegion="polite" tone="danger">
          {error}
        </AppText>
      ) : null}
      <AppButton
        icon="arrow-forward-outline"
        loading={createTransfer.isPending}
        disabled={
          createTransfer.isPending ||
          !isHydrated ||
          network.status !== "online" ||
          !locations.data?.length
        }
        label={
          createTransfer.isPending
            ? text("client.submittingRequest")
            : text("client.submitRequest")
        }
        onPress={() => void submit()}
        variant="primary"
      />
      {network.status !== "online" ? (
        <AppText tone="muted" variant="caption">
          {text("client.draftSaved")}
        </AppText>
      ) : null}
    </Screen>
  );
}
