import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  AuthChangeEvent,
  Session,
  SupabaseClient
} from "@supabase/supabase-js";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { AppState, Pressable, Text } from "react-native";

import type { Database } from "@veyro/database-types";

import { AuthProvider, useAuth } from "./auth-provider";

let mockNetworkStatus = "online";

jest.mock("@mobile/features/network", () => ({
  useNetwork: () => ({ status: mockNetworkStatus })
}));

jest.mock("@mobile/features/location/tracking", () => ({
  stopDriverTracking: jest.fn(async () => undefined)
}));

const session = {
  access_token: "access",
  expires_at: Date.now() / 1000 + 3600,
  expires_in: 3600,
  refresh_token: "refresh",
  token_type: "bearer",
  user: {
    app_metadata: {},
    aud: "authenticated",
    created_at: "2026-01-01T00:00:00.000Z",
    id: "11111111-1111-4111-8111-111111111111",
    user_metadata: {}
  }
} as Session;

function createAuthClient(initialSession: Session | null) {
  let authListener:
    ((event: AuthChangeEvent, session: Session | null) => void) | null = null;
  const subscription = { unsubscribe: jest.fn() };
  const auth = {
    exchangeCodeForSession: jest.fn(async () => ({ error: null })),
    getSession: jest.fn(async () => ({
      data: { session: initialSession },
      error: null
    })),
    onAuthStateChange: jest.fn(
      (listener: (event: AuthChangeEvent, session: Session | null) => void) => {
        authListener = listener;
        return { data: { subscription } };
      }
    ),
    refreshSession: jest.fn(async () => ({
      data: { session: initialSession },
      error: null
    })),
    resetPasswordForEmail: jest.fn(async () => ({ error: null })),
    setSession: jest.fn(async () => ({ error: null })),
    signInWithPassword: jest.fn(async () => ({
      data: { session, user: session.user },
      error: null
    })),
    signOut: jest.fn(async () => ({ error: null })),
    startAutoRefresh: jest.fn(),
    stopAutoRefresh: jest.fn()
  };

  return {
    auth,
    client: { auth } as unknown as SupabaseClient<Database>,
    emit(event: AuthChangeEvent, nextSession: Session | null) {
      authListener?.(event, nextSession);
    },
    subscription
  };
}

function AuthProbe() {
  const auth = useAuth();

  return (
    <>
      <Text testID="status">{auth.status}</Text>
      <Text testID="user">{auth.user?.id ?? "none"}</Text>
      <Text testID="error">{auth.errorCode ?? "none"}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          void auth.signIn({
            email: "driver@example.test",
            password: "secret"
          })
        }
      >
        <Text>login</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => void auth.signOut()}>
        <Text>logout</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => void auth.refreshSession()}
      >
        <Text>refresh</Text>
      </Pressable>
    </>
  );
}

async function renderAuth(
  client: SupabaseClient<Database>,
  queryClient = new QueryClient()
) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider client={client}>
        <AuthProbe />
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("AuthProvider", () => {
  beforeEach(() => {
    mockNetworkStatus = "online";
  });

  it("restores an initial session and cleans subscriptions", async () => {
    const mock = createAuthClient(session);
    const view = await renderAuth(mock.client);

    await waitFor(() => {
      expect(view.getByTestId("status")).toHaveTextContent("authenticated");
      expect(view.getByTestId("user")).toHaveTextContent(session.user.id);
    });

    await view.unmount();
    expect(mock.subscription.unsubscribe).toHaveBeenCalledTimes(1);
    expect(mock.auth.stopAutoRefresh).toHaveBeenCalled();
  });

  it("starts unauthenticated, signs in and signs out locally", async () => {
    const mock = createAuthClient(null);
    const view = await renderAuth(mock.client);

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthenticated")
    );
    await fireEvent.press(view.getByRole("button", { name: "login" }));
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("authenticated")
    );
    expect(mock.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "driver@example.test",
      password: "secret"
    });

    await fireEvent.press(view.getByRole("button", { name: "logout" }));
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthenticated")
    );
    expect(view.getByTestId("user")).toHaveTextContent("none");
    expect(mock.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it("maps invalid login errors to a safe code", async () => {
    const mock = createAuthClient(null);
    mock.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: "Invalid login credentials", status: 400 }
    } as never);
    const view = await renderAuth(mock.client);

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthenticated")
    );
    await fireEvent.press(view.getByRole("button", { name: "login" }));
    await waitFor(() =>
      expect(view.getByTestId("error")).toHaveTextContent("invalid_credentials")
    );
  });

  it("reacts to auth events without doing async work in the callback", async () => {
    const mock = createAuthClient(null);
    const view = await renderAuth(mock.client);

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthenticated")
    );
    await act(async () => mock.emit("SIGNED_IN", session));
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("authenticated")
    );
    await act(async () => mock.emit("SIGNED_OUT", null));
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthenticated")
    );
  });

  it("clears private query data when a remote sign-out event arrives", async () => {
    const mock = createAuthClient(session);
    const queryClient = new QueryClient();
    queryClient.setQueryData(["mobile", "profile", session.user.id], {
      fullName: "Private profile"
    });
    const view = await renderAuth(mock.client, queryClient);

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("authenticated")
    );
    await act(async () => mock.emit("SIGNED_OUT", null));
    await waitFor(() => {
      expect(view.getByTestId("status")).toHaveTextContent("unauthenticated");
      expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    });
  });

  it("clears an expired session during refresh", async () => {
    const mock = createAuthClient(session);
    mock.auth.refreshSession.mockResolvedValueOnce({
      data: { session: null, user: null },
      error: { message: "Invalid refresh token", status: 401 }
    } as never);
    const view = await renderAuth(mock.client);

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("authenticated")
    );
    await fireEvent.press(view.getByRole("button", { name: "refresh" }));
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthenticated")
    );
  });

  it("handles a foreground refresh network rejection without losing the session", async () => {
    Object.defineProperty(AppState, "currentState", {
      configurable: true,
      value: "active"
    });
    const mock = createAuthClient(session);
    mock.auth.refreshSession.mockRejectedValueOnce(
      new TypeError("Network request failed")
    );
    const view = await renderAuth(mock.client);

    await waitFor(() => {
      expect(view.getByTestId("status")).toHaveTextContent("authenticated");
      expect(view.getByTestId("user")).toHaveTextContent(session.user.id);
      expect(view.getByTestId("error")).toHaveTextContent(
        "network_unavailable"
      );
    });
  });

  it.each(["offline", "unknown"])(
    "does not refresh the session while network status is %s",
    async (networkStatus) => {
      mockNetworkStatus = networkStatus;
      Object.defineProperty(AppState, "currentState", {
        configurable: true,
        value: "active"
      });
      const mock = createAuthClient(session);
      const view = await renderAuth(mock.client);

      await waitFor(() =>
        expect(view.getByTestId("status")).toHaveTextContent("authenticated")
      );
      expect(mock.auth.refreshSession).not.toHaveBeenCalled();
      expect(mock.auth.startAutoRefresh).not.toHaveBeenCalled();
    }
  );
});
