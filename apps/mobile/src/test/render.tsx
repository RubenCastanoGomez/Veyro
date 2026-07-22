import type { ReactElement } from "react";
import { render } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { MobileThemeProvider } from "@mobile/theme";

const initialMetrics = {
  frame: { height: 844, width: 390, x: 0, y: 0 },
  insets: { bottom: 34, left: 0, right: 0, top: 47 }
};

export function renderWithMobileProviders(element: ReactElement) {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <MobileThemeProvider>{element}</MobileThemeProvider>
    </SafeAreaProvider>
  );
}
