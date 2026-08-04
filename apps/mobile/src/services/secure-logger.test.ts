import { redactSensitiveValues } from "./secure-logger";

describe("secure mobile logger", () => {
  it("redacts nested auth material", () => {
    expect(
      redactSensitiveValues({
        event: "auth_state_changed",
        nested: {
          accessToken: "secret",
          email: "user@example.test"
        },
        password: "secret"
      })
    ).toEqual({
      event: "auth_state_changed",
      nested: {
        accessToken: "[REDACTED]",
        email: "[REDACTED]"
      },
      password: "[REDACTED]"
    });
  });
});
