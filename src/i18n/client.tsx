"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState
} from "react";

import {
  defaultLocale,
  localeCookieName,
  resolveLocale,
  type Locale
} from "./config";
import { getDictionary, translate, type Dictionary } from "./dictionaries";
import { cn } from "@/lib/utils/cn";

type I18nContextValue = {
  dictionary: Dictionary;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

type I18nProviderProps = {
  children: React.ReactNode;
  dictionary: Dictionary;
  locale: Locale;
};

export function I18nProvider({
  children,
  dictionary: initialDictionary,
  locale: initialLocale
}: I18nProviderProps) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const dictionary = useMemo(() => getDictionary(locale), [locale]);

  const setLocale = useCallback(
    (nextLocale: Locale) => {
      const resolved = resolveLocale(nextLocale);

      setLocaleState(resolved);
      window.localStorage.setItem(localeCookieName, resolved);
      document.cookie = `${localeCookieName}=${resolved}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = resolved;
      router.refresh();
    },
    [router]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      dictionary: dictionary ?? initialDictionary,
      locale,
      setLocale,
      t: (key, params) =>
        translate(dictionary ?? initialDictionary, key, params)
    }),
    [dictionary, initialDictionary, locale, setLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);

  if (!context) {
    const fallbackDictionary = getDictionary(defaultLocale);

    return {
      dictionary: fallbackDictionary,
      locale: defaultLocale,
      setLocale: () => undefined,
      t: (key: string, params?: Record<string, string | number>) =>
        translate(fallbackDictionary, key, params)
    } satisfies I18nContextValue;
  }

  return context;
}

type LanguageSwitcherProps = {
  className?: string;
  compact?: boolean;
};

export function LanguageSwitcher({
  className,
  compact = false
}: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useI18n();
  const nextLocale = locale === "en" ? "es" : "en";

  if (compact) {
    return (
      <button
        aria-label={`${t("common.language")}: ${locale.toUpperCase()}`}
        className={cn(
          "focus-ring inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-line/70 bg-panel/78 text-sm font-semibold text-ink shadow-soft outline-none backdrop-blur-xl transition-colors hover:bg-panel",
          className
        )}
        title={`${t("common.language")}: ${locale.toUpperCase()}`}
        type="button"
        onClick={() => setLocale(nextLocale)}
      >
        {locale.toUpperCase()}
      </button>
    );
  }

  return (
    <label
      className={cn(
        "flex items-center gap-2 text-sm font-semibold text-muted",
        className
      )}
    >
      <span>{t("common.language")}</span>
      <select
        aria-label={t("common.language")}
        className="focus-ring h-10 min-w-0 flex-1 rounded-2xl border border-line/70 bg-panel/78 px-3 text-sm font-semibold text-ink shadow-soft outline-none backdrop-blur-xl"
        value={locale}
        onChange={(event) => setLocale(resolveLocale(event.target.value))}
      >
        <option value="en">{t("common.english")}</option>
        <option value="es">{t("common.spanish")}</option>
      </select>
    </label>
  );
}

export function useT() {
  return useI18n().t;
}
