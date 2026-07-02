import { describe, expect, it } from "vitest";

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
  });
});
