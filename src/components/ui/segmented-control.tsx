import { cn } from "@/lib/utils/cn";

export type SegmentedOption = {
  label: string;
  value: string;
};

type SegmentedControlProps = {
  "aria-label": string;
  className?: string;
  name: string;
  onChange?: (value: string) => void;
  options: SegmentedOption[];
  value: string;
};

export function SegmentedControl({
  "aria-label": ariaLabel,
  className,
  name,
  onChange,
  options,
  value
}: SegmentedControlProps) {
  return (
    <div
      aria-label={ariaLabel}
      className={cn(
        "material-glass-subtle inline-flex rounded-2xl p-1",
        className
      )}
      role="radiogroup"
    >
      {options.map((option) => (
        <label
          className={cn(
            "cursor-pointer rounded-xl px-3 py-2 text-sm font-medium text-muted transition-colors",
            option.value === value && "bg-panel/90 text-ink shadow-soft"
          )}
          key={option.value}
        >
          <input
            checked={option.value === value}
            className="sr-only"
            name={name}
            type="radio"
            value={option.value}
            onChange={() => onChange?.(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
