import { productTagline, productWordmark } from "@/config/branding";
import { cn } from "@/lib/utils/cn";

type WordmarkProps = {
  className?: string;
  showTagline?: boolean;
  textClassName?: string;
  tone?: "default" | "inverse";
};

export function Wordmark({
  className,
  showTagline = false,
  tone = "default",
  textClassName
}: WordmarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span className="grid gap-0.5">
        <span
          className={cn(
            "text-lg font-semibold tracking-normal",
            tone === "inverse" ? "text-brand-foreground" : "text-ink",
            textClassName
          )}
        >
          {productWordmark}
        </span>
        {showTagline ? (
          <span
            className={cn(
              "text-[10px] font-medium tracking-normal",
              tone === "inverse" ? "text-brand-foreground/72" : "text-muted"
            )}
          >
            {productTagline}
          </span>
        ) : null}
      </span>
    </span>
  );
}
