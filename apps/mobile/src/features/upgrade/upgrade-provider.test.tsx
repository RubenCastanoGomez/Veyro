import { AppState, Text, type AppStateStatus } from "react-native";
import { act, render, waitFor } from "@testing-library/react-native";

import { UpgradeProvider, useUpgradeStatus } from "./upgrade-provider";

jest.mock("@mobile/config", () => ({
  publicConfig: { apiBaseUrl: "https://api.example.test" }
}));

function Probe() {
  const policy = useUpgradeStatus();
  return <Text testID="status">{policy.status}</Text>;
}

describe("mandatory update provider", () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it("remains resolving while a slow policy request is pending", async () => {
    jest.spyOn(global, "fetch").mockReturnValue(new Promise(() => undefined));
    const view = await render(
      <UpgradeProvider>
        <Probe />
      </UpgradeProvider>
    );
    expect(view.getByTestId("status")).toHaveTextContent("resolving");
  });

  it("blocks versions below the server minimum", async () => {
    jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          android: { latest: "2.0.0", minimum: "2.0.0" },
          ios: { latest: "2.0.0", minimum: "2.0.0" }
        }),
        { status: 200 }
      )
    );
    const view = await render(
      <UpgradeProvider>
        <Probe />
      </UpgradeProvider>
    );
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("upgrade_required")
    );
  });

  it("settles safely when policy service is unavailable", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("network"));
    const view = await render(
      <UpgradeProvider>
        <Probe />
      </UpgradeProvider>
    );
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("supported")
    );
  });

  it("bounds an unavailable policy request instead of leaving bootstrap stuck", async () => {
    jest.useFakeTimers();
    const fetch = jest
      .spyOn(global, "fetch")
      .mockReturnValue(new Promise(() => undefined));
    const view = await render(
      <UpgradeProvider>
        <Probe />
      </UpgradeProvider>
    );
    await act(async () => {
      jest.advanceTimersByTime(10_000);
    });
    expect(view.getByTestId("status")).toHaveTextContent("supported");
    expect(fetch.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });

  it("rechecks on foreground and preserves a confirmed block through network failure", async () => {
    let onChange!: (state: AppStateStatus) => void;
    const remove = jest.fn();
    jest
      .spyOn(AppState, "addEventListener")
      .mockImplementation((_event, callback) => {
        onChange = callback;
        return { remove };
      });
    const policy = (minimum: string) =>
      new Response(
        JSON.stringify({
          android: { minimum, latest: minimum },
          ios: { minimum, latest: minimum }
        }),
        { status: 200 }
      );
    jest
      .spyOn(global, "fetch")
      .mockResolvedValueOnce(policy("0.0.0"))
      .mockResolvedValueOnce(policy("99.0.0"))
      .mockRejectedValueOnce(new Error("offline"));
    const view = await render(
      <UpgradeProvider>
        <Probe />
      </UpgradeProvider>
    );
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("supported")
    );
    await act(async () => onChange("active"));
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("upgrade_required")
    );
    await act(async () => onChange("active"));
    expect(view.getByTestId("status")).toHaveTextContent("upgrade_required");
    await view.unmount();
    expect(remove).toHaveBeenCalled();
  });
});
