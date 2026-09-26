import Image from "next/image";

import { productTagline, productWordmark } from "@/config/branding";
import { cn } from "@/lib/utils/cn";

type WordmarkProps = {
  className?: string;
  symbolOnly?: boolean;
  showTagline?: boolean;
  textClassName?: string;
  tone?: "default" | "inverse" | "navigation";
};

export function Wordmark({
  className,
  symbolOnly = false,
  showTagline = false,
  tone = "default",
  textClassName
}: WordmarkProps) {
  const symbolClassName = "h-9 w-auto shrink-0 object-contain";

  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      {tone === "inverse" ? (
        <Image
          alt=""
          aria-hidden="true"
          className={symbolClassName}
          height={36}
          src="/brand/veyro-symbol-offwhite.svg"
          width={37}
        />
      ) : tone === "navigation" ? (
        <span
          aria-hidden="true"
          className="brand-navigation-symbol h-9 w-[37px] shrink-0"
        />
      ) : (
        <span aria-hidden="true" className="relative h-9 w-[37px] shrink-0">
          <Image
            alt=""
            className={cn(symbolClassName, "brand-symbol-auto-light")}
            height={36}
            src="/brand/veyro-symbol-navy.svg"
            width={37}
          />
          <Image
            alt=""
            className={cn(
              symbolClassName,
              "brand-symbol-auto-dark absolute inset-0"
            )}
            height={36}
            src="/brand/veyro-symbol-offwhite.svg"
            width={37}
          />
        </span>
      )}
      <span className={cn("grid gap-0.5", symbolOnly && "sr-only")}>
        <span
          className={cn(
            "text-lg font-semibold tracking-normal",
            tone === "inverse" ? "text-brand-foreground" : "text-ink",
            textClassName
          )}
        >
          {productWordmark}
        </span>
        {showTagline && !symbolOnly ? (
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
