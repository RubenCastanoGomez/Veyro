import { Search } from "lucide-react";
import type { InputHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

type SearchFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
};

export function SearchField({ className, label, ...props }: SearchFieldProps) {
  return (
    <label className="grid gap-2 text-sm font-medium text-ink">
      <span>{label}</span>
      <span className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        />
        <input
          className={cn(
            "focus-ring h-11 w-full rounded-2xl border border-line/70 bg-panel/86 pl-10 pr-3 text-sm text-ink shadow-soft outline-none backdrop-blur-xl transition-colors placeholder:text-muted focus:border-action",
            className
          )}
          type="search"
          {...props}
        />
      </span>
    </label>
  );
}
