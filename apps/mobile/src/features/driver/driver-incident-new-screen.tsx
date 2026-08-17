import { router } from "expo-router";
import { useState } from "react";
import {
  incidentTypeSchema,
  mobileDriverIncidentSchema
} from "@veyro/validation";
import { Ionicons } from "@expo/vector-icons";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import {
  AppButton,
  AppCard,
  AppInput,
  AppText,
  Screen
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useMobileTheme } from "@mobile/theme";
import { useCreateDriverIncident } from "./driver.queries";

type IncidentType = (typeof incidentTypeSchema.options)[number];

export function DriverIncidentNewScreen({
  transferId
}: {
  transferId?: string | null;
}) {
  const { text } = useMobileI18n();
  const theme = useMobileTheme();
  const mutation = useCreateDriverIncident();
  const [type, setType] = useState<IncidentType | null>(null);
  const [typeSelectorOpen, setTypeSelectorOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [typeError, setTypeError] = useState<string | null>(null);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  async function submit() {
    const parsed = mobileDriverIncidentSchema.safeParse({
      clientMutationId: "00000000-0000-4000-8000-000000000000",
      description,
      transferId,
      type
    });
    if (!parsed.success) {
      setTypeError(
        parsed.error.issues.some((issue) => issue.path[0] === "type")
          ? text("driver.incidentTypeRequired")
          : null
      );
      setDescriptionError(
        parsed.error.issues.some((issue) => issue.path[0] === "description")
          ? text("driver.incidentDescriptionValidation")
          : null
      );
      return;
    }
    try {
      await mutation.mutateAsync({
        description: parsed.data.description,
        transferId: parsed.data.transferId,
        type: parsed.data.type
      });
      router.replace("/(driver)/incidents");
    } catch {
      // React Query exposes the sanitized error state below the form.
    }
  }
  return (
    <Screen>
      <AppText variant="title">{text("driver.newIncident")}</AppText>
      <AppCard>
        <View style={styles.field}>
          <AppText>{text("driver.incidentTypeLabel")}</AppText>
          <Pressable
            accessibilityHint={text("driver.selectIncidentTypeHint")}
            accessibilityLabel={text("driver.incidentTypeLabel")}
            accessibilityRole="button"
            onPress={() => setTypeSelectorOpen(true)}
            style={({ pressed }) => [
              styles.selectButton,
              {
                backgroundColor: theme.colors.background,
                borderColor: typeError
                  ? theme.colors.danger
                  : theme.colors.border,
                borderRadius: theme.radius.md,
                opacity: pressed ? 0.72 : 1
              }
            ]}
          >
            <AppText>
              {type
                ? text(`driver.incidentTypes.${type}`)
                : text("driver.selectIncidentType")}
            </AppText>
            <Ionicons
              accessibilityElementsHidden
              color={theme.colors.textMuted}
              name="chevron-down"
              size={20}
            />
          </Pressable>
          {typeError ? (
            <AppText tone="danger" variant="caption">
              {typeError}
            </AppText>
          ) : null}
        </View>
        <AppInput
          multiline
          numberOfLines={5}
          error={descriptionError}
          label={text("driver.incidentDescription")}
          value={description}
          onChangeText={(value) => {
            setDescription(value);
            setDescriptionError(null);
          }}
          style={{ minHeight: 120, textAlignVertical: "top" }}
        />
        <AppButton
          disabled={mutation.isPending}
          label={text("driver.sendIncident")}
          onPress={() => void submit()}
          variant="primary"
        />
        {mutation.error ? (
          <AppText tone="danger">{text("driver.incidentFailed")}</AppText>
        ) : null}
      </AppCard>
      <Modal
        animationType="fade"
        onRequestClose={() => setTypeSelectorOpen(false)}
        transparent
        visible={typeSelectorOpen}
      >
        <View style={styles.modalBackdrop}>
          <AppCard style={styles.modalCard}>
            <AppText variant="title">
              {text("driver.selectIncidentType")}
            </AppText>
            {incidentTypeSchema.options.map((option) => (
              <AppButton
                key={option}
                accessibilityState={{ selected: type === option }}
                label={text(`driver.incidentTypes.${option}`)}
                onPress={() => {
                  setType(option);
                  setTypeSelectorOpen(false);
                  setTypeError(null);
                }}
                variant={type === option ? "primary" : "secondary"}
              />
            ))}
            <AppButton
              label={text("common.cancel")}
              onPress={() => setTypeSelectorOpen(false)}
            />
          </AppCard>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6
  },
  modalBackdrop: {
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    flex: 1,
    justifyContent: "center",
    padding: 24
  },
  modalCard: {
    maxHeight: "90%",
    width: "100%"
  },
  selectButton: {
    alignItems: "center",
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: 12
  }
});
