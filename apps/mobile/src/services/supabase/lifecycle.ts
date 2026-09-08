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
  let previousState = AppState.currentState;
  const handleStateChange = (state: AppStateStatus) => {
    if (state === "active") {
      startAutoRefresh();
      if (previousState !== "active") {
        onForeground();
      }
      previousState = state;
      return;
    }

    stopAutoRefresh();
    previousState = state;
  };

  if (previousState === "active") {
    startAutoRefresh();
  } else {
    stopAutoRefresh();
  }
  const subscription = AppState.addEventListener("change", handleStateChange);

  return () => {
    subscription.remove();
    stopAutoRefresh();
  };
}
