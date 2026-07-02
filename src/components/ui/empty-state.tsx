import { cn } from "@/lib/utils/cn";

type EmptyStateProps = {
  action?: React.ReactNode;
  className?: string;
  description: string;
  icon?: React.ReactNode;
  title: string;
};

export function EmptyState({
  action,
  className,
  description,
  icon,
  title
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "material-elevated rounded-panel p-6 text-center",
        className
      )}
    >
      {icon ? (
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-line/70 bg-surface/70 text-muted">
          {icon}
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
        {description}
      </p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
