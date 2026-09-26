import { router } from "expo-router";
import { useState } from "react";
import {
  incidentTypeSchema,
  mobileDriverIncidentSchema
} from "@veyro/validation";
import {
  AppButton,
  AppCard,
  AppInput,
  AppHeader,
  AppSelect,
  AppText,
  Screen
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useCreateDriverIncident } from "./driver.queries";

type IncidentType = (typeof incidentTypeSchema.options)[number];

export function DriverIncidentNewScreen({
  transferId
}: {
  transferId?: string | null;
}) {
  const { text } = useMobileI18n();
  const mutation = useCreateDriverIncident();
  const [type, setType] = useState<IncidentType | null>(null);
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
      <AppHeader
        onBack={() => router.back()}
        backLabel={text("common.back")}
        title={text("driver.newIncident")}
      />
      <AppCard>
        <AppSelect
          label={text("driver.incidentTypeLabel")}
          placeholder={text("driver.selectIncidentType")}
          value={type ?? ""}
          options={incidentTypeSchema.options.map((value) => ({
            value,
            label: text(`driver.incidentTypes.${value}`)
          }))}
          onValueChange={(value) => {
            setType(value);
            setTypeError(null);
          }}
        />
        {typeError ? (
          <AppText tone="danger" variant="caption">
            {typeError}
          </AppText>
        ) : null}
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
        <AppText tone="muted" variant="caption">
          {text("common.sensitiveInfoHint")}
        </AppText>
        <AppButton
          loading={mutation.isPending}
          icon="send-outline"
          disabled={mutation.isPending}
          label={text("driver.sendIncident")}
          onPress={() => void submit()}
          variant="primary"
        />
        {mutation.error ? (
          <AppText tone="danger">{text("driver.incidentFailed")}</AppText>
        ) : null}
      </AppCard>
    </Screen>
  );
}
