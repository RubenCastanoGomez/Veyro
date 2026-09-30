import { fireEvent } from "@testing-library/react-native";
import { Alert } from "react-native";
import { getDictionary, translate, type Locale } from "@veyro/i18n";

import { renderWithMobileProviders } from "@mobile/test/render";
import { DriverHomeScreen } from "./driver-home-screen";
import { DriverTransferDetailScreen } from "./driver-transfer-detail-screen";

let mockLocale: Locale = "en";
let mockPending = false;
const mockPush = jest.fn();
const mockTransition = jest.fn();
const mockRefetchHome = jest.fn();
const mockHasAcknowledgedNotice = jest.fn();
const mockAcknowledgeNotice = jest.fn();
const mockTracking = {
  status: "active",
  start: jest.fn(),
  stop: jest.fn(),
  resume: jest.fn(),
  update: jest.fn(),
  openSettings: jest.fn()
};
const mockTransfer = {
  id: "fixture-transfer",
  status: "assigned",
  allowedActions: ["confirm"],
  requestedPickupAt: "2026-08-31T09:30:00Z",
  origin: { name: "North entrance", address: "Pickup address" },
  destination: { name: "Event venue", address: "Destination address" },
  passengerReference: "Demo passenger",
  passengerCount: 2,
  luggageCount: 1,
  notes: "Call at arrival\nUse the accessible entrance",
  isFlightRelated: true,
  airline: "Demo airline",
  flightNumber: "QA100",
  flightTerminal: "T1",
  assignedVehicle: { make: "Demo", model: "Van", plate: "TEST" }
};
const defaultHomeData = {
  shift: {
    id: "fixture-shift",
    startedAt: "2026-08-31T08:00:00Z",
    durationSeconds: 3600
  },
  currentTransfer: mockTransfer,
  nextTransfer: null,
  activeIncident: null,
  vehicle: mockTransfer.assignedVehicle,
  driverStatus: "available",
  activity: "available",
  lastLocationAt: new Date().toISOString()
};
let mockHome: Record<string, unknown> = {
  data: defaultHomeData,
  isError: false,
  isLoading: false,
  refetch: mockRefetchHome
};

jest.mock("expo-router", () => ({
  router: { push: (...args: unknown[]) => mockPush(...args), back: jest.fn() }
}));
jest.mock("@mobile/features/i18n", () => {
  const i18n = jest.requireActual<typeof import("@veyro/i18n")>("@veyro/i18n");
  return {
    useMobileI18n: () => ({
      text: (key: string, parameters?: Record<string, string | number>) =>
        i18n.translate(
          i18n.getDictionary(mockLocale),
          `mobile.${key}`,
          parameters
        )
    })
  };
});
jest.mock("@mobile/features/event-context", () => ({
  useActiveEvent: () => ({
    membership: {
      eventId: "11111111-1111-4111-8111-111111111111",
      eventName: "Demo event"
    }
  })
}));
jest.mock("@mobile/features/location", () => ({
  useDriverTracking: () => mockTracking
}));
jest.mock("@mobile/features/network", () => ({
  useNetwork: () => ({ status: "online" })
}));
jest.mock("./driver.queries", () => ({
  useDriverHome: () => mockHome,
  useStartDriverShift: () => ({ mutateAsync: jest.fn() }),
  useEndDriverShift: () => ({ mutateAsync: jest.fn() }),
  useDriverTransfer: () => ({ data: mockTransfer }),
  useTransitionDriverTransfer: () => ({
    isPending: mockPending,
    mutateAsync: mockTransition
  })
}));
jest.mock("./driver-location-notice.service", () => ({
  acknowledgeDriverLocationNotice: (...args: unknown[]) =>
    mockAcknowledgeNotice(...args),
  hasAcknowledgedDriverLocationNotice: (...args: unknown[]) =>
    mockHasAcknowledgedNotice(...args)
}));

function text(key: string) {
  return translate(getDictionary(mockLocale), `mobile.${key}`);
}

