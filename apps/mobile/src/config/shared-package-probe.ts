import { MOBILE_API_VERSION } from "@veyro/api-contracts";
import type { AppRole } from "@veyro/domain";
import { defaultLocale } from "@veyro/i18n";
import { signInSchema } from "@veyro/validation";

const structuralRole: AppRole = "driver";

export const sharedPackageProbe = {
  apiVersion: MOBILE_API_VERSION,
  defaultLocale,
  role: structuralRole,
  validationSchemaAvailable: typeof signInSchema.safeParse === "function"
} as const;
