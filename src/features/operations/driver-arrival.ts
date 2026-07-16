"use server";

import { revalidatePath } from "next/cache";

import { getAppBaseUrl } from "@/config/env";
import {
  buildDriverReadyEmail,
  sendTransactionalEmail,
  type EmailDeliveryResult
} from "@/features/email/service";
import {
  getActiveEventIdFromCookie,
  getEventAccessForUser
} from "@/features/event-context/server";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { getClientNotificationRecipient } from "./client-notification-recipient";
import type { ActionResult, TransferRow } from "./types";

function revalidateArrivalViews(transferId: string) {
  revalidatePath("/client/active");
  revalidatePath("/client/dashboard");
  revalidatePath("/client/history");
  revalidatePath(`/client/transfers/${transferId}`);
  revalidatePath("/coordinator/dashboard");
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/transfers");
  revalidatePath(`/coordinator/transfers/${transferId}`);
  revalidatePath("/driver/dashboard");
  revalidatePath("/driver/transfers");
}

async function sendDriverReadyNotification({
  fallbackLocale,
  transfer
}: {
  fallbackLocale: "en" | "es";
  transfer: TransferRow;
}): Promise<EmailDeliveryResult> {
  const admin = createSupabaseAdminClient();
  const [recipient, pickupResult] = await Promise.all([
    getClientNotificationRecipient({
      clientId: transfer.client_id,
      fallbackLocale
    }),
    admin
      .from("event_locations")
      .select("name")
      .eq("id", transfer.origin_location_id)
      .eq("event_id", transfer.event_id)
      .maybeSingle()
  ]);

  if (!recipient) {
    return {
      error: "Client email is unavailable.",
      provider: "none",
      status: "failed"
    };
  }

  const template = buildDriverReadyEmail({
    clientName: recipient.fullName,
    locale: recipient.locale,
    pickupAt: transfer.requested_pickup_at,
    pickupName:
      pickupResult.data?.name ??
      (recipient.locale === "es" ? "Punto de recogida Veyro" : "Veyro pickup"),
    transferUrl: new URL(
      `/client/transfers/${encodeURIComponent(transfer.id)}`,
      getAppBaseUrl()
    ).toString()
  });

  return sendTransactionalEmail({ ...template, to: recipient.email });
}

export async function markDriverArrivedAtPickupAction({
  transferId
}: {
  transferId: string;
}): Promise<ActionResult> {
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { message: t("actions.signInRequired"), status: "error" };
  }

  const eventId = await getActiveEventIdFromCookie();
  const eventAccess = eventId
    ? await getEventAccessForUser(user.id, eventId)
    : null;

  if (!eventId || eventAccess?.role !== "driver") {
    return { message: t("actions.driverPermission"), status: "error" };
  }

  const { data: driver } = await supabase
    .from("drivers")
    .select("id")
    .eq("event_id", eventId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!driver) {
    return { message: t("actions.driverPermission"), status: "error" };
  }

  const { data: transfer } = await supabase
    .from("transfers")
    .select("*")
    .eq("id", transferId)
    .eq("event_id", eventId)
    .eq("assigned_driver_id", driver.id)
    .maybeSingle();

  if (
    !transfer ||
    !["driver_en_route", "driver_arrived"].includes(transfer.status)
  ) {
    return { message: t("actions.driverArrivalDenied"), status: "error" };
  }

  const { data: arrivedTransfer, error } = await supabase.rpc(
    "driver_update_transfer_status",
    {
      next_status: "driver_arrived",
      target_transfer_id: transferId
    }
  );

  if (error || !arrivedTransfer) {
    return { message: t("actions.driverArrivalDenied"), status: "error" };
  }

  const admin = createSupabaseAdminClient();
  const { data: claim } = await admin
    .from("transfers")
    .update({ client_driver_ready_notification_status: "sending" })
    .eq("id", arrivedTransfer.id)
    .eq("event_id", eventId)
    .eq("client_driver_ready_notification_status", "pending")
    .select("id")
    .maybeSingle();
  let deliveryStatus = arrivedTransfer.client_driver_ready_notification_status;

  if (claim) {
    let delivery: EmailDeliveryResult;

    try {
      delivery = await sendDriverReadyNotification({
        fallbackLocale: locale,
        transfer: arrivedTransfer
      });
    } catch (notificationError) {
      console.warn("[driver-arrival] client notification unavailable", {
        errorName:
          notificationError instanceof Error
            ? notificationError.name
            : "unknown",
        transferId: arrivedTransfer.id
      });
      delivery = {
        error: "Client notification could not be delivered.",
        provider: "none",
        status: "failed"
      };
    }

    deliveryStatus = delivery.status;
    await admin
      .from("transfers")
      .update({
        client_driver_ready_notification_error: delivery.error ?? null,
        client_driver_ready_notification_status: delivery.status,
        client_driver_ready_notified_at:
          delivery.status === "sent" ? new Date().toISOString() : null
      })
      .eq("id", arrivedTransfer.id)
      .eq("event_id", eventId)
      .eq("client_driver_ready_notification_status", "sending");
  }

  revalidateArrivalViews(arrivedTransfer.id);

  return {
    detail:
      deliveryStatus === "sent"
        ? t("actions.driverArrivalClientNotified")
        : t("actions.driverArrivalNotificationPending"),
    message: t("actions.driverArrivalRecorded"),
    status: "success"
  };
}
