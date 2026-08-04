import {
  createContext,
  type PropsWithChildren,
  useContext,
  useMemo
} from "react";

type UpgradeContextValue = {
  minimumSupportedVersion: string | null;
  status: "supported" | "upgrade_required";
};

const UpgradeContext = createContext<UpgradeContextValue | null>(null);

export function UpgradeProvider({ children }: PropsWithChildren) {
  const value = useMemo<UpgradeContextValue>(
    () => ({
      minimumSupportedVersion: null,
      status: "supported"
    }),
    []
  );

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
