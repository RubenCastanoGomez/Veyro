import { AppState, type AppStateStatus } from "react-native";

type AuthLifecycleOptions = {
  onForeground: () => void;
  startAutoRefresh: () => void;
  stopAutoRefresh: () => void;
};

export function subscribeToAuthLifecycle({
  onForeground,
  startAutoRefresh,
  stopAutoRefresh
}: AuthLifecycleOptions) {
  const handleStateChange = (state: AppStateStatus) => {
    if (state === "active") {
      startAutoRefresh();
      onForeground();
      return;
    }

    stopAutoRefresh();
  };

  handleStateChange(AppState.currentState);
  const subscription = AppState.addEventListener("change", handleStateChange);

  return () => {
    subscription.remove();
    stopAutoRefresh();
  };
}
