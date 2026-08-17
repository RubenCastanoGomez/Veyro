import { randomUUID } from "expo-crypto";

import { secureStorage } from "@mobile/storage";

const INSTALLATION_KEY = "veyro.mobile.installation.v1";

export async function getInstallationId() {
  const existing = await secureStorage.getItem(INSTALLATION_KEY);
  if (existing) return existing;
  const next = randomUUID();
  await secureStorage.setItem(INSTALLATION_KEY, next);
  return next;
}
