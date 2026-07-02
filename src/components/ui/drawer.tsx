"use client";

import { X } from "lucide-react";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils/cn";

import { Button } from "./button";

type DrawerProps = {
  children: React.ReactNode;
  className?: string;
  isOpen: boolean;
  onClose: () => void;
  title: string;
};

export function Drawer({
  children,
  className,
  isOpen,
  onClose,
  title
}: DrawerProps) {
  const t = useT();

  return (
    <aside
      aria-hidden={!isOpen}
      className={cn(
        "material-glass-prominent liquid-edge fixed bottom-0 right-0 top-auto z-40 w-full rounded-t-glass p-5 transition-transform duration-200 ease-fluid md:bottom-4 md:right-4 md:top-4 md:max-w-md md:rounded-glass",
        isOpen
          ? "translate-y-0 md:translate-x-0"
          : "translate-y-full md:translate-x-[115%] md:translate-y-0",
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        <Button
          aria-label={t("common.closeDrawer")}
          size="sm"
          variant="ghost"
          onClick={onClose}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
      <div className="mt-4">{children}</div>
    </aside>
  );
}
