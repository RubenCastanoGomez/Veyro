import en from "~/messages/en.json";
import es from "~/messages/es.json";

import { defaultLocale, type Locale } from "./config";

export const dictionaries = {
  en,
  es
} as const;

export type Dictionary = typeof en;

function interpolate(value: string, params?: Record<string, string | number>) {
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
  params?: Record<string, string | number>
) {
  const value = lookup(dictionary, key);

  if (typeof value === "string") {
    return interpolate(value, params);
  }

  const fallbackValue = lookup(dictionaries[defaultLocale], key);

  if (typeof fallbackValue === "string") {
    if (process.env.NODE_ENV === "development") {
      console.warn(`Missing translation for "${key}".`);
    }

    return interpolate(fallbackValue, params);
  }

  if (process.env.NODE_ENV === "development") {
    console.warn(`Missing translation for "${key}".`);
  }

  return humanizeKey(key);
}

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
