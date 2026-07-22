import { router, Slot } from "expo-router";
import { act, renderRouter, waitFor } from "expo-router/testing-library";
import { Text } from "react-native";

describe("Expo Router shell", () => {
  it("resolves the bootstrap route and navigates into a role tree", async () => {
    const result = renderRouter(
      {
        _layout: () => <Slot />,
        bootstrap: () => <Text>Bootstrap route</Text>,
        "(driver)/_layout": () => <Slot />,
        "(driver)/home": () => <Text>Driver route</Text>
      },
      { initialUrl: "/bootstrap" }
    );

    await result;
    expect(result.getPathname()).toBe("/bootstrap");

    await act(async () => {
      router.push("/(driver)/home");
    });

    await waitFor(() => {
      expect(result.getPathname()).toBe("/home");
    });
  });
});
