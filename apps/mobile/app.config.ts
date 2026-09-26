import type { ConfigContext, ExpoConfig } from "expo/config";

const easProjectId = "7c713559-756e-4a23-a32c-f3be883aebf0";
const nativeBrandColors = {
  accent: "#2F7FD9",
  deepNavy: "#04162B"
} as const;

const appEnvironments = {
  development: {
    name: "Veyro Dev",
    scheme: "veyro-dev",
    bundleIdentifier: "com.veyro.app.dev"
  },
  staging: {
    name: "Veyro Staging",
    scheme: "veyro-staging",
    bundleIdentifier: "com.veyro.app.staging"
  },
  production: {
    name: "Veyro",
    scheme: "veyro",
    bundleIdentifier: "com.veyro.app"
  }
} as const;

type AppEnvironment = keyof typeof appEnvironments;

function resolveAppEnvironment(value: string | undefined): AppEnvironment {
  if (value === "staging" || value === "production") {
    return value;
  }

  return "development";
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const appEnvironment = resolveAppEnvironment(
    process.env.EXPO_PUBLIC_APP_ENV ?? process.env.VEYRO_APP_ENV
  );
  const environmentConfig = appEnvironments[appEnvironment];
  return {
    ...config,
    name: environmentConfig.name,
    owner: "rubencastano",
    slug: "veyro-mobile",
    version: "0.1.1",
    orientation: "portrait",
    scheme: environmentConfig.scheme,
    icon: "./assets/icon.png",
    userInterfaceStyle: "automatic",
    runtimeVersion: {
      policy: "appVersion"
    },
    updates: {
      url: `https://u.expo.dev/${easProjectId}`
    },
    ios: {
      supportsTablet: true,
      bundleIdentifier: environmentConfig.bundleIdentifier,
      infoPlist: {
        UIBackgroundModes: ["location", "remote-notification"]
      }
    },
    android: {
      package: environmentConfig.bundleIdentifier,
      permissions: [
        "ACCESS_COARSE_LOCATION",
        "ACCESS_FINE_LOCATION",
        "ACCESS_BACKGROUND_LOCATION",
        "FOREGROUND_SERVICE",
        "FOREGROUND_SERVICE_LOCATION",
        "POST_NOTIFICATIONS"
      ],
      predictiveBackGestureEnabled: false,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: nativeBrandColors.deepNavy,
        monochromeImage: "./assets/adaptive-icon.png"
      }
    },
    plugins: [
      "expo-router",
      "expo-dev-client",
      "expo-font",
      "@maplibre/maplibre-react-native",
      "@react-native-community/datetimepicker",
      [
        "expo-location",
        {
          isAndroidBackgroundLocationEnabled: true,
          isAndroidForegroundServiceEnabled: true,
          isIosBackgroundLocationEnabled: true,
          locationAlwaysAndWhenInUsePermission:
            "Allow Veyro to use your location during an active driver shift.",
          locationWhenInUsePermission:
            "Allow Veyro to use your location to coordinate your active transfer."
        }
      ],
      [
        "expo-notifications",
        {
          color: nativeBrandColors.accent,
          defaultChannel: "driver-operations"
        }
      ],
      [
        "expo-secure-store",
        {
          configureAndroidBackup: true
        }
      ],
      [
        "expo-sqlite",
        {
          enableFTS: false,
          useSQLCipher: true
        }
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-icon.png",
          imageWidth: 180,
          resizeMode: "contain",
          backgroundColor: nativeBrandColors.deepNavy,
          dark: {
            backgroundColor: nativeBrandColors.deepNavy
          }
        }
      ]
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      appEnvironment,
      appScheme: environmentConfig.scheme,
      eas: {
        projectId: easProjectId
      }
    }
  };
};
