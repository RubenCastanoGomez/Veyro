import { fireEvent } from "@testing-library/react-native";

import { MobileI18nProvider } from "@mobile/features/i18n";
import { renderWithMobileProviders } from "@mobile/test/render";

import { AppButton } from "./app-button";
import { AppHeader } from "./app-header";
import { AppInput } from "./app-input";
import { AppSelect } from "./app-select";
import { EmptyState, ErrorState, LoadingState } from "./app-state";
import { BrandLockup } from "./brand-lockup";
import { IconButton } from "./icon-button";
import { TripSummary } from "./trip-summary";

describe("mobile UI primitives", () => {
  it("renders the approved Veyro lockup with an accessible identity", async () => {
    const view = await renderWithMobileProviders(<BrandLockup />);

    expect(
      view.getByLabelText("VEYRO. Smart Event Mobility")
    ).toBeOnTheScreen();
    expect(view.getByText("VEYRO")).toBeOnTheScreen();
    expect(view.getByText("Smart Event Mobility")).toBeOnTheScreen();
  });

  it("keeps loading commands labelled and prevents duplicate taps", async () => {
    const onPress = jest.fn();
    const view = await renderWithMobileProviders(
      <AppButton
        icon="checkmark-outline"
        label="Save note"
        loading
        onPress={onPress}
      />
    );
    const button = view.getByRole("button", { name: "Save note" });
    expect(button).toBeDisabled();
    expect(button.props.accessibilityState.busy).toBe(true);
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("exposes icon controls with names rather than icon glyphs", async () => {
    const onPress = jest.fn();
    const view = await renderWithMobileProviders(
      <IconButton icon="locate-outline" label="Recenter" onPress={onPress} />
    );
    await fireEvent.press(view.getByRole("button", { name: "Recenter" }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("exposes detail back navigation", async () => {
    const onBack = jest.fn();
    const view = await renderWithMobileProviders(
      <AppHeader title="Service" backLabel="Back" onBack={onBack} />
    );
    await fireEvent.press(view.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("retains multiline notes and an associated label", async () => {
    const view = await renderWithMobileProviders(
      <AppInput label="Notes" multiline value={"First line\nSecond line"} />
    );
    expect(view.getByLabelText("Notes").props.value).toBe(
      "First line\nSecond line"
    );
  });

  it("shows loading, empty and retry states without hiding their meaning", async () => {
    const onRetry = jest.fn();
    const view = await renderWithMobileProviders(
      <>
        <LoadingState label="Loading services" />
        <EmptyState message="No upcoming services" />
        <ErrorState
          message="Could not load services"
          onRetry={onRetry}
          retryLabel="Retry"
        />
      </>
    );
    expect(view.getByText("Loading services")).toBeOnTheScreen();
    expect(view.getByText("No upcoming services")).toBeOnTheScreen();
    await fireEvent.press(view.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("selects a labelled option and closes the sheet", async () => {
    const onValueChange = jest.fn();
    const view = await renderWithMobileProviders(
      <MobileI18nProvider>
        <AppSelect
          label="Pickup"
          placeholder="Choose pickup"
          value=""
          options={[{ value: "hotel", label: "Hotel entrance" }]}
          onValueChange={onValueChange}
        />
      </MobileI18nProvider>
    );
    await fireEvent.press(view.getByRole("button", { name: "Pickup" }));
    await fireEvent.press(view.getByRole("button", { name: "Hotel entrance" }));
    expect(onValueChange).toHaveBeenCalledWith("hotel");
    expect(view.queryByRole("button", { name: "Hotel entrance" })).toBeNull();
  });

  it("keeps both long route labels available without truncating their content", async () => {
    const view = await renderWithMobileProviders(
      <TripSummary
        origin="North entrance, international arrivals terminal"
        destination="Convention centre, accessible passenger entrance"
        time="14:30"
      />
    );
    expect(
      view.getByText("North entrance, international arrivals terminal")
    ).toBeOnTheScreen();
    expect(
      view.getByText("Convention centre, accessible passenger entrance")
    ).toBeOnTheScreen();
  });
});
