import {
  createContext,
  type PropsWithChildren,
  useContext,
  useMemo
} from "react";
import { useColorScheme } from "react-native";

import { resolveTheme, type MobileTheme } from "./tokens";

const ThemeContext = createContext<MobileTheme | null>(null);

export function MobileThemeProvider({ children }: PropsWithChildren) {
  const colorScheme = useColorScheme();
  const theme = useMemo(() => resolveTheme(colorScheme), [colorScheme]);

  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export function useMobileTheme() {
  const theme = useContext(ThemeContext);

  if (!theme) {
    throw new Error("useMobileTheme must be used inside MobileThemeProvider");
  }

  return theme;
}
