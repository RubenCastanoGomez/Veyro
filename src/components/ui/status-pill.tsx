import { cn } from "@/lib/utils/cn";

type StatusTone = "neutral" | "ok" | "warning" | "danger" | "info";

type StatusPillProps = {
  children: React.ReactNode;
  tone?: StatusTone;
};

const toneClassName: Record<StatusTone, string> = {
  neutral: "border-line/70 bg-panel/76 text-muted",
  ok: "border-emerald-300/70 bg-emerald-500/12 text-success",
  warning: "border-amber-300/70 bg-amber-500/12 text-warning",
  danger: "border-rose-300/70 bg-rose-500/12 text-danger",
  info: "border-blue-300/70 bg-blue-500/12 text-info"
};

export function StatusPill({ children, tone = "neutral" }: StatusPillProps) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-full border px-3 text-xs font-semibold",
        "shadow-soft backdrop-blur-xl",
        toneClassName[tone]
      )}
    >
      {children}
    </span>
  );
}
