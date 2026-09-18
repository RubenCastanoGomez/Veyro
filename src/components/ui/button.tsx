import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

type ButtonVariant =
  "danger" | "destructive" | "ghost" | "glass" | "primary" | "secondary";
type ButtonSize = "compact" | "icon" | "lg" | "md" | "sm";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

const variantClassName: Record<ButtonVariant, string> = {
  primary:
    "border-action/75 bg-action text-action-foreground shadow-glow hover:bg-[rgb(var(--color-action-strong))] active:shadow-soft",
  secondary:
    "border-line/70 bg-panel/82 text-ink shadow-soft backdrop-blur-xl hover:bg-panel",
  glass:
    "material-glass-regular liquid-edge border-white/40 text-ink hover:bg-panel/70",
  danger: "border-danger/70 bg-danger text-white shadow-soft hover:bg-red-700",
  destructive:
    "border-danger/40 bg-rose-500/10 text-danger hover:bg-rose-500/15",
  ghost:
    "border-transparent bg-transparent text-muted shadow-none hover:bg-panel/64 hover:text-ink"
};

const sizeClassName: Record<ButtonSize, string> = {
  compact: "h-8 rounded-xl px-2.5 text-xs",
  icon: "h-11 w-11 rounded-2xl p-0",
  sm: "h-9 px-3 text-sm",
  md: "h-11 px-4 text-sm",
  lg: "h-14 px-5 text-base"
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "focus-ring tap-target interactive-lift inline-flex items-center justify-center gap-2 rounded-2xl border font-medium outline-none disabled:cursor-not-allowed disabled:opacity-55",
        variantClassName[variant],
        sizeClassName[size],
        className
      )}
      type={type}
      {...props}
    />
  );
}
