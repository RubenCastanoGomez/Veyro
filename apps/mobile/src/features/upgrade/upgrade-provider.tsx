import {
  createContext,
  type PropsWithChildren,
  useContext,
  useEffect,
  useState
} from "react";
import { Platform } from "react-native";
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
    status: "supported"
  });

  useEffect(() => {
    if (!publicConfig.apiBaseUrl) return;
    const controller = new AbortController();
    void fetch(
      new URL("/api/mobile/v1/version-policy", publicConfig.apiBaseUrl),
      {
        headers: { Accept: "application/json" },
        signal: controller.signal
      }
    )
      .then(async (response) => {
        if (!response.ok) return;
        const policy = (await response.json()) as MobileVersionPolicyResponse;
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
      .catch(() => {});
    return () => controller.abort();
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
