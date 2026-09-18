import {
  AppButton,
  AppCard,
  AppText,
  BrandLockup,
  Screen
} from "@mobile/components";

type BootstrapScreenProps = {
  description: string;
  onRetry: () => void;
  retryLabel: string;
  showRetry?: boolean;
  title: string;
};

export function BootstrapScreen({
  description,
  onRetry,
  retryLabel,
  showRetry = false,
  title
}: BootstrapScreenProps) {
  return (
    <Screen testID="bootstrap-screen">
      <BrandLockup />
      <AppText variant="title">{title}</AppText>
      <AppCard>
        <AppText accessibilityLiveRegion="polite">{description}</AppText>
      </AppCard>
      {showRetry ? (
        <AppButton label={retryLabel} onPress={onRetry} variant="primary" />
      ) : null}
    </Screen>
  );
}
