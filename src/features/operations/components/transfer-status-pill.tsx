"use client";

import { StatusPill } from "@/components/ui/status-pill";
import { useT } from "@/i18n/client";
import { statusLabel } from "@/i18n/labels";
import type { TransferStatus } from "@/types/domain";

type TransferStatusPillProps = {
  status: TransferStatus;
};

export function TransferStatusPill({ status }: TransferStatusPillProps) {
  const t = useT();
  const tone =
    status === "completed"
      ? "ok"
      : ["cancelled", "rejected", "needs_attention"].includes(status)
        ? "danger"
        : status === "requested" || status === "assigning"
          ? "warning"
          : "info";

  return <StatusPill tone={tone}>{statusLabel(t, status)}</StatusPill>;
}
