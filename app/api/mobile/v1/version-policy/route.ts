import { getServerEnv } from "@/config/env";
import { privateJsonResponse } from "@/lib/security/private-response";

export const dynamic = "force-dynamic";

export function GET() {
  const env = getServerEnv();
  return privateJsonResponse({
    android: {
      latest: env.MOBILE_LATEST_VERSION_ANDROID || null,
      minimum: env.MOBILE_MINIMUM_VERSION_ANDROID || null
    },
    ios: {
      latest: env.MOBILE_LATEST_VERSION_IOS || null,
      minimum: env.MOBILE_MINIMUM_VERSION_IOS || null
    }
  });
}
