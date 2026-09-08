import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import { useEffect } from "react";
import { Pressable, Text } from "react-native";

import type {
  MobileEventMembership,
  MobileUserProfile
} from "@veyro/api-contracts";
import type { Database } from "@veyro/database-types";

import { EventProvider, useActiveEvent } from "./event-context-provider";
import { EventContextServiceError } from "./event-context.service";

const mockFetchProfile = jest.fn();
const mockFetchMemberships = jest.fn();
const mockPreferenceGet = jest.fn();
const mockPreferenceSet = jest.fn();
const mockPreferenceClear = jest.fn();
const mockSetProfileLocale = jest.fn();
let mockNetworkStatus = "online";
let triggerRefresh: (() => Promise<unknown>) | null = null;
const mockUser = {
  id: "11111111-1111-4111-8111-111111111111"
};

jest.mock("@mobile/features/auth/auth-provider", () => ({
  useAuth: () => ({
    status: "authenticated",
    user: mockUser
  })
}));

jest.mock("@mobile/features/network", () => ({
  useNetwork: () => ({ status: mockNetworkStatus })
}));

jest.mock("@mobile/features/i18n", () => ({
  useMobileI18n: () => ({ setProfileLocale: mockSetProfileLocale })
}));

jest.mock("./event-context.service", () => {
  const actual = jest.requireActual("./event-context.service");
  return {
    ...actual,
    fetchMobileMemberships: (...args: unknown[]) =>
      mockFetchMemberships(...args),
    fetchMobileProfile: (...args: unknown[]) => mockFetchProfile(...args)
  };
});

jest.mock("./active-event-preference", () => ({
  activeEventPreference: {
    clear: (...args: unknown[]) => mockPreferenceClear(...args),
    get: (...args: unknown[]) => mockPreferenceGet(...args),
    set: (...args: unknown[]) => mockPreferenceSet(...args)
  }
}));

const profile: MobileUserProfile = {
  avatarUrl: null,
  fullName: "Demo Driver",
  id: "11111111-1111-4111-8111-111111111111",
  preferredLanguage: "es"
};

function membership(
  role: MobileEventMembership["role"],
  index = 1
): MobileEventMembership {
  const id = String(index).repeat(8);
  return {
    endsAt: null,
    eventId: `${id}-${id.slice(0, 4)}-4${id.slice(1, 4)}-8${id.slice(1, 4)}-${id}${id.slice(0, 4)}`,
    eventName: `Event ${index}`,
    eventStatus: "active",
    membershipId: `${id}-${id.slice(0, 4)}-4${id.slice(1, 4)}-8${id.slice(1, 4)}-${id}${id.slice(0, 4)}`,
    organizationId: `${id}-${id.slice(0, 4)}-4${id.slice(1, 4)}-8${id.slice(1, 4)}-${id}${id.slice(0, 4)}`,
    organizationName: "Organization",
    role,
    startsAt: null,
    status: "active",
    timezone: "Europe/Madrid"
  };
}

function EventProbe() {
  const event = useActiveEvent();

  useEffect(() => {
    triggerRefresh = event.refreshMemberships;
    return () => {
      triggerRefresh = null;
    };
  }, [event.refreshMemberships]);

  return (
    <>
      <Text testID="status">{event.status}</Text>
      <Text testID="role">{event.membership?.role ?? "none"}</Text>
      <Text testID="count">{event.availableMemberships.length}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void event.refreshMemberships()}
      >
        <Text>refresh</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          void event.selectEvent(event.availableMemberships[0]?.eventId ?? "")
        }
      >
        <Text>select</Text>
      </Pressable>
    </>
  );
}

async function renderEventProvider() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: {
              gcTime: Number.POSITIVE_INFINITY,
              retry: false,
              staleTime: 30_000
            }
          }
        })
      }
    >
      <EventProvider client={{} as SupabaseClient<Database>}>
        <EventProbe />
      </EventProvider>
    </QueryClientProvider>
  );
}

