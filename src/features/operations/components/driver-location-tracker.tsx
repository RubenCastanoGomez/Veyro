"use client";

import { LocateFixed, Square } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { updateDriverLocationAction } from "@/features/operations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";

import { ActionMessage } from "./action-message";

type DriverLocationTrackerProps = {
  driverId: string;
  eventId: string;
};

const updateIntervalMs = 15000;

export function DriverLocationTracker({
  driverId,
  eventId
}: DriverLocationTrackerProps) {
  const t = useT();
  const [isSharing, setIsSharing] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const intervalRef = useRef<number | null>(null);

  const sendCurrentPosition = useCallback(() => {
    if (!navigator.geolocation) {
      setResult({
        message: t("driver.geolocationUnsupported"),
        status: "error"
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        startTransition(async () => {
          const actionResult = await updateDriverLocationAction({
            accuracyMeters: position.coords.accuracy,
            driverId,
            eventId,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            recordedAt: new Date(position.timestamp).toISOString()
          });
          setResult(actionResult);
        });
      },
      () => {
        setResult({
          message: t("driver.geolocationFailed"),
          status: "error"
        });
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 10000
      }
    );
  }, [driverId, eventId, t]);

  function startSharing() {
    setIsSharing(true);
    sendCurrentPosition();
  }

  function stopSharing() {
    setIsSharing(false);
  }

  useEffect(() => {
    if (!isSharing) {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = window.setInterval(() => {
      sendCurrentPosition();
    }, updateIntervalMs);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isSharing, sendCurrentPosition]);

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Button
          disabled={isSharing || isPending}
          size="lg"
          type="button"
          onClick={startSharing}
        >
          <LocateFixed className="h-5 w-5" aria-hidden="true" />
          {t("driver.shareLocation")}
        </Button>
        <Button
          disabled={!isSharing}
          size="lg"
          type="button"
          variant="secondary"
          onClick={stopSharing}
        >
          <Square className="h-5 w-5" aria-hidden="true" />
          {t("driver.stopSharing")}
        </Button>
      </div>
      <p className="text-sm text-muted">
        {isSharing
          ? t("driver.locationSharingActive")
          : t("driver.locationSharingHelp")}
      </p>
      <ActionMessage result={result} />
    </div>
  );
}
