import { cn } from "@/lib/utils/cn";

type FilterBarProps = {
  children: React.ReactNode;
  className?: string;
};

export function FilterBar({ children, className }: FilterBarProps) {
  return (
    <div
      className={cn(
        "material-glass-subtle liquid-edge flex flex-col gap-3 rounded-panel p-3 sm:flex-row sm:items-end",
        className
      )}
    >
      {children}
    </div>
  );
}
