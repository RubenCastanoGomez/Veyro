"use client";

import { MapPin, Play, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  endShiftAction,
  selectDriverStandbyAction,
  startShiftAction
} from "@/features/operations/actions";
import type {
  ActionResult,
  DriverRow,
  DriverShiftRow,
  LocationRow
} from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { locationTypeLabel } from "@/i18n/labels";

import { ActionMessage } from "./action-message";

type DriverShiftControlsProps = {
  activeTransferCount: number;
  currentShift: DriverShiftRow | null;
  driver: DriverRow;
  locations: LocationRow[];
};

const standbyLocationTypes = new Set(["hotel", "airport", "venue", "standby"]);

function formatDuration(startedAt: string | null) {
  if (!startedAt) {
    return "00:00:00";
  }

  const elapsedSeconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000)
  );
  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export function DriverShiftControls({
  activeTransferCount,
  currentShift,
  driver,
  locations
}: DriverShiftControlsProps) {
  const t = useT();
  const router = useRouter();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const isShiftActive = currentShift?.status === "active";
  const standbyLocations = useMemo(
    () =>
      locations.filter(
        (location) =>
          location.is_active && standbyLocationTypes.has(location.type)
      ),
    [locations]
  );
  const [selectedLocationId, setSelectedLocationId] = useState(
    driver.standby_location_id ?? standbyLocations[0]?.id ?? ""
  );
  const [duration, setDuration] = useState("00:00:00");

  useEffect(() => {
    if (!isShiftActive) {
      return;
    }

    function updateDuration() {
      setDuration(formatDuration(currentShift?.started_at ?? null));
    }

    const initialUpdate = window.setTimeout(updateDuration, 0);
    const interval = window.setInterval(updateDuration, 1000);

    return () => {
      window.clearTimeout(initialUpdate);
      window.clearInterval(interval);
    };
  }, [currentShift?.started_at, isShiftActive]);

  function runAction(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      const actionResult = await action();
      setResult(actionResult);

      if (actionResult.status === "success") {
        router.refresh();
      }
    });
  }

  if (!currentShift || !isShiftActive) {
    return (
      <div className="grid gap-3">
        <div className="rounded-panel border border-line bg-panel/70 p-4">
          <p className="text-sm font-medium text-muted">
            {t("driver.shiftStatus")}
          </p>
          <p className="mt-2 text-lg font-semibold text-ink">
            {t("driver.offShift")}
          </p>
          <p className="mt-1 text-sm leading-6 text-muted">
            {t("driver.offShiftHelp")}
          </p>
        </div>
        <Button
          disabled={isPending}
          size="lg"
          type="button"
          onClick={() => runAction(startShiftAction)}
        >
          <Play className="h-5 w-5" aria-hidden="true" />
          {t("driver.startShift")}
        </Button>
        <ActionMessage result={result} />
      </div>
    );
  }

  const effectiveSelectedLocationId =
    selectedLocationId || standbyLocations[0]?.id || "";
  const selectedLocation = standbyLocations.find(
    (location) => location.id === effectiveSelectedLocationId
  );
  const canEndShift = activeTransferCount === 0;

  return (
    <div className="grid gap-4">
      <div className="rounded-panel border border-line bg-panel/70 p-4">
        <p className="text-sm font-medium text-muted">
          {t("driver.shiftActiveSince", {
            time: new Intl.DateTimeFormat(undefined, {
              timeStyle: "short"
            }).format(new Date(currentShift.started_at))
          })}
        </p>
        <p className="mt-2 text-3xl font-semibold text-ink">{duration}</p>
        <p className="mt-2 text-sm leading-6 text-muted">
          {t("driver.currentDuration")}
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
        <label className="grid gap-2 text-sm font-medium text-ink">
          <span>{t("driver.chooseStandby")}</span>
          <select
            className="focus-ring h-12 rounded-2xl border border-line/70 bg-panel/86 px-3 text-sm text-ink shadow-soft outline-none"
            disabled={standbyLocations.length === 0 || isPending}
            value={effectiveSelectedLocationId}
            onChange={(event) => setSelectedLocationId(event.target.value)}
          >
            {standbyLocations.length === 0 ? (
              <option value="">{t("driver.noStandbyLocations")}</option>
            ) : null}
            {standbyLocations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name} · {locationTypeLabel(t, location.type)}
              </option>
            ))}
          </select>
        </label>
        <Button
          disabled={!effectiveSelectedLocationId || isPending}
          size="lg"
          type="button"
          variant="secondary"
          onClick={() =>
            runAction(() =>
              selectDriverStandbyAction({
                driverId: driver.id,
                standbyLocationId: effectiveSelectedLocationId,
                standbyMode: "general_availability"
              })
            )
          }
        >
          <MapPin className="h-5 w-5" aria-hidden="true" />
          {t("driver.standbyAt", {
            location: selectedLocation?.name ?? "standby"
          })}
        </Button>
      </div>

      {selectedLocation?.instructions ? (
        <p className="rounded-2xl border border-line bg-surface px-3 py-2 text-sm leading-6 text-muted">
          {selectedLocation.instructions}
        </p>
      ) : null}

      <div className="grid gap-2">
        {!canEndShift ? (
          <p className="rounded-2xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm font-medium text-warning">
            {t("driver.endShiftBlocked")}
          </p>
        ) : null}
        <Button
          disabled={isPending || !canEndShift}
          size="lg"
          type="button"
          variant="danger"
          onClick={() => {
            if (window.confirm(t("driver.confirmEndShift"))) {
              runAction(endShiftAction);
            }
          }}
        >
          <Square className="h-5 w-5" aria-hidden="true" />
          {t("driver.endShift")}
        </Button>
      </div>

      <ActionMessage result={result} />
    </div>
  );
}
