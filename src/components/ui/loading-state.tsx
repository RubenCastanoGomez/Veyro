import { cn } from "@/lib/utils/cn";

type LoadingStateProps = {
  className?: string;
  label?: string;
};

export function LoadingState({
  className,
  label = "Loading"
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        "material-glass-subtle flex items-center gap-3 rounded-panel p-4 text-sm font-medium text-muted",
        className
      )}
      role="status"
    >
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-action"
      />
      {label}
    </div>
  );
}
