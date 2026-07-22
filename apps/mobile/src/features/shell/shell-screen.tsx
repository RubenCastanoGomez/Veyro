import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
import { mobileText } from "@mobile/features/bootstrap";

type ShellScreenProps = {
  destinationKey: string;
  onBack: () => void;
};

export function ShellScreen({ destinationKey, onBack }: ShellScreenProps) {
  return (
    <Screen>
      <AppText variant="title">
        {mobileText(`destinations.${destinationKey}`)}
      </AppText>
      <AppCard>
        <AppText>{mobileText("shell.notImplemented")}</AppText>
      </AppCard>
      <AppButton
        label={mobileText("shell.backToBootstrap")}
        onPress={onBack}
        variant="primary"
      />
    </Screen>
  );
}
