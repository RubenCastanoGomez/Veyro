import { getPublicRejectionReason } from "./client-rejection-reason";

describe("getPublicRejectionReason", () => {
  it("keeps supported public rejection reasons", () => {
    expect(getPublicRejectionReason("invalid_route_details")).toBe(
      "invalid_route_details"
    );
  });

  it("does not expose unknown internal reason codes", () => {
    expect(getPublicRejectionReason("assignment_provider_trace_42")).toBe(
      "other"
    );
  });
});
