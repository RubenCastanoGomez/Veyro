"use client";

import Link from "next/link";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils/cn";

type MetricCardProps = {
  className?: string;
  helper?: string;
  href?: string;
  icon?: React.ReactNode;
  label: string;
  tone?: "danger" | "info" | "neutral" | "ok" | "warning";
  value: string;
};

const toneClassName = {
  danger: "text-danger",
  info: "text-info",
  neutral: "text-ink",
  ok: "text-success",
  warning: "text-warning"
};

export function MetricCard({
  className,
  helper,
  href,
  icon,
  label,
  tone = "neutral",
  value
}: MetricCardProps) {
  const t = useT();
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>
        {icon ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl border border-line/70 bg-surface/70 text-muted">
            {icon}
          </span>
        ) : null}
      </div>
      <p className={cn("mt-3 text-3xl font-semibold", toneClassName[tone])}>
        {value}
      </p>
      {helper ? (
        <p className="mt-2 text-xs font-medium text-muted">{helper}</p>
      ) : null}
      {href ? (
        <p className="mt-3 text-xs font-semibold text-action">
          {t("common.openView")} →
        </p>
      ) : null}
    </>
  );

  const classNames = cn(
    "interactive-lift material-elevated rounded-panel p-4",
    href && "focus-ring block hover:border-action/40 hover:bg-action/5",
    className
  );

  if (href) {
    return (
      <Link className={classNames} href={href}>
        {content}
      </Link>
    );
  }

  return <article className={classNames}>{content}</article>;
}
