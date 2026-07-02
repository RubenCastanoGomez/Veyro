import { describe, expect, it } from "vitest";

import {
  productDescription,
  productName,
  titleTemplate
} from "@/config/branding";

describe("Veyro branding", () => {
  it("defines product metadata constants", () => {
    expect(productName).toBe("Veyro");
    expect(titleTemplate).toBe("%s | Veyro");
    expect(productDescription).toContain("transfers");
    expect(productDescription).toContain("drivers");
    expect(productDescription).toContain("vehículos");
  });
});
