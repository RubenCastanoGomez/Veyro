import { StatusPill } from "@/components/ui/status-pill";

type Metric = {
  label: string;
  value: string;
};

type DashboardPlaceholderProps = {
  title: string;
  subtitle: string;
  status: string;
  metrics: Metric[];
  children?: React.ReactNode;
};

export function DashboardPlaceholder({
  children,
  metrics,
  status,
  subtitle,
  title
}: DashboardPlaceholderProps) {
  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3">
            <StatusPill tone="neutral">{status}</StatusPill>
          </div>
          <h2 className="text-2xl font-semibold text-ink">{title}</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {subtitle}
          </p>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div
            className="material-elevated rounded-panel p-4"
            key={metric.label}
          >
            <p className="text-sm font-medium text-muted">{metric.label}</p>
            <p className="mt-3 text-2xl font-semibold text-ink">
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      {children ? (
        <section className="material-elevated rounded-panel p-4">
          {children}
        </section>
      ) : null}
    </div>
  );
}
