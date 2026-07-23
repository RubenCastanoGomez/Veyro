import { StyleSheet, View } from "react-native";

import { MOBILE_API_VERSION } from "@veyro/api-contracts";

import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
import {
  hasRequiredServiceConfiguration,
  publicConfig,
  sharedPackageProbe
} from "@mobile/config";

import {
  navigationDestinations,
  type StructuralRoute
} from "./navigation-destinations";
import { mobileText } from "./mobile-copy";

type BootstrapScreenProps = {
  onNavigate: (route: StructuralRoute) => void;
};

export function BootstrapScreen({ onNavigate }: BootstrapScreenProps) {
  return (
    <Screen testID="bootstrap-screen">
      <View style={styles.heading}>
        <AppText variant="title">{mobileText("bootstrap.title")}</AppText>
        <AppText tone="muted">{mobileText("bootstrap.description")}</AppText>
      </View>

      <AppCard>
        <AppText>
          {mobileText("bootstrap.environment", {
            environment: publicConfig.appEnvironment
          })}
        </AppText>
        <AppText tone="muted" variant="caption">
          {mobileText("bootstrap.apiVersion", {
            version: MOBILE_API_VERSION
          })}
        </AppText>
        <AppText tone="muted" variant="caption">
          {mobileText("bootstrap.packagesReady", {
            locale: sharedPackageProbe.defaultLocale
          })}
        </AppText>
        <AppText
          testID="service-configuration-status"
          tone={hasRequiredServiceConfiguration ? "muted" : "danger"}
          variant="caption"
        >
          {mobileText(
            hasRequiredServiceConfiguration
              ? "bootstrap.configurationReady"
              : "bootstrap.configurationIncomplete"
          )}
        </AppText>
      </AppCard>

      <View style={styles.navigation}>
        {navigationDestinations.map((destination, index) => (
          <AppButton
            key={destination.route}
            label={mobileText(`destinations.${destination.key}`)}
            onPress={() => onNavigate(destination.route)}
            variant={index === 0 ? "primary" : "secondary"}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    gap: 8
  },
  navigation: {
    gap: 8
  }
});
