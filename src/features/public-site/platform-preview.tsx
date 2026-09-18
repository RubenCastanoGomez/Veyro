"use client";

import { CarFront } from "lucide-react";

import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/client";

export function PlatformPreview() {
  const t = useT();

  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <div className="glass-surface-strong overflow-hidden rounded-[32px] p-4 shadow-glass">
        <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-[24px] border border-line/70 bg-surface/76 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {t("public.previewTitle")}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {t("public.previewSubtitle")}
                </p>
              </div>
              <StatusPill tone="ok">{t("public.previewRealtime")}</StatusPill>
            </div>
            <div
              aria-label={t("public.previewTitle")}
              className="relative mt-4 h-72 overflow-hidden rounded-[22px] border border-line/70 bg-[linear-gradient(90deg,rgba(148,163,184,0.18)_1px,transparent_1px),linear-gradient(rgba(148,163,184,0.18)_1px,transparent_1px)] bg-[length:34px_34px]"
              role="img"
            >
              <div className="absolute left-[18%] top-[28%] rounded-2xl bg-panel/90 px-3 py-2 text-xs font-semibold text-ink shadow-soft">
                {t("public.previewHotel")}
              </div>
              <div className="absolute right-[15%] top-[18%] rounded-2xl bg-panel/90 px-3 py-2 text-xs font-semibold text-ink shadow-soft">
                {t("public.previewAirport")}
              </div>
              <div className="absolute bottom-[22%] left-[48%] rounded-2xl bg-panel/90 px-3 py-2 text-xs font-semibold text-ink shadow-soft">
                {t("public.previewVenue")}
              </div>
              <div className="absolute left-[24%] top-[42%] flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-action text-action-foreground shadow-glow">
                <CarFront className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="absolute right-[26%] top-[36%] flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-warning text-white shadow-glow">
                <CarFront className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="absolute bottom-[28%] left-[58%] flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-info text-white shadow-glow">
                <CarFront className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="absolute left-[30%] top-[47%] h-1 w-[38%] -rotate-12 rounded-full bg-action/60" />
            </div>
          </div>

          <div className="grid gap-3">
            {[
              ["public.previewPending", "8", "warning"],
              ["public.previewAssigned", "24", "ok"],
              ["public.previewIncidents", "1", "danger"],
              ["public.previewDrivers", "9", "info"]
            ].map(([labelKey, value, tone]) => (
              <div
                className="rounded-[24px] border border-line/70 bg-panel/76 p-4 shadow-soft"
                key={labelKey}
              >
                <p className="text-sm font-medium text-muted">{t(labelKey)}</p>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <p className="text-3xl font-semibold text-ink">{value}</p>
                  <StatusPill
                    tone={tone as "danger" | "info" | "ok" | "warning"}
                  >
                    {t("public.previewRealtime")}
                  </StatusPill>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
