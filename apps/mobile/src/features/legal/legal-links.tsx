import { Linking, View } from "react-native";

import { AppButton, AppCard, AppText } from "@mobile/components";
import { publicConfig } from "@mobile/config/public-config";
import { useMobileI18n } from "@mobile/features/i18n";

const links = [
  ["privacy", "/privacy"],
  ["terms", "/terms"],
  ["cookies", "/cookies"],
  ["legalNotice", "/legal"],
  ["driverLocation", "/driver-location"]
] as const;

export function LegalLinks() {
  const { text } = useMobileI18n();

  async function open(path: string) {
    if (!publicConfig.apiBaseUrl) return;
    await Linking.openURL(new URL(path, publicConfig.apiBaseUrl).toString());
  }

  return (
    <AppCard>
      <AppText variant="title">{text("legal.mobileTitle")}</AppText>
      <AppText tone="muted">{text("legal.mobileDescription")}</AppText>
      <View style={{ gap: 8 }}>
        {links.map(([key, path]) => (
          <AppButton
            disabled={!publicConfig.apiBaseUrl}
            icon="open-outline"
            key={key}
            label={text(`legal.links.${key}`)}
            onPress={() => void open(path)}
            variant="tertiary"
          />
        ))}
      </View>
    </AppCard>
  );
}
