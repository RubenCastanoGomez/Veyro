import { fireEvent } from "@testing-library/react-native";

import { renderWithMobileProviders } from "@mobile/test/render";

import { BootstrapScreen } from "./bootstrap-screen";

describe("BootstrapScreen", () => {
  it("renders a controlled bootstrap state and retries", async () => {
    const onRetry = jest.fn();

    const view = await renderWithMobileProviders(
      <BootstrapScreen
        description="Veyro could not finish startup."
        onRetry={onRetry}
        retryLabel="Try again"
        showRetry
        title="Veyro"
      />
    );

    expect(view.getByTestId("bootstrap-screen")).toBeOnTheScreen();
    expect(view.getByText("Veyro")).toBeOnTheScreen();
    expect(view.getByText("Veyro could not finish startup.")).toBeOnTheScreen();

    await fireEvent.press(view.getByRole("button", { name: "Try again" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
