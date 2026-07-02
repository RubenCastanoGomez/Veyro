import type { SelectHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  error?: string;
  label: string;
};

export function SelectField({
  children,
  className,
  error,
  id,
  label,
  ...props
}: SelectFieldProps) {
  const selectId = id ?? props.name;

  return (
    <label
      className="grid gap-2 text-sm font-medium text-ink"
      htmlFor={selectId}
    >
      <span>{label}</span>
      <select
        className={cn(
          "focus-ring h-12 w-full rounded-2xl border border-line/70 bg-panel/86 px-3 text-sm text-ink shadow-soft outline-none backdrop-blur-xl transition-colors focus:border-action",
          error && "border-danger focus:border-danger focus:ring-danger/15",
          className
        )}
        id={selectId}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <span className="text-xs font-medium text-danger">{error}</span>
      ) : null}
    </label>
  );
}
