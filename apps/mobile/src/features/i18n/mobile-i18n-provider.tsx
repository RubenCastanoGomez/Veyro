import {
  defaultLocale,
  getDictionary,
  isLocale,
  translate,
  type Locale,
  type TranslationParameters
} from "@veyro/i18n";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useMemo,
  useState
} from "react";

type MobileI18nContextValue = {
  locale: Locale;
  setProfileLocale: (locale: string | null | undefined) => void;
  text: (key: string, parameters?: TranslationParameters) => string;
};

const MobileI18nContext = createContext<MobileI18nContextValue | null>(null);

export function resolveDeviceLocale(): Locale {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale;
    const base = locale.split("-")[0]?.toLowerCase();
    return isLocale(base) ? base : defaultLocale;
  } catch {
    return defaultLocale;
  }
}

export function MobileI18nProvider({ children }: PropsWithChildren) {
  const [locale, setLocale] = useState<Locale>(resolveDeviceLocale);

  const setProfileLocale = useCallback(
    (nextLocale: string | null | undefined) => {
      setLocale(isLocale(nextLocale) ? nextLocale : resolveDeviceLocale());
    },
    []
  );

  const value = useMemo<MobileI18nContextValue>(
    () => ({
      locale,
      setProfileLocale,
      text: (key, parameters) =>
        translate(getDictionary(locale), `mobile.${key}`, parameters)
    }),
    [locale, setProfileLocale]
  );

  return (
    <MobileI18nContext.Provider value={value}>
      {children}
    </MobileI18nContext.Provider>
  );
}

export function useMobileI18n() {
  const context = useContext(MobileI18nContext);

  if (!context) {
    throw new Error("useMobileI18n must be used inside MobileI18nProvider");
  }

  return context;
}