describe.each<Locale>(["en", "es"])(
  "Driver screen regression (%s)",
  (locale) => {
    beforeEach(() => {
      mockLocale = locale;
      mockPending = false;
      mockTransfer.allowedActions = ["confirm"];
      mockTransfer.status = "assigned";
      mockHome = {
        data: defaultHomeData,
        isError: false,
        isLoading: false,
        refetch: mockRefetchHome
      };
      jest.clearAllMocks();
      mockHasAcknowledgedNotice.mockResolvedValue(true);
      mockAcknowledgeNotice.mockResolvedValue(undefined);
    });

    it("shows an active service and only navigates from Home", async () => {
      const view = await renderWithMobileProviders(<DriverHomeScreen />);
      expect(view.getByText(text("driver.shiftActive"))).toBeOnTheScreen();
      expect(view.getByText("North entrance")).toBeOnTheScreen();
      expect(view.getByText("Event venue")).toBeOnTheScreen();
      expect(
        view.queryByRole("button", { name: text("driver.actions.confirm") })
      ).toBeNull();
      await fireEvent.press(
        view.getByRole("button", { name: text("driver.openService") })
      );
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/(driver)/transfers/[id]",
        params: { id: mockTransfer.id }
      });
      expect(mockTransition).not.toHaveBeenCalled();
    });

    it("retains notes, flight, map access and the authorized detail command", async () => {
      const view = await renderWithMobileProviders(
        <DriverTransferDetailScreen transferId={mockTransfer.id} />
      );
      expect(view.getByText(mockTransfer.notes)).toBeOnTheScreen();
      expect(view.getByText("Demo airline · QA100 · T1")).toBeOnTheScreen();
      await fireEvent.press(
        view.getByRole("button", { name: text("driver.openMap") })
      );
      expect(mockPush).toHaveBeenCalledWith({
        pathname: "/(driver)/transfers/[id]/map",
        params: { id: mockTransfer.id }
      });
      await fireEvent.press(
        view.getByRole("button", { name: text("driver.actions.confirm") })
      );
      expect(mockTransition).toHaveBeenCalledWith({
        expectedStatus: "assigned",
        nextStatus: "confirmed",
        transferId: mockTransfer.id
      });
    });

    it("disables detail actions while a command is pending", async () => {
      mockPending = true;
      const view = await renderWithMobileProviders(
        <DriverTransferDetailScreen transferId={mockTransfer.id} />
      );
      const action = view.getByRole("button", {
        name: text("driver.actions.confirm")
      });
      expect(action).toBeDisabled();
      await fireEvent.press(action);
      expect(mockTransition).not.toHaveBeenCalled();
    });

    it("preserves completion confirmation before running its command", async () => {
      mockTransfer.status = "passenger_on_board";
      mockTransfer.allowedActions = ["complete"];
      const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
      const view = await renderWithMobileProviders(
        <DriverTransferDetailScreen transferId={mockTransfer.id} />
      );
      await fireEvent.press(
        view.getByRole("button", { name: text("driver.actions.complete") })
      );
      expect(alert).toHaveBeenCalled();
      expect(mockTransition).not.toHaveBeenCalled();
      alert.mockRestore();
    });

    it("renders off-shift, no-transfer and no-vehicle states without failing", async () => {
      mockHome = {
        data: {
          ...defaultHomeData,
          activity: "off_shift",
          currentTransfer: null,
          nextTransfer: null,
          shift: null,
          vehicle: null
        },
        isError: false,
        isLoading: false,
        refetch: mockRefetchHome
      };
      const view = await renderWithMobileProviders(<DriverHomeScreen />);

      expect(view.getByText(text("driver.offShift"))).toBeOnTheScreen();
      expect(view.getByText(text("driver.noCurrentService"))).toBeOnTheScreen();
      expect(view.getByText(text("driver.noNextService"))).toBeOnTheScreen();
      expect(view.getByText(text("driver.noVehicle"))).toBeOnTheScreen();
    });

    it("shows and records the current location notice before first shift tracking", async () => {
      mockHome = {
        data: {
          ...defaultHomeData,
          currentTransfer: null,
          shift: null
        },
        isError: false,
        isLoading: false,
        refetch: mockRefetchHome
      };
      mockHasAcknowledgedNotice.mockResolvedValue(false);
      const view = await renderWithMobileProviders(<DriverHomeScreen />);

      await fireEvent.press(
        view.getByRole("button", { name: text("driver.startShift") })
      );
      expect(
        await view.findByText(text("legal.locationNotice.title"))
      ).toBeOnTheScreen();
      expect(
        view.getByText(
          locale === "es"
            ? "Cómo usa Veyro tu ubicación"
            : "How Veyro uses your location"
        )
      ).toBeOnTheScreen();
      expect(view.queryByText("Title")).toBeNull();
      await fireEvent.press(
        view.getByRole("button", {
          name: text("legal.locationNotice.acknowledge")
        })
      );
      expect(mockAcknowledgeNotice).toHaveBeenCalledWith(
        "11111111-1111-4111-8111-111111111111"
      );
    });

    it("renders a retryable error instead of an infinite loading state", async () => {
      mockHome = {
        data: null,
        isError: true,
        isLoading: false,
        refetch: mockRefetchHome
      };
      const view = await renderWithMobileProviders(<DriverHomeScreen />);

      await fireEvent.press(
        view.getByRole("button", { name: text("common.retry") })
      );
      expect(mockRefetchHome).toHaveBeenCalledTimes(1);
    });
  }
);
