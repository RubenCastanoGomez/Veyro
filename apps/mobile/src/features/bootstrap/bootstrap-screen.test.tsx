import { fireEvent } from "@testing-library/react-native";

import { renderWithMobileProviders } from "@mobile/test/render";

import { BootstrapScreen } from "./bootstrap-screen";

describe("BootstrapScreen", () => {
  it("renders the structural destinations and delegates navigation", async () => {
    const onNavigate = jest.fn();

    const view = await renderWithMobileProviders(
      <BootstrapScreen onNavigate={onNavigate} />
    );

    expect(view.getByTestId("bootstrap-screen")).toBeOnTheScreen();
    expect(view.getByText("Veyro mobile foundation")).toBeOnTheScreen();
    expect(
      view.getByText(
        "Service configuration is incomplete. The technical shell remains available."
      )
    ).toBeOnTheScreen();

    await fireEvent.press(view.getByRole("button", { name: "Driver" }));

    expect(onNavigate).toHaveBeenCalledWith("/(driver)/home");
  });
});
