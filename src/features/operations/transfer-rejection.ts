"use server";

import { revalidatePath } from "next/cache";

import { getAppBaseUrl } from "@/config/env";
import {
  buildTransferRejectionEmail,
  sendTransactionalEmail,
  type EmailDeliveryResult
} from "@/features/email/service";
import {
  getActiveEventIdFromCookie,
  getEventAccessForUser
} from "@/features/event-context/server";
import { getDictionary, translate } from "@/i18n/dictionaries";
import { isLocale, type Locale } from "@/i18n/config";
import { getServerDictionary } from "@/i18n/server";
import { rejectTransferSchema } from "@/lib/validation/operations";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import type { ActionResult, TransferRow } from "./types";
import {
  isTransferRejectable,
  transferRejectionReasonKey,
  type TransferRejectionReason
} from "./transfer-rejection-shared";

type Translate = (
  key: string,
  params?: Record<string, string | number>
) => string;

function getClientLocale(
  metadata: Record<string, unknown> | undefined,
  fallback: Locale
): Locale {
  const preferredLocale = metadata?.preferred_locale;
  return typeof preferredLocale === "string" && isLocale(preferredLocale)
    ? preferredLocale
    : fallback;
}

function revalidateTransferViews(transferId: string) {
  revalidatePath("/coordinator/alerts");
  revalidatePath("/coordinator/dashboard");
  revalidatePath("/coordinator/operations");
  revalidatePath("/coordinator/transfers");
  revalidatePath(`/coordinator/transfers/${transferId}`);
  revalidatePath("/client/active");
  revalidatePath("/client/dashboard");
  revalidatePath("/client/history");
  revalidatePath(`/client/transfers/${transferId}`);
  revalidatePath("/driver/dashboard");
  revalidatePath("/driver/transfers");
}

async function notifyRejectedTransferClient({
  fallbackLocale,
  reason,
  transfer
}: {
  fallbackLocale: Locale;
  reason: TransferRejectionReason;
  transfer: TransferRow;
}): Promise<EmailDeliveryResult> {
  const admin = createSupabaseAdminClient();
  const [clientResult, profileResult, eventResult, locationsResult] =
    await Promise.all([
      admin.auth.admin.getUserById(transfer.client_id),
      admin
        .from("profiles")
        .select("full_name")
        .eq("id", transfer.client_id)
        .maybeSingle(),
      admin
        .from("events")
        .select("name")
        .eq("id", transfer.event_id)
        .maybeSingle(),
      admin
        .from("event_locations")
        .select("id,name")
        .eq("event_id", transfer.event_id)
        .in("id", [
          transfer.origin_location_id,
          transfer.destination_location_id
        ])
    ]);
  const client = clientResult.data.user;

  if (clientResult.error || !client?.email) {
    return {
      error: "Client email is unavailable.",
      provider: "none",
      status: "failed"
    };
  }

  const locale = getClientLocale(client.user_metadata, fallbackLocale);
  const locationById = new Map(
    (locationsResult.data ?? []).map((location) => [location.id, location.name])
  );
  const clientDictionary = getDictionary(locale);
  const clientT = (key: string) => translate(clientDictionary, key);
  const template = buildTransferRejectionEmail({
    clientName: profileResult.data?.full_name ?? "",
    destinationName:
      locationById.get(transfer.destination_location_id) ??
      clientT("transfer.unknownLocation"),
    eventName: eventResult.data?.name ?? "Veyro",
    locale,
    note: transfer.rejection_note ?? "",
    originName:
      locationById.get(transfer.origin_location_id) ??
      clientT("transfer.unknownLocation"),
    pickupAt: transfer.requested_pickup_at,
    reason: clientT(transferRejectionReasonKey(reason)),
    transferUrl: new URL(
      `/client/transfers/${encodeURIComponent(transfer.id)}`,
      getAppBaseUrl()
    ).toString()
  });

  return sendTransactionalEmail({ ...template, to: client.email });
}

function validationMessage(message: string | undefined, t: Translate): string {
  return message?.startsWith("validation.")
    ? t(message)
    : t("actions.reviewTransferRejection");
}

export async function rejectTransferAction(
  input: unknown
): Promise<ActionResult> {
  const { dictionary, locale } = await getServerDictionary();
  const t: Translate = (key, params) => translate(dictionary, key, params);
  const parsed = rejectTransferSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: validationMessage(parsed.error.issues[0]?.message, t),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { message: t("actions.signInRequired"), status: "error" };
  }

  const activeEventId = await getActiveEventIdFromCookie();
  const eventAccess = activeEventId
    ? await getEventAccessForUser(user.id, activeEventId)
    : null;

  if (!activeEventId || eventAccess?.role !== "coordinator") {
    return { message: t("actions.coordinatorPermission"), status: "error" };
  }

  const { data: transfer, error: transferError } = await supabase
    .from("transfers")
    .select("*")
    .eq("id", parsed.data.transferId)
    .eq("event_id", activeEventId)
    .maybeSingle();

  if (transferError || !transfer) {
    return { message: t("actions.transferNotFound"), status: "error" };
  }

  if (!isTransferRejectable(transfer.status)) {
    return { message: t("actions.transferCannotReject"), status: "error" };
  }

  const { data: rejectedTransfer, error: rejectionError } = await supabase.rpc(
    "reject_attention_transfer",
    {
      target_event_id: activeEventId,
      target_rejection_note: parsed.data.note,
      target_rejection_reason: parsed.data.reason,
      target_transfer_id: parsed.data.transferId
    }
  );

  if (rejectionError || !rejectedTransfer) {
    return { message: t("actions.transferCannotReject"), status: "error" };
  }

  let delivery: EmailDeliveryResult = {
    provider: "none",
    status: "not_configured"
  };

  try {
    delivery = await notifyRejectedTransferClient({
      fallbackLocale: locale,
      reason: parsed.data.reason,
      transfer: rejectedTransfer
    });

    const admin = createSupabaseAdminClient();
    await admin
      .from("transfers")
      .update({
        client_notification_error: delivery.error ?? null,
        client_notification_status: delivery.status,
        client_notified_at:
          delivery.status === "sent" ? new Date().toISOString() : null
      })
      .eq("id", rejectedTransfer.id)
      .eq("event_id", activeEventId);
  } catch (error) {
    console.warn("[transfer-rejection] client notification unavailable", {
      errorName: error instanceof Error ? error.name : "unknown",
      transferId: rejectedTransfer.id
    });
  }

  revalidateTransferViews(rejectedTransfer.id);

  return {
    detail:
      delivery.status === "sent"
        ? t("actions.transferRejectedClientNotified")
        : t("actions.transferRejectedNotificationPending"),
    message: t("actions.transferRejected"),
    status: "success"
  };
}
