import { describe, expect, it } from "vitest";

import {
  brandColors,
  productDescription,
  productName,
  productTagline,
  productWordmark,
  titleTemplate
} from "@/config/branding";

describe("Veyro branding", () => {
  it("defines product metadata constants", () => {
    expect(productName).toBe("Veyro");
    expect(productWordmark).toBe("VEYRO");
    expect(productTagline).toBe("Smart Event Mobility");
    expect(titleTemplate).toBe("%s | Veyro");
    expect(productDescription).toContain(productTagline);
    expect(brandColors).toEqual({
      accent: "#2F7FD9",
      deepNavy: "#04162B",
      navy: "#0A2342",
      warmWhite: "#F7F4EC"
    });
  });
});
