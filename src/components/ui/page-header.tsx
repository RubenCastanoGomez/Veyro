import { cn } from "@/lib/utils/cn";

type PageHeaderProps = {
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
  subtitle?: string;
  title: string;
};

export function PageHeader({
  actions,
  eyebrow,
  subtitle,
  title
}: PageHeaderProps) {
  return (
    <section className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-3">{eyebrow}</div> : null}
        <h2 className="text-3xl font-semibold tracking-normal text-ink sm:text-4xl">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
      ) : null}
    </section>
  );
}

type SectionHeaderProps = {
  actions?: React.ReactNode;
  className?: string;
  subtitle?: string;
  title: string;
};

export function SectionHeader({
  actions,
  className,
  subtitle,
  title
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div>
        <h3 className="text-base font-semibold text-ink">{title}</h3>
        {subtitle ? (
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}
