import { router } from "expo-router";
import { useState } from "react";

import { resetPasswordSchema } from "@veyro/validation";

import {
  AppButton,
  AppCard,
  AppInput,
  AppHeader,
  AppText,
  BrandLockup,
  Screen
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

import { useAuth } from "./auth-provider";

export function RecoveryScreen() {
  const auth = useAuth();
  const { text } = useMobileI18n();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (submitting) {
      return;
    }

    const parsed = resetPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(text("auth.validation.email"));
      return;
    }

    setEmailError(null);
    setSubmitting(true);
    const result = await auth.requestPasswordReset(parsed.data.email);
    setSubmitting(false);
    setMessage(
      result.ok
        ? text("auth.recovery.genericSuccess")
        : text(
            result.code === "network_unavailable"
              ? "auth.errors.network"
              : "auth.errors.rateLimited"
          )
    );
  }

  const recoveryMessage =
    auth.recoveryLinkStatus === "ready"
      ? text("auth.recovery.linkReady")
      : auth.recoveryLinkStatus === "invalid"
        ? text("auth.recovery.linkInvalid")
        : null;

  return (
    <Screen testID="recovery-screen">
      <BrandLockup compact />
      <AppHeader
        onBack={() => router.back()}
        backLabel={text("common.back")}
        title={text("auth.recovery.title")}
        subtitle={text("auth.recovery.description")}
      />
      <AppCard>
        <AppInput
          autoCapitalize="none"
          autoComplete="email"
          error={emailError}
          keyboardType="email-address"
          label={text("auth.fields.email")}
          onChangeText={setEmail}
          onSubmitEditing={() => void handleSubmit()}
          textContentType="emailAddress"
          value={email}
        />
        {message || recoveryMessage ? (
          <AppText accessibilityLiveRegion="polite">
            {recoveryMessage ?? message}
          </AppText>
        ) : null}
        <AppButton
          loading={submitting}
          icon="mail-outline"
          disabled={submitting}
          label={text(
            submitting
              ? "auth.actions.sendingRecovery"
              : "auth.actions.sendRecovery"
          )}
          onPress={() => void handleSubmit()}
          variant="primary"
        />
        <AppButton
          variant="tertiary"
          label={text("auth.actions.backToLogin")}
          onPress={() => router.replace("/(auth)/login")}
        />
      </AppCard>
    </Screen>
  );
}
