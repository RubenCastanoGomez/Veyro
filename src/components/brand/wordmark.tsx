import { cn } from "@/lib/utils/cn";

type WordmarkProps = {
  className?: string;
  markClassName?: string;
  textClassName?: string;
};

export function Wordmark({
  className,
  markClassName,
  textClassName
}: WordmarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-2xl border border-white/40 bg-[linear-gradient(135deg,#1cc8bf,#6d8cff_52%,#f7fbff)] shadow-glow",
          markClassName
        )}
      >
        <span className="absolute h-5 w-5 rounded-full border border-white/70" />
        <span className="absolute h-1.5 w-6 rotate-[-28deg] rounded-full bg-white/85" />
      </span>
      <span
        className={cn(
          "text-lg font-semibold tracking-normal text-ink",
          textClassName
        )}
      >
        Veyro
      </span>
    </span>
  );
}
