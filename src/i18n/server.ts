import { cookies, headers } from "next/headers";

import {
  localeCookieName,
  localeFromAcceptLanguage,
  resolveLocale,
  type Locale
} from "./config";
import { getDictionary } from "./dictionaries";

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const stored = cookieStore.get(localeCookieName)?.value;

  if (stored) {
    return resolveLocale(stored);
  }

  const headerStore = await headers();

  return localeFromAcceptLanguage(headerStore.get("accept-language"));
}

export async function getServerDictionary() {
  const locale = await getServerLocale();

  return {
    dictionary: getDictionary(locale),
    locale
  };
}
