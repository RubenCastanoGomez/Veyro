import {
  type PropsWithChildren,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
import { AppState } from "react-native";

import type { TransferStatus } from "@veyro/domain";

import { useActiveEvent } from "@mobile/features/event-context/event-context-provider";
import { useMobileI18n } from "@mobile/features/i18n";
import { useNetwork } from "@mobile/features/network";

import {
  flushPendingDriverLocation,
  getDriverTrackingStatus,
  openLocationSettings,
  startDriverTracking,
  stopDriverTracking
} from "./tracking";
import { isDriverLocationAuthorizationError } from "./location-client";

export type DriverTrackingUiStatus = "active" | "denied" | "idle" | "limited";

type Value = {
  openSettings: () => Promise<void>;
  refresh: () => Promise<void>;
  resume: (status: TransferStatus | null) => Promise<boolean>;
  start: (status: TransferStatus | null) => Promise<boolean>;
  status: DriverTrackingUiStatus;
  stop: () => Promise<void>;
  update: (status: TransferStatus | null) => Promise<void>;
};

const Context = createContext<Value | null>(null);

export function DriverTrackingProvider({ children }: PropsWithChildren) {
  const event = useActiveEvent();
  const { text } = useMobileI18n();
  const network = useNetwork();
  const [status, setStatus] = useState<DriverTrackingUiStatus>("idle");
  const transferStatusRef = useRef<TransferStatus | null | undefined>(
    undefined
  );
  const eventId =
    event.membership?.role === "driver" ? event.membership.eventId : null;

  const refresh = useCallback(async () => {
    const next = await getDriverTrackingStatus();
    setStatus(
      next.running
        ? next.background === "granted"
          ? "active"
          : "limited"
        : next.foreground === "denied"
          ? "denied"
          : "idle"
    );
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  useEffect(() => {
    if (!eventId && ["active", "limited"].includes(status)) {
      void stopDriverTracking().then(() => setStatus("idle"));
    }
  }, [eventId, status]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);
  useEffect(() => {
    if (network.status !== "online") return;

    void flushPendingDriverLocation().catch((error: unknown) => {
      if (isDriverLocationAuthorizationError(error)) {
        void stopDriverTracking().then(() => setStatus("idle"));
      }
    });
  }, [network.status]);
  useEffect(
    () => () => {
      void stopDriverTracking();
    },
    []
  );

  const value = useMemo<Value>(
    () => ({
      openSettings: openLocationSettings,
      refresh,
      resume: async (transferStatus) => {
        if (!eventId) return false;
        try {
          const result = await startDriverTracking(eventId, transferStatus, {
            notificationBody: text("driver.trackingNotificationBody"),
            notificationTitle: text("driver.trackingNotificationTitle"),
            requestPermissions: false
          });
          setStatus(result.status);
          if (result.started) transferStatusRef.current = transferStatus;
          return result.started;
        } catch {
          setStatus("denied");
          return false;
        }
      },
      start: async (transferStatus) => {
        if (!eventId) return false;
        try {
          const result = await startDriverTracking(eventId, transferStatus, {
            notificationBody: text("driver.trackingNotificationBody"),
            notificationTitle: text("driver.trackingNotificationTitle")
          });
          setStatus(result.status);
          if (result.started) transferStatusRef.current = transferStatus;
          return result.started;
        } catch {
          setStatus("denied");
          return false;
        }
      },
      status,
      stop: async () => {
        await stopDriverTracking();
        transferStatusRef.current = undefined;
        setStatus("idle");
      },
      update: async (transferStatus) => {
        if (!eventId) return;
        const current = await getDriverTrackingStatus();
        if (!current.running) return;
        if (transferStatusRef.current === transferStatus) return;
        const result = await startDriverTracking(eventId, transferStatus, {
          notificationBody: text("driver.trackingNotificationBody"),
          notificationTitle: text("driver.trackingNotificationTitle"),
          requestPermissions: false
        });
        if (result.started) transferStatusRef.current = transferStatus;
        setStatus(result.status);
      }
    }),
    [eventId, refresh, status, text]
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useDriverTracking() {
  const value = useContext(Context);
  if (!value)
    throw new Error(
      "useDriverTracking must be used inside DriverTrackingProvider"
    );
  return value;
}
