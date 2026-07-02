import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/utils/cn";

import { Button } from "./button";

type ActionButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  emphasis?: "primary" | "secondary";
};

export function ActionButton({
  className,
  emphasis = "primary",
  ...props
}: ActionButtonProps) {
  return (
    <Button
      className={cn("interactive-lift rounded-2xl", className)}
      size="lg"
      variant={emphasis === "primary" ? "primary" : "secondary"}
      {...props}
    />
  );
}
