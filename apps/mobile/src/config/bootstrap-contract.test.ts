import {
  mobileBootstrapRequestSchema,
  mobileBootstrapResponseSchema
} from "@veyro/api-contracts";

describe("mobile bootstrap contract", () => {
  it("accepts only DTO-safe profile and membership fields", () => {
    expect(mobileBootstrapRequestSchema.parse({})).toEqual({});
    expect(
      mobileBootstrapResponseSchema.safeParse({
        memberships: [],
        user: {
          avatarUrl: null,
          fullName: "Demo",
          id: "44444444-4444-4444-8444-444444444444",
          preferredLanguage: "en"
        }
      }).success
    ).toBe(true);
    expect(
      mobileBootstrapResponseSchema.safeParse({
        memberships: [],
        session: { access_token: "must-not-be-accepted" },
        user: {
          avatarUrl: null,
          fullName: "Demo",
          id: "44444444-4444-4444-8444-444444444444",
          preferredLanguage: "en"
        }
      }).success
    ).toBe(false);
  });
});
