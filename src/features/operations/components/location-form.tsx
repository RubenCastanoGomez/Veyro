"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, Check, MapPin } from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import {
  createLocationAction,
  updateLocationAction
} from "@/features/operations/actions";
import type { ActionResult, LocationRow } from "@/features/operations/types";
import type { GeocodedLocation } from "@/features/geocoding/types";
import { useI18n, useT } from "@/i18n/client";
import { locationTypeLabel } from "@/i18n/labels";
import {
  createLocationSchema,
  updateLocationSchema
} from "@/lib/validation/operations";

import { ActionMessage } from "./action-message";
import { AddressAutocomplete } from "./address-autocomplete";
import { LocationPickerMap } from "./location-map-panel";

type CreateLocationFormValues = z.input<typeof createLocationSchema>;
type CreateLocationFormOutput = z.output<typeof createLocationSchema>;
type UpdateLocationFormValues = z.input<typeof updateLocationSchema>;
type UpdateLocationFormOutput = z.output<typeof updateLocationSchema>;

type LocationFormProps = {
  eventId: string;
  initialLocation?: LocationRow;
};

function roundCoordinate(value: number) {
  return Number(value.toFixed(6));
}

function locationToSelection(location: LocationRow): GeocodedLocation {
  const formattedAddress = location.formatted_address ?? location.address;

  return {
    city: location.city ?? undefined,
    country: location.country ?? undefined,
    countryCode: location.country_code ?? undefined,
    formattedAddress,
    id: location.place_id ?? location.id,
    label: formattedAddress,
    latitude: Number(location.latitude),
    longitude: Number(location.longitude),
    postalCode: location.postal_code ?? undefined,
    provider: location.geocoding_provider ?? "legacy",
    providerPlaceId: location.place_id ?? undefined,
    region: location.region ?? undefined
  };
}

