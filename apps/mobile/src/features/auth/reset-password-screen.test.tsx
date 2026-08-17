import { fireEvent, waitFor } from "@testing-library/react-native";
import { renderWithMobileProviders } from "@mobile/test/render";
import { ResetPasswordScreen } from "./reset-password-screen";

const mockReplace = jest.fn();
const mockUpdateRecoveredPassword = jest.fn();
jest.mock("expo-router", () => ({
  Redirect: () => null,
  router: { replace: (...args: unknown[]) => mockReplace(...args) }
}));
jest.mock("@mobile/features/i18n", () => ({
  useMobileI18n: () => ({ text: (key: string) => key })
}));
jest.mock("./auth-provider", () => ({
  useAuth: () => ({
    cancelRecovery: jest.fn(async () => {}),
    recoveryLinkStatus: "ready",
    updateRecoveredPassword: mockUpdateRecoveredPassword
  })
}));

describe("reset password recovery", () => {
  it("validates confirmation and exits recovery after a successful reset", async () => {
    mockUpdateRecoveredPassword.mockResolvedValueOnce({ ok: true });
    const view = await renderWithMobileProviders(<ResetPasswordScreen />);
    await fireEvent.changeText(
      view.getByLabelText("auth.fields.newPassword"),
      "StrongPass123!"
    );
    await fireEvent.changeText(
      view.getByLabelText("auth.fields.confirmPassword"),
      "StrongPass123!"
    );
    await fireEvent.press(view.getByTestId("reset-password-submit"));
    await waitFor(() =>
      expect(mockUpdateRecoveredPassword).toHaveBeenCalledTimes(1)
    );
    expect(mockReplace).toHaveBeenCalledWith("/(auth)/login");
  });
});
