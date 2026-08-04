import NetInfo from "@react-native-community/netinfo";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from "react";

export type NetworkStatus = "offline" | "online" | "unknown";

type NetworkContextValue = {
  refresh: () => Promise<NetworkStatus>;
  status: NetworkStatus;
};

const NetworkContext = createContext<NetworkContextValue | null>(null);

function resolveNetworkStatus(
  isConnected: boolean | null,
  isInternetReachable: boolean | null
): NetworkStatus {
  if (isConnected === false || isInternetReachable === false) {
    return "offline";
  }

  if (isConnected === true) {
    return "online";
  }

  return "unknown";
}

export function NetworkProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<NetworkStatus>("unknown");

  const refresh = useCallback(async () => {
    const state = await NetInfo.fetch();
    const nextStatus = resolveNetworkStatus(
      state.isConnected,
      state.isInternetReachable
    );
    setStatus(nextStatus);
    return nextStatus;
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setStatus(
        resolveNetworkStatus(state.isConnected, state.isInternetReachable)
      );
    });

    void NetInfo.fetch().then((state) => {
      setStatus(
        resolveNetworkStatus(state.isConnected, state.isInternetReachable)
      );
    });
    return unsubscribe;
  }, [refresh]);

  const value = useMemo(() => ({ refresh, status }), [refresh, status]);

  return (
    <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>
  );
}

export function useNetwork() {
  const context = useContext(NetworkContext);

  if (!context) {
    throw new Error("useNetwork must be used inside NetworkProvider");
  }

  return context;
}

export { resolveNetworkStatus };
