import en from "../../messages/en.json";
import es from "../../messages/es.json";

export const locales = ["en", "es"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const localeCookieName = "veyro_locale";

export function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "es";
}

export function resolveLocale(value: string | null | undefined): Locale {
  if (isLocale(value)) {
    return value;
  }

  return defaultLocale;
}

export function localeFromAcceptLanguage(header: string | null): Locale {
  if (!header) {
    return defaultLocale;
  }

  const requested = header
    .split(",")
    .map((item) => item.trim().split(";")[0]?.toLowerCase())
    .filter(Boolean);

  for (const language of requested) {
    const base = language?.split("-")[0];

    if (isLocale(base)) {
      return base;
    }
  }

  return defaultLocale;
}

export const dictionaries = {
  en,
  es
} as const;

export type Dictionary = typeof en;
export type TranslationParameters = Record<string, string | number>;
export type TranslationOptions = {
  onMissingTranslation?: (key: string) => void;
};

function interpolate(value: string, params?: TranslationParameters) {
  if (!params) {
    return value;
  }

  return Object.entries(params).reduce(
    (nextValue, [key, paramValue]) =>
      nextValue.replaceAll(`{${key}}`, String(paramValue)),
    value
  );
}

function lookup(dictionary: Dictionary, key: string) {
  return key
    .split(".")
    .reduce<unknown>(
      (current, segment) =>
        current && typeof current === "object"
          ? (current as Record<string, unknown>)[segment]
          : undefined,
      dictionary
    );
}

function humanizeKey(key: string) {
  const lastSegment = key.split(".").at(-1) ?? key;

  return lastSegment
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function translate(
  dictionary: Dictionary,
  key: string,
  params?: TranslationParameters,
  options?: TranslationOptions
) {
  const value = lookup(dictionary, key);

  if (typeof value === "string") {
    return interpolate(value, params);
  }

  options?.onMissingTranslation?.(key);

  const fallbackValue = lookup(dictionaries[defaultLocale], key);

  if (typeof fallbackValue === "string") {
    return interpolate(fallbackValue, params);
  }

  return humanizeKey(key);
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
