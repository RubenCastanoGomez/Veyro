import { routeDestination } from "./driver-route";
import { externalNavigationUrl } from "./external-navigation";

const point = { latitude: 39.5696, longitude: 2.6502 };

describe("Driver navigation", () => {
  it("passes only coordinates and a bounded label", () => {
    const google = externalNavigationUrl("google", point, "Pickup");
    expect(google).toContain("destination=39.5696,2.6502");
    expect(google).not.toContain("notes");
    expect(google).not.toContain("phone");
    expect(externalNavigationUrl("waze", point, "Pickup")).toContain(
      "navigate=yes"
    );
  });

  it("changes the target only after pickup arrival", () => {
    const transfer = {
      origin: { name: "Pickup" },
      destination: { name: "Dropoff" }
    };
    expect(
      routeDestination({ ...transfer, status: "driver_en_route" } as never).name
    ).toBe("Pickup");
    expect(
      routeDestination({ ...transfer, status: "passenger_on_board" } as never)
        .name
    ).toBe("Dropoff");
  });
});
