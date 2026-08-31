import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";

import { signInSchema } from "@veyro/validation";

import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  Screen
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

import { useAuth } from "./auth-provider";
import type { AuthErrorCode } from "./auth.types";

const authErrorKeys: Record<AuthErrorCode, string> = {
  invalid_credentials: "auth.errors.invalidCredentials",
  missing_configuration: "auth.errors.missingConfiguration",
  network_unavailable: "auth.errors.network",
  rate_limited: "auth.errors.rateLimited",
  session_expired: "auth.errors.sessionExpired",
  unexpected: "auth.errors.unexpected"
};

export function LoginScreen() {
  const auth = useAuth();
  const { text } = useMobileI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (auth.status === "authenticated") {
      router.replace("/bootstrap");
    }
  }, [auth.status]);

  async function handleSubmit() {
    if (submitting) {
      return;
    }

    const parsed = signInSchema.safeParse({ email, password });

    if (!parsed.success) {
      const nextErrors: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "email") {
          nextErrors.email = text("auth.validation.email");
        } else if (field === "password") {
          nextErrors.password = text("auth.validation.password");
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    setSubmitError(null);
    const result = await auth.signIn(parsed.data);
    setSubmitting(false);

    if (result.ok) {
      router.replace("/bootstrap");
      return;
    }

    setSubmitError(text(authErrorKeys[result.code]));
  }

  return (
    <Screen testID="login-screen">
      <View style={styles.heading}>
        <Image
          source={require("../../../assets/icon.png")}
          accessible={false}
          style={styles.brand}
        />
        <AppText variant="largeTitle">{text("auth.login.title")}</AppText>
        <AppText tone="muted">{text("auth.login.description")}</AppText>
      </View>
      <AppCard>
        <AppInput
          autoCapitalize="none"
          autoComplete="email"
          error={fieldErrors.email}
          keyboardType="email-address"
          label={text("auth.fields.email")}
          onChangeText={setEmail}
          returnKeyType="next"
          textContentType="username"
          value={email}
        />
        <AppInput
          autoCapitalize="none"
          autoComplete="current-password"
          error={fieldErrors.password}
          label={text("auth.fields.password")}
          onChangeText={setPassword}
          onSubmitEditing={() => void handleSubmit()}
          returnKeyType="done"
          secureTextEntry={!showPassword}
          textContentType="password"
          value={password}
        />
        <AppButton
          icon={showPassword ? "eye-off-outline" : "eye-outline"}
          variant="tertiary"
          label={text(
            showPassword
              ? "auth.actions.hidePassword"
              : "auth.actions.showPassword"
          )}
          onPress={() => setShowPassword((value) => !value)}
        />
        {submitError ? (
          <AppText
            accessibilityLiveRegion="assertive"
            testID="login-error"
            tone="danger"
          >
            {submitError}
          </AppText>
        ) : null}
        <AppButton
          loading={submitting}
          icon="arrow-forward-outline"
          disabled={submitting}
          label={text(
            submitting ? "auth.actions.signingIn" : "auth.actions.signIn"
          )}
          onPress={() => void handleSubmit()}
          testID="login-submit"
          variant="primary"
        />
        <AppButton
          variant="tertiary"
          disabled={submitting}
          label={text("auth.actions.forgotPassword")}
          onPress={() => router.push("/(auth)/recovery")}
        />
      </AppCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: {
    gap: 12,
    paddingTop: 32,
    paddingBottom: 16
  },
  brand: { width: 64, height: 64, borderRadius: 16, marginBottom: 12 }
});
