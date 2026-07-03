import { describe, expect, it } from "vitest";

import {
  authCallbackRedirectDestination,
  normalizeAuthCallbackOtpType
} from "@/features/auth/callback";
import { safeRedirectPath } from "@/lib/security/tokens";

describe("auth redirect safety", () => {
  it("allows internal paths and preserves invite or join continuations", () => {
    expect(safeRedirectPath("/select-event")).toBe("/select-event");
    expect(safeRedirectPath("/invite/demo-token?step=accept")).toBe(
      "/invite/demo-token?step=accept"
    );
    expect(safeRedirectPath("/join/demo-token")).toBe("/join/demo-token");
  });

  it("blocks open redirects and script-like URLs", () => {
    expect(safeRedirectPath("https://evil.example")).toBeNull();
    expect(safeRedirectPath("//evil.example")).toBeNull();
    expect(safeRedirectPath("javascript:alert(1)")).toBeNull();
    expect(safeRedirectPath("data:text/html,boom")).toBeNull();
    expect(safeRedirectPath("/api/private")).toBeNull();
    expect(
      safeRedirectPath("/auth/callback?next=/client/dashboard")
    ).toBeNull();
  });

  it("normalizes Supabase email callback OTP types", () => {
    expect(normalizeAuthCallbackOtpType("signup")).toBe("signup");
    expect(normalizeAuthCallbackOtpType("recovery")).toBe("recovery");
    expect(normalizeAuthCallbackOtpType("invite")).toBe("invite");
    expect(normalizeAuthCallbackOtpType("magiclink")).toBe("magiclink");
    expect(normalizeAuthCallbackOtpType("email")).toBe("email");
    expect(normalizeAuthCallbackOtpType("email_change")).toBe("email_change");
    expect(normalizeAuthCallbackOtpType("email_change_current")).toBe(
      "email_change"
    );
    expect(normalizeAuthCallbackOtpType("email_change_new")).toBe(
      "email_change"
    );
    expect(normalizeAuthCallbackOtpType("unknown")).toBeNull();
    expect(normalizeAuthCallbackOtpType(null)).toBeNull();
  });

  it("sends recovery callbacks to reset password and preserves safe next paths", () => {
    expect(
      authCallbackRedirectDestination({ next: null, type: "recovery" })
    ).toBe("/reset-password");
    expect(
      authCallbackRedirectDestination({ next: null, type: "signup" })
    ).toBe("/select-event");
    expect(
      authCallbackRedirectDestination({
        next: "/invite/demo-token",
        type: "signup"
      })
    ).toBe("/invite/demo-token");
  });
});
