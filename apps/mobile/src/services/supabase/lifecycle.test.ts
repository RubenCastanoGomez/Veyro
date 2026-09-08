import { AppState } from "react-native";

import { subscribeToAuthLifecycle } from "./lifecycle";

describe("Supabase auth lifecycle", () => {
  it("starts in foreground, stops in background and cleans up", () => {
    const startAutoRefresh = jest.fn();
    const stopAutoRefresh = jest.fn();
    const onForeground = jest.fn();
    const listeners: ((state: "active" | "background") => void)[] = [];
    const remove = jest.fn();

    Object.defineProperty(AppState, "currentState", {
      configurable: true,
      value: "active"
    });
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_type, nextListener) => {
        listeners.push(
          nextListener as (state: "active" | "background") => void
        );
        return { remove };
      });

    const unsubscribe = subscribeToAuthLifecycle({
      onForeground,
      startAutoRefresh,
      stopAutoRefresh
    });

    expect(startAutoRefresh).toHaveBeenCalledTimes(1);
    expect(onForeground).not.toHaveBeenCalled();
    listeners[0]?.("background");
    expect(stopAutoRefresh).toHaveBeenCalledTimes(1);
    listeners[0]?.("active");
    expect(startAutoRefresh).toHaveBeenCalledTimes(2);
    expect(onForeground).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(stopAutoRefresh).toHaveBeenCalledTimes(2);
  });
});
