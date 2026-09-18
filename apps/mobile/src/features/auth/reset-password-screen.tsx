import { Redirect, router } from "expo-router";
import { useState } from "react";
import { updatePasswordSchema } from "@veyro/validation";
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  BrandLockup,
  Screen
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useAuth } from "./auth-provider";

export function ResetPasswordScreen() {
  const auth = useAuth();
  const { text } = useMobileI18n();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (auth.recoveryLinkStatus === "idle")
    return <Redirect href="/(auth)/recovery" />;

  async function submit() {
    const parsed = updatePasswordSchema.safeParse({
      password,
      passwordConfirmation: confirmation
    });
    if (!parsed.success) {
      setError(text("auth.recovery.passwordInvalid"));
      return;
    }
    setSubmitting(true);
    const result = await auth.updateRecoveredPassword(parsed.data);
    setSubmitting(false);
    if (!result.ok) {
      setError(text("auth.recovery.linkInvalid"));
      return;
    }
    router.replace("/(auth)/login");
  }

  if (auth.recoveryLinkStatus === "processing") {
    return (
      <Screen>
        <AppText>{text("auth.recovery.processing")}</AppText>
      </Screen>
    );
  }

  return (
    <Screen testID="reset-password-screen">
      <BrandLockup compact />
      <AppText variant="title">{text("auth.recovery.resetTitle")}</AppText>
      <AppText tone="muted">
        {auth.recoveryLinkStatus === "invalid"
          ? text("auth.recovery.linkInvalid")
          : text("auth.recovery.resetDescription")}
      </AppText>
      <AppCard>
        <AppInput
          secureTextEntry
          label={text("auth.fields.newPassword")}
          value={password}
          onChangeText={setPassword}
        />
        <AppInput
          secureTextEntry
          error={error}
          label={text("auth.fields.confirmPassword")}
          value={confirmation}
          onChangeText={setConfirmation}
        />
        <AppButton
          disabled={submitting || auth.recoveryLinkStatus !== "ready"}
          testID="reset-password-submit"
          label={text(
            submitting
              ? "auth.actions.updatingPassword"
              : "auth.actions.updatePassword"
          )}
          onPress={() => void submit()}
          variant="primary"
        />
        <AppButton
          label={text("auth.actions.backToLogin")}
          onPress={() =>
            void auth
              .cancelRecovery()
              .then(() => router.replace("/(auth)/login"))
          }
        />
      </AppCard>
    </Screen>
  );
}