export function LocationForm({ eventId, initialLocation }: LocationFormProps) {
  const t = useT();
  const { locale } = useI18n();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const isEditing = Boolean(initialLocation);
  const initialSelection = initialLocation
    ? locationToSelection(initialLocation)
    : null;
  const [selectedAddress, setSelectedAddress] =
    useState<GeocodedLocation | null>(initialSelection);
  const [addressText, setAddressText] = useState(
    initialSelection?.formattedAddress ?? ""
  );
  const [approximateAddress, setApproximateAddress] =
    useState<GeocodedLocation | null>(null);
  const [showDuplicateOverride, setShowDuplicateOverride] = useState(false);
  const schema = isEditing ? updateLocationSchema : createLocationSchema;
  const form = useForm<
    CreateLocationFormValues | UpdateLocationFormValues,
    unknown,
    CreateLocationFormOutput | UpdateLocationFormOutput
  >({
    defaultValues: {
      address: initialSelection?.formattedAddress ?? "",
      allowDuplicate: false,
      city: initialSelection?.city ?? null,
      country: initialSelection?.country ?? null,
      countryCode: initialSelection?.countryCode ?? null,
      eventId,
      formattedAddress: initialSelection?.formattedAddress ?? null,
      geocodingProvider: initialSelection?.provider ?? null,
      instructions: initialLocation?.instructions ?? null,
      isActive: initialLocation?.is_active ?? true,
      latitude: initialSelection?.latitude ?? "",
      locationId: initialLocation?.id,
      longitude: initialSelection?.longitude ?? "",
      markerAdjusted: initialLocation?.marker_adjusted ?? false,
      name: initialLocation?.name ?? "",
      placeId: initialSelection?.providerPlaceId ?? null,
      postalCode: initialSelection?.postalCode ?? null,
      region: initialSelection?.region ?? null,
      type: initialLocation?.type ?? "hotel"
    },
    resolver: zodResolver(schema)
  });
  const { handleSubmit, register, reset, control, setValue } = form;
  const latitude = useWatch({ control, name: "latitude" });
  const longitude = useWatch({ control, name: "longitude" });
  const markerAdjusted = Boolean(useWatch({ control, name: "markerAdjusted" }));
  const locationName = String(useWatch({ control, name: "name" }) ?? "");
  const point = useMemo(() => {
    if (
      latitude === "" ||
      latitude === null ||
      latitude === undefined ||
      longitude === "" ||
      longitude === null ||
      longitude === undefined
    ) {
      return null;
    }

    const nextLatitude = Number(latitude);
    const nextLongitude = Number(longitude);

    if (!Number.isFinite(nextLatitude) || !Number.isFinite(nextLongitude)) {
      return null;
    }

    return {
      latitude: nextLatitude,
      longitude: nextLongitude
    };
  }, [latitude, longitude]);
  const focusKey =
    selectedAddress?.providerPlaceId ??
    selectedAddress?.id ??
    initialLocation?.id ??
    "empty";

  function setNullableValue(
    key:
      | "city"
      | "country"
      | "countryCode"
      | "formattedAddress"
      | "geocodingProvider"
      | "placeId"
      | "postalCode"
      | "region",
    value: string | null | undefined
  ) {
    setValue(key, value ?? null, {
      shouldDirty: true,
      shouldValidate: false
    });
  }

  function applySelectedAddress(address: GeocodedLocation) {
    setSelectedAddress(address);
    setAddressText(address.formattedAddress);
    setApproximateAddress(null);
    setShowDuplicateOverride(false);
    setValue("address", address.formattedAddress, {
      shouldDirty: true,
      shouldValidate: true
    });
    setNullableValue("formattedAddress", address.formattedAddress);
    setValue("latitude", roundCoordinate(address.latitude), {
      shouldDirty: true,
      shouldValidate: true
    });
    setValue("longitude", roundCoordinate(address.longitude), {
      shouldDirty: true,
      shouldValidate: true
    });
    setNullableValue("city", address.city);
    setNullableValue("region", address.region);
    setNullableValue("postalCode", address.postalCode);
    setNullableValue("country", address.country);
    setNullableValue("countryCode", address.countryCode);
    setNullableValue("placeId", address.providerPlaceId);
    setNullableValue("geocodingProvider", address.provider);
    setValue("markerAdjusted", false, {
      shouldDirty: true,
      shouldValidate: false
    });
    setValue("allowDuplicate", false, {
      shouldDirty: true,
      shouldValidate: false
    });
  }

  function onAddressTextChange(value: string) {
    setAddressText(value);
    setShowDuplicateOverride(false);
    setValue("address", value, {
      shouldDirty: true,
      shouldValidate: false
    });

    if (selectedAddress && value !== selectedAddress.formattedAddress) {
      setSelectedAddress(null);
      setApproximateAddress(null);
      setNullableValue("formattedAddress", null);
      setNullableValue("city", null);
      setNullableValue("region", null);
      setNullableValue("postalCode", null);
      setNullableValue("country", null);
      setNullableValue("countryCode", null);
      setNullableValue("placeId", null);
      setNullableValue("geocodingProvider", null);
      setValue("latitude", "", {
        shouldDirty: true,
        shouldValidate: false
      });
      setValue("longitude", "", {
        shouldDirty: true,
        shouldValidate: false
      });
      setValue("markerAdjusted", false, {
        shouldDirty: true,
        shouldValidate: false
      });
    }
  }

  function onPointChange(nextPoint: { latitude: number; longitude: number }) {
    setValue("latitude", roundCoordinate(nextPoint.latitude), {
      shouldDirty: true,
      shouldValidate: true
    });
    setValue("longitude", roundCoordinate(nextPoint.longitude), {
      shouldDirty: true,
      shouldValidate: true
    });
    setValue("markerAdjusted", true, {
      shouldDirty: true,
      shouldValidate: false
    });
  }

  useEffect(() => {
    if (!markerAdjusted || !point) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      const params = new URLSearchParams({
        latitude: String(point.latitude),
        locale,
        longitude: String(point.longitude)
      });

      try {
        const response = await fetch(`/api/geocoding/reverse?${params}`, {
          signal: controller.signal
        });

        if (!response.ok) {
          return;
        }

        const payload = (await response.json()) as {
          result?: GeocodedLocation | null;
        };

        setApproximateAddress(payload.result ?? null);
      } catch {
        if (!controller.signal.aborted) {
          setApproximateAddress(null);
        }
      }
    }, 650);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [locale, markerAdjusted, point]);

  function useApproximateAddress() {
    if (!approximateAddress) {
      return;
    }

    applySelectedAddress({
      ...approximateAddress,
      latitude: point?.latitude ?? approximateAddress.latitude,
      longitude: point?.longitude ?? approximateAddress.longitude
    });
    setValue("markerAdjusted", true, {
      shouldDirty: true,
      shouldValidate: false
    });
  }

  function onSubmit(
    values: CreateLocationFormOutput | UpdateLocationFormOutput
  ) {
    setShowDuplicateOverride(false);
    startTransition(async () => {
      const actionResult = isEditing
        ? await updateLocationAction({
            ...values,
            eventId,
            locationId: initialLocation?.id
          })
        : await createLocationAction({ ...values, eventId });

      setResult(actionResult);

      if (
        actionResult.status === "error" &&
        actionResult.message === t("actions.similarLocationExists")
      ) {
        setShowDuplicateOverride(true);
      }

      if (actionResult.status === "success" && !isEditing) {
        setSelectedAddress(null);
        setAddressText("");
        setApproximateAddress(null);
        reset({
          address: "",
          allowDuplicate: false,
          city: null,
          country: null,
          countryCode: null,
          eventId,
          formattedAddress: null,
          geocodingProvider: null,
          instructions: null,
          isActive: true,
          latitude: "",
          longitude: "",
          markerAdjusted: false,
          name: "",
          placeId: null,
          postalCode: null,
          region: null,
          type: "hotel"
        });
      }
    });
  }

  return (
    <form
      className="grid min-w-0 gap-4 material-elevated rounded-panel p-4"
      onSubmit={handleSubmit(onSubmit)}
    >
      <div>
        <h2 className="text-base font-semibold text-ink">
          {isEditing ? t("locations.editTitle") : t("locations.newTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {isEditing
            ? t("locations.editDescription")
            : t("locations.newDescription")}
        </p>
      </div>

      <input type="hidden" value={eventId} {...register("eventId")} />
      {initialLocation ? (
        <input
          type="hidden"
          value={initialLocation.id}
          {...register("locationId")}
        />
      ) : null}
      <input type="hidden" {...register("address")} />
      <input type="hidden" {...register("formattedAddress")} />
      <input type="hidden" {...register("latitude")} />
      <input type="hidden" {...register("longitude")} />
      <input type="hidden" {...register("city")} />
      <input type="hidden" {...register("region")} />
      <input type="hidden" {...register("postalCode")} />
      <input type="hidden" {...register("country")} />
      <input type="hidden" {...register("countryCode")} />
      <input type="hidden" {...register("placeId")} />
      <input type="hidden" {...register("geocodingProvider")} />
      <input type="hidden" {...register("markerAdjusted")} />
      <input type="hidden" {...register("allowDuplicate")} />

      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <Input label={t("common.name")} required {...register("name")} />
        <SelectField label={t("locations.type")} {...register("type")}>
          <option value="hotel">{locationTypeLabel(t, "hotel")}</option>
          <option value="airport">{locationTypeLabel(t, "airport")}</option>
          <option value="venue">{locationTypeLabel(t, "venue")}</option>
          <option value="standby">{locationTypeLabel(t, "standby")}</option>
          <option value="restaurant">
            {locationTypeLabel(t, "restaurant")}
          </option>
          <option value="parking">{locationTypeLabel(t, "parking")}</option>
          <option value="other">{locationTypeLabel(t, "other")}</option>
        </SelectField>

        <AddressAutocomplete
          selectedAddress={selectedAddress}
          value={addressText}
          onChange={onAddressTextChange}
          onSelect={applySelectedAddress}
        />

        <Textarea
          className="md:col-span-2"
          label={t("locations.instructions")}
          {...register("instructions")}
        />
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input
            className="h-4 w-4 rounded border-line text-action"
            type="checkbox"
            {...register("isActive")}
          />
          {t("common.active")}
        </label>
      </div>

      <LocationPickerMap
        focusKey={focusKey}
        markerAdjusted={markerAdjusted}
        name={locationName}
        point={point}
        onPointChange={onPointChange}
      />

      {selectedAddress ? (
        <div className="rounded-2xl border border-action/30 bg-action/10 p-3 text-sm text-ink">
          <p className="flex items-center gap-2 font-semibold">
            <Check className="h-4 w-4 text-action" aria-hidden="true" />
            {t("locations.selectedAddress")}
          </p>
          <p className="mt-1 text-muted">{selectedAddress.formattedAddress}</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-warning/35 bg-warning/10 p-3 text-sm text-warning">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {t("locations.selectSuggestionRequired")}
          </p>
        </div>
      )}

      {markerAdjusted && approximateAddress ? (
        <div className="grid gap-2 rounded-2xl border border-line bg-panel p-3 text-sm">
          <p className="font-semibold text-ink">
            {t("locations.approximateAddress")}
          </p>
          <p className="text-muted">{approximateAddress.formattedAddress}</p>
          <Button
            className="justify-self-start"
            size="sm"
            type="button"
            variant="glass"
            onClick={useApproximateAddress}
          >
            {t("locations.useThisAddress")}
          </Button>
        </div>
      ) : null}

      {showDuplicateOverride ? (
        <label className="flex items-start gap-3 rounded-2xl border border-warning/35 bg-warning/10 p-3 text-sm text-warning">
          <input
            className="mt-1 h-4 w-4 rounded border-line text-action"
            type="checkbox"
            onChange={(event) =>
              setValue("allowDuplicate", event.target.checked, {
                shouldDirty: true,
                shouldValidate: false
              })
            }
          />
          <span>{t("locations.saveDuplicateAnyway")}</span>
        </label>
      ) : null}

      <ActionMessage result={result} />

      <div>
        <Button disabled={isPending} type="submit">
          <MapPin className="h-4 w-4" aria-hidden="true" />
          {isPending
            ? t("common.saving")
            : isEditing
              ? t("locations.update")
              : t("locations.create")}
        </Button>
      </div>
    </form>
  );
}
