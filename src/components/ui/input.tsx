import type { InputHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
};

export function Input({ className, error, id, label, ...props }: InputProps) {
  const inputId = id ?? props.name;

  return (
    <label
      className="grid gap-2 text-sm font-medium text-ink"
      htmlFor={inputId}
    >
      <span>{label}</span>
      <input
        className={cn(
          "focus-ring h-12 w-full rounded-2xl border border-line/70 bg-panel/86 px-3 text-sm text-ink shadow-soft outline-none backdrop-blur-xl transition-colors placeholder:text-muted focus:border-action",
          error && "border-danger focus:border-danger focus:ring-danger/15",
          className
        )}
        id={inputId}
        {...props}
      />
      {error ? (
        <span className="text-xs font-medium text-danger">{error}</span>
      ) : null}
    </label>
  );
}
