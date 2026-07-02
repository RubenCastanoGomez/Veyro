import { cn } from "@/lib/utils/cn";

type AlertPanelProps = {
  children?: React.ReactNode;
  className?: string;
  title: string;
  tone?: "danger" | "info" | "neutral" | "ok" | "warning";
};

const toneClassName = {
  danger: "border-rose-300/70 bg-rose-500/12 text-danger",
  info: "border-blue-300/70 bg-blue-500/12 text-info",
  neutral: "border-line/70 bg-panel/80 text-muted",
  ok: "border-emerald-300/70 bg-emerald-500/12 text-success",
  warning: "border-amber-300/70 bg-amber-500/12 text-warning"
};

export function AlertPanel({
  children,
  className,
  title,
  tone = "neutral"
}: AlertPanelProps) {
  return (
    <div
      className={cn(
        "rounded-panel border p-4 shadow-elevated backdrop-blur-xl",
        toneClassName[tone],
        className
      )}
    >
      <p className="font-semibold">{title}</p>
      {children ? (
        <div className="mt-2 text-sm leading-6 text-muted">{children}</div>
      ) : null}
    </div>
  );
}
