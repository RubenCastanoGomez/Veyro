import { secureStorage } from "@mobile/storage";

function preferenceKey(userId: string) {
  return `veyro.preference.active-event.${userId}`;
}

export const activeEventPreference = {
  clear(userId: string) {
    return secureStorage.removeItem(preferenceKey(userId));
  },
  get(userId: string) {
    return secureStorage.getItem(preferenceKey(userId));
  },
  set(userId: string, eventId: string) {
    return secureStorage.setItem(preferenceKey(userId), eventId);
  }
};
