import "server-only";

import { getDictionary, translate, type Locale } from "@veyro/i18n";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

type ExpoTicket = {
  details?: { error?: string };
  id?: string;
  message?: string;
  status: "error" | "ok";
};

function isPushToken(value: string | null): value is string {
  return Boolean(
    value && /^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/.test(value)
  );
}

async function sendExpoPush(input: {
  body: string;
  data: Record<string, unknown>;
  title: string;
  token: string;
}): Promise<ExpoTicket> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(EXPO_PUSH_URL, {
      body: JSON.stringify({
        body: input.body,
        channelId: "driver-operations",
        data: input.data,
        priority: "high",
        sound: "default",
        title: input.title,
        to: input.token
      }),
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json"
      },
      method: "POST",
      signal: controller.signal
    });
    if (!response.ok)
      return { message: "provider_unavailable", status: "error" };
    const payload = (await response.json()) as { data?: ExpoTicket };
    return (
      payload.data ?? { message: "invalid_provider_response", status: "error" }
    );
  } catch {
    return { message: "provider_unavailable", status: "error" };
  } finally {
    clearTimeout(timeout);
  }
}

export async function dispatchMobilePushBatch(limit = 50) {
  const admin = createSupabaseAdminClient();
  const { data: jobs, error } = await admin.rpc(
    "claim_mobile_notification_outbox",
    { target_limit: limit }
  );
  if (error) throw new Error("notification_outbox_claim_failed");

  let deliveries = 0;
  let failed = 0;
  for (const job of jobs ?? []) {
    const [{ data: preferences }, { data: installations }] = await Promise.all([
      admin
        .from("notification_preferences")
        .select("driver_updates_enabled")
        .eq("user_id", job.target_user_id)
        .eq("event_id", job.event_id)
        .maybeSingle(),
      admin
        .from("device_installations")
        .select("id, expo_push_token, locale")
        .eq("user_id", job.target_user_id)
        .eq("enabled", true)
        .not("expo_push_token", "is", null)
    ]);

    if (preferences?.driver_updates_enabled === false) {
      await admin
        .from("notification_outbox")
        .update({
          last_error_code: "notifications_disabled",
          processed_at: new Date().toISOString(),
          status: "sent"
        })
        .eq("id", job.id);
      continue;
    }

    const targets = (installations ?? []).filter(
      (item): item is typeof item & { expo_push_token: string } =>
        isPushToken(item.expo_push_token)
    );
    if (targets.length === 0) {
      failed += 1;
      await admin
        .from("notification_outbox")
        .update({
          available_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          last_error_code: "no_active_installation",
          status: "failed"
        })
        .eq("id", job.id);
      continue;
    }

    let accepted = 0;
    for (const installation of targets) {
      const locale = (installation.locale === "es" ? "es" : "en") as Locale;
      const dictionary = getDictionary(locale);
      const ticket = await sendExpoPush({
        body: translate(dictionary, job.body_key),
        data:
          job.data && typeof job.data === "object" && !Array.isArray(job.data)
            ? (job.data as Record<string, unknown>)
            : {},
        title: translate(dictionary, job.title_key),
        token: installation.expo_push_token
      });
      const invalidToken = ticket.details?.error === "DeviceNotRegistered";
      const status = invalidToken
        ? "invalid_token"
        : ticket.status === "ok"
          ? "queued"
          : "failed";
      await admin.from("notification_deliveries").upsert(
        {
          error_code: ticket.details?.error ?? ticket.message ?? null,
          installation_id: installation.id,
          outbox_id: job.id,
          provider: "expo",
          provider_receipt_id: ticket.id ?? null,
          status
        },
        { onConflict: "outbox_id,installation_id" }
      );
      if (invalidToken) {
        await admin
          .from("device_installations")
          .update({
            enabled: false,
            expo_push_token: null
          })
          .eq("id", installation.id);
      } else if (ticket.status === "ok") {
        accepted += 1;
        deliveries += 1;
      }
    }

    await admin
      .from("notification_outbox")
      .update(
        accepted > 0
          ? {
              last_error_code: null,
              processed_at: new Date().toISOString(),
              status: "sent"
            }
          : {
              available_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
              last_error_code: "provider_unavailable",
              status: "failed"
            }
      )
      .eq("id", job.id);
    if (accepted === 0) failed += 1;
  }

  return { claimed: jobs?.length ?? 0, deliveries, failed };
}
