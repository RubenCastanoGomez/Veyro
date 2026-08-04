import type { ConfigContext, ExpoConfig } from "expo/config";

const easProjectId = "7c713559-756e-4a23-a32c-f3be883aebf0";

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
    version: "0.1.0",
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
      bundleIdentifier: environmentConfig.bundleIdentifier
    },
    android: {
      package: environmentConfig.bundleIdentifier,
      predictiveBackGestureEnabled: false,
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#071316"
      }
    },
    plugins: [
      "expo-router",
      "expo-dev-client",
      [
        "expo-secure-store",
        {
          configureAndroidBackup: true
        }
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-icon.png",
          imageWidth: 180,
          resizeMode: "contain",
          backgroundColor: "#F4F8FA",
          dark: {
            backgroundColor: "#071316"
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
