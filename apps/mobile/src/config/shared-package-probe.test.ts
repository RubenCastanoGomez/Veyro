import { MOBILE_API_BASE_PATH, MOBILE_API_VERSION } from "@veyro/api-contracts";
import type { AppRole } from "@veyro/domain";
import { dictionaries, locales } from "@veyro/i18n";
import { signInSchema } from "@veyro/validation";

import { sharedPackageProbe } from "./shared-package-probe";

describe("shared workspace packages", () => {
  it("resolves all four @veyro packages without local copies", () => {
    const role: AppRole = "driver";

    expect(MOBILE_API_VERSION).toBe("v1");
    expect(MOBILE_API_BASE_PATH).toBe("/api/mobile/v1");
    expect(role).toBe(sharedPackageProbe.role);
    expect(locales).toEqual(["en", "es"]);
    expect(dictionaries.en.mobile.bootstrap.title).toBe(
      "Veyro mobile foundation"
    );
    expect(signInSchema.safeParse({ email: "", password: "" }).success).toBe(
      false
    );
  });
});
