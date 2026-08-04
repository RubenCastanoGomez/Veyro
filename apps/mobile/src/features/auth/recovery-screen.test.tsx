import { fireEvent, waitFor } from "@testing-library/react-native";

import { renderWithMobileProviders } from "@mobile/test/render";

import { RecoveryScreen } from "./recovery-screen";

const mockRequestPasswordReset = jest.fn();

jest.mock("./auth-provider", () => ({
  useAuth: () => ({
    recoveryLinkStatus: "idle",
    requestPasswordReset: mockRequestPasswordReset
  })
}));

jest.mock("@mobile/features/i18n", () => ({
  useMobileI18n: () => ({
    text: (key: string) => key
  })
}));

jest.mock("expo-router", () => ({
  router: {
    replace: jest.fn()
  }
}));

describe("RecoveryScreen", () => {
  beforeEach(() => {
    mockRequestPasswordReset.mockReset();
  });

  it("validates email and always displays the generic success response", async () => {
    mockRequestPasswordReset.mockResolvedValue({ ok: true });
    const view = await renderWithMobileProviders(<RecoveryScreen />);

    await fireEvent.press(
      view.getByRole("button", { name: "auth.actions.sendRecovery" })
    );
    expect(view.getByText("auth.validation.email")).toBeOnTheScreen();

    await fireEvent.changeText(
      view.getByLabelText("auth.fields.email"),
      "client@example.test"
    );
    await fireEvent.press(
      view.getByRole("button", { name: "auth.actions.sendRecovery" })
    );

    await waitFor(() =>
      expect(view.getByText("auth.recovery.genericSuccess")).toBeOnTheScreen()
    );
    expect(mockRequestPasswordReset).toHaveBeenCalledWith(
      "client@example.test"
    );
  });
});
