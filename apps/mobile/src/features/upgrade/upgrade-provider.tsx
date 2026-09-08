import {
  createContext,
  type PropsWithChildren,
  useContext,
  useEffect,
  useState
} from "react";
import { AppState, Platform } from "react-native";
import Constants from "expo-constants";

import type { MobileVersionPolicyResponse } from "@veyro/api-contracts";
import { publicConfig } from "@mobile/config";
import { resolveVersionStatus, type VersionStatus } from "./version-policy";

type UpgradeContextValue = {
  minimumSupportedVersion: string | null;
  status: VersionStatus;
};

const UpgradeContext = createContext<UpgradeContextValue | null>(null);

export function UpgradeProvider({ children }: PropsWithChildren) {
  const [value, setValue] = useState<UpgradeContextValue>({
    minimumSupportedVersion: null,
    status: publicConfig.apiBaseUrl ? "resolving" : "supported"
  });

  useEffect(() => {
    if (!publicConfig.apiBaseUrl) return;
    let cancelRequest = () => {};
    const refresh = () => {
      cancelRequest();
      const controller = new AbortController();
      let current = true;
      const unavailable = () => {
        // An unavailable policy cannot revoke a previously confirmed block.
        setValue((previous) =>
          previous.status === "resolving"
            ? { minimumSupportedVersion: null, status: "supported" }
            : previous
        );
      };
      const timer = setTimeout(() => {
        if (!current) return;
        current = false;
        controller.abort();
        unavailable();
      }, 10_000);
      cancelRequest = () => {
        current = false;
        clearTimeout(timer);
        controller.abort();
      };
      void fetch(
        new URL("/api/mobile/v1/version-policy", publicConfig.apiBaseUrl),
        {
          headers: { Accept: "application/json" },
          signal: controller.signal
        }
      )
        .then(async (response) => {
          if (!response.ok) throw new Error("version_policy_unavailable");
          const policy = (await response.json()) as MobileVersionPolicyResponse;
          if (!current) return;
          const platform = Platform.OS === "ios" ? policy.ios : policy.android;
          setValue({
            minimumSupportedVersion: platform.minimum,
            status: resolveVersionStatus(
              Constants.expoConfig?.version ?? "0.0.0",
              platform.minimum,
              platform.latest
            )
          });
        })
        .catch(() => {
          if (current) unavailable();
        })
        .finally(() => clearTimeout(timer));
    };
    refresh();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => {
      cancelRequest();
      subscription.remove();
    };
  }, []);

  return (
    <UpgradeContext.Provider value={value}>{children}</UpgradeContext.Provider>
  );
}

export function useUpgradeStatus() {
  const context = useContext(UpgradeContext);

  if (!context) {
    throw new Error("useUpgradeStatus must be used inside UpgradeProvider");
  }

  return context;
}
