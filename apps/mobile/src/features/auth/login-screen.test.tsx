import { fireEvent, waitFor } from "@testing-library/react-native";

import { renderWithMobileProviders } from "@mobile/test/render";

import { LoginScreen } from "./login-screen";

const mockSignIn = jest.fn();
let mockStatus = "unauthenticated";

jest.mock("./auth-provider", () => ({
  useAuth: () => ({
    signIn: mockSignIn,
    status: mockStatus
  })
}));

jest.mock("@mobile/features/i18n", () => ({
  useMobileI18n: () => ({
    text: (key: string) => key
  })
}));

const mockReplace = jest.fn();
const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args)
  }
}));

describe("LoginScreen", () => {
  beforeEach(() => {
    mockStatus = "unauthenticated";
    mockSignIn.mockReset();
    mockReplace.mockReset();
    mockPush.mockReset();
  });

  it("validates fields and supports password-manager props", async () => {
    const view = await renderWithMobileProviders(<LoginScreen />);
    const password = view.getByLabelText("auth.fields.password");

    expect(password.props.autoComplete).toBe("current-password");
    expect(password.props.textContentType).toBe("password");
    await fireEvent.press(view.getByTestId("login-submit"));
    expect(view.getByText("auth.validation.email")).toBeOnTheScreen();
    expect(view.getByText("auth.validation.password")).toBeOnTheScreen();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("submits once and shows only a generic provider error", async () => {
    let resolveSignIn!: (value: {
      code: "invalid_credentials";
      ok: false;
    }) => void;
    mockSignIn.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSignIn = resolve;
      })
    );
    const view = await renderWithMobileProviders(<LoginScreen />);

    await fireEvent.changeText(
      view.getByLabelText("auth.fields.email"),
      "driver@example.test"
    );
    await fireEvent.changeText(
      view.getByLabelText("auth.fields.password"),
      "secret"
    );
    await fireEvent.press(view.getByTestId("login-submit"));
    await fireEvent.press(view.getByTestId("login-submit"));
    expect(mockSignIn).toHaveBeenCalledTimes(1);

    resolveSignIn({ code: "invalid_credentials", ok: false });
    await waitFor(() =>
      expect(view.getByText("auth.errors.invalidCredentials")).toBeOnTheScreen()
    );
  });
});
