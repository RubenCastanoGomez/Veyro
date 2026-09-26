import { Linking, Modal, StyleSheet, View } from "react-native";

import { LEGAL_DOCUMENT_VERSIONS } from "@veyro/domain";

import { AppButton, AppCard, AppText } from "@mobile/components";
import { publicConfig } from "@mobile/config/public-config";
import { useMobileI18n } from "@mobile/features/i18n";
import { useMobileTheme } from "@mobile/theme";

type Props = {
  busy: boolean;
  onAcknowledge: () => void;
  onClose: () => void;
  visible: boolean;
};

export function DriverLocationNotice({
  busy,
  onAcknowledge,
  onClose,
  visible
}: Props) {
  const { text } = useMobileI18n();
  const theme = useMobileTheme();

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      visible={visible}
    >
      <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
        <AppCard>
          <AppText variant="title">
            {text("legal.locationNotice.title")}
          </AppText>
          <AppText tone="muted">
            {text("legal.locationNotice.version", {
              version: LEGAL_DOCUMENT_VERSIONS.driverLocationNotice
            })}
          </AppText>
          <AppText>{text("legal.locationNotice.body")}</AppText>
          <AppText>{text("legal.locationNotice.visibility")}</AppText>
          <AppText>{text("legal.locationNotice.retention")}</AppText>
          <AppButton
            disabled={!publicConfig.apiBaseUrl}
            icon="information-circle-outline"
            label={text("legal.locationNotice.readFull")}
            onPress={() =>
              void Linking.openURL(
                new URL("/driver-location", publicConfig.apiBaseUrl).toString()
              )
            }
            variant="tertiary"
          />
          <AppButton
            label={text("legal.locationNotice.notNow")}
            onPress={onClose}
            variant="secondary"
          />
          <AppButton
            loading={busy}
            label={text("legal.locationNotice.acknowledge")}
            onPress={onAcknowledge}
            variant="primary"
          />
        </AppCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "center",
    padding: 20
  }
});