describe("EventProvider", () => {
  beforeEach(() => {
    mockNetworkStatus = "online";
    triggerRefresh = null;
    mockFetchProfile.mockReset().mockResolvedValue(profile);
    mockFetchMemberships.mockReset().mockResolvedValue([membership("driver")]);
    mockPreferenceGet.mockReset().mockResolvedValue(null);
    mockPreferenceSet.mockReset().mockResolvedValue(undefined);
    mockPreferenceClear.mockReset().mockResolvedValue(undefined);
    mockSetProfileLocale.mockReset();
  });

  it("loads profile and auto-selects a single authorized event", async () => {
    const view = await renderEventProvider();

    await waitFor(() => {
      expect(view.getByTestId("status")).toHaveTextContent("ready");
      expect(view.getByTestId("role")).toHaveTextContent("driver");
    });
    expect(mockSetProfileLocale).toHaveBeenCalledWith("es");
    expect(mockPreferenceSet).toHaveBeenCalled();
  });

  it.each(["client", "driver", "coordinator"] as const)(
    "derives the %s role from the membership",
    async (role) => {
      mockFetchMemberships.mockResolvedValue([membership(role)]);
      const view = await renderEventProvider();

      await waitFor(() =>
        expect(view.getByTestId("role")).toHaveTextContent(role)
      );
    }
  );

  it("requires selection for multiple events and restores only a valid preference", async () => {
    const first = membership("client", 1);
    const second = membership("coordinator", 2);
    mockFetchMemberships.mockResolvedValue([first, second]);
    mockPreferenceGet.mockResolvedValue(second.eventId);
    const validView = await renderEventProvider();

    await waitFor(() =>
      expect(validView.getByTestId("role")).toHaveTextContent("coordinator")
    );
    await validView.unmount();

    mockPreferenceGet.mockResolvedValue("99999999-9999-4999-8999-999999999999");
    const invalidView = await renderEventProvider();
    await waitFor(() =>
      expect(invalidView.getByTestId("status")).toHaveTextContent(
        "selecting_event"
      )
    );
    expect(mockPreferenceClear).toHaveBeenCalled();
  });

  it("marks users without memberships as unauthorized", async () => {
    mockFetchMemberships.mockResolvedValue([]);
    const view = await renderEventProvider();

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthorized")
    );
  });

  it("does not load private context while offline", async () => {
    mockNetworkStatus = "offline";
    const view = await renderEventProvider();

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("offline")
    );
    expect(mockFetchProfile).not.toHaveBeenCalled();
  });

  it("waits for a known network state before loading private context", async () => {
    mockNetworkStatus = "unknown";
    const view = await renderEventProvider();

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("idle")
    );
    expect(mockFetchProfile).not.toHaveBeenCalled();
  });

  it("handles a missing profile and supports retry after recoverable errors", async () => {
    mockFetchProfile.mockRejectedValueOnce(
      new EventContextServiceError("profile_not_found")
    );
    const view = await renderEventProvider();
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthorized")
    );

    await fireEvent.press(view.getByRole("button", { name: "refresh" }));
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("ready")
    );
  });

  it("bypasses cached authorization data during an explicit refresh", async () => {
    const view = await renderEventProvider();

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("ready")
    );
    expect(mockFetchMemberships).toHaveBeenCalledTimes(1);

    mockFetchMemberships.mockResolvedValueOnce([]);
    await fireEvent.press(view.getByRole("button", { name: "refresh" }));

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthorized")
    );
    expect(mockFetchMemberships).toHaveBeenCalledTimes(2);
  });

  it("deduplicates overlapping authorization refreshes without entering an error state", async () => {
    let resolveProfile: (value: MobileUserProfile) => void = () => {};
    mockFetchProfile.mockReturnValueOnce(
      new Promise<MobileUserProfile>((resolve) => {
        resolveProfile = resolve;
      })
    );
    const view = await renderEventProvider();

    await waitFor(() => expect(mockFetchProfile).toHaveBeenCalledTimes(1));
    await act(async () => {
      const refreshPromise = triggerRefresh?.();
      resolveProfile(profile);
      await refreshPromise;
    });

    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("ready")
    );
    expect(mockFetchProfile).toHaveBeenCalledTimes(1);
    expect(mockFetchMemberships).toHaveBeenCalledTimes(1);
  });

  it("makes a newly granted membership visible immediately", async () => {
    mockFetchMemberships.mockResolvedValueOnce([]);
    const view = await renderEventProvider();
    await waitFor(() =>
      expect(view.getByTestId("status")).toHaveTextContent("unauthorized")
    );

    mockFetchMemberships.mockResolvedValueOnce([membership("client")]);
    await fireEvent.press(view.getByRole("button", { name: "refresh" }));

    await waitFor(() => {
      expect(view.getByTestId("status")).toHaveTextContent("ready");
      expect(view.getByTestId("role")).toHaveTextContent("client");
    });
  });

  it("reconciles a role change immediately", async () => {
    const event = membership("driver");
    const view = await renderEventProvider();
    await waitFor(() =>
      expect(view.getByTestId("role")).toHaveTextContent("driver")
    );

    mockFetchMemberships.mockResolvedValueOnce([
      { ...event, role: "coordinator" }
    ]);
    await fireEvent.press(view.getByRole("button", { name: "refresh" }));

    await waitFor(() =>
      expect(view.getByTestId("role")).toHaveTextContent("coordinator")
    );
  });
});
