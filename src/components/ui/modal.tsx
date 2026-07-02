"use client";

import { X } from "lucide-react";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils/cn";

import { Button } from "./button";

type ModalProps = {
  children: React.ReactNode;
  className?: string;
  isOpen: boolean;
  onClose: () => void;
  title: string;
};

export function Modal({
  children,
  className,
  isOpen,
  onClose,
  title
}: ModalProps) {
  const t = useT();

  if (!isOpen) {
    return null;
  }

  return (
    <div
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-black/35 p-4 backdrop-blur-sm"
      role="dialog"
    >
      <div
        className={cn(
          "material-glass-prominent liquid-edge w-full max-w-lg rounded-glass p-5",
          className
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">{title}</h2>
          <Button
            aria-label={t("common.closeModal")}
            size="sm"
            variant="ghost"
            onClick={onClose}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
