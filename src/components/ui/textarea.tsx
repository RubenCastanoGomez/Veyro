import type { TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  error?: string;
  label: string;
};

export function Textarea({
  className,
  error,
  id,
  label,
  ...props
}: TextareaProps) {
  const textareaId = id ?? props.name;

  return (
    <label
      className="grid gap-2 text-sm font-medium text-ink"
      htmlFor={textareaId}
    >
      <span>{label}</span>
      <textarea
        className={cn(
          "focus-ring min-h-28 w-full rounded-2xl border border-line/70 bg-panel/86 px-3 py-3 text-sm text-ink shadow-soft outline-none backdrop-blur-xl transition-colors placeholder:text-muted focus:border-action",
          error && "border-danger focus:border-danger focus:ring-danger/15",
          className
        )}
        id={textareaId}
        {...props}
      />
      {error ? (
        <span className="text-xs font-medium text-danger">{error}</span>
      ) : null}
    </label>
  );
}
