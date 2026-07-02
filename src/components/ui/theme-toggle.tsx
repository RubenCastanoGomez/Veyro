"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils/cn";

import { Button } from "./button";

export type ThemePreference = "dark" | "light" | "system";

function applyTheme(preference: ThemePreference) {
  if (preference === "system") {
    document.documentElement.removeAttribute("data-theme");
    return;
  }

  document.documentElement.dataset.theme = preference;
}

export function isThemePreference(
  value: string | null
): value is ThemePreference {
  return value === "dark" || value === "light" || value === "system";
}

export function getNextThemePreference(preference: ThemePreference) {
  return preference === "dark" ? "light" : "dark";
}

type ThemeToggleProps = {
  className?: string;
  compact?: boolean;
};

export function ThemeToggle({ className, compact = false }: ThemeToggleProps) {
  const t = useT();
  const [preference, setPreference] = useState<ThemePreference>(() => {
    if (typeof window === "undefined") {
      return "system";
    }

    const stored = window.localStorage.getItem("veyro-theme");

    if (isThemePreference(stored)) {
      return stored;
    }

    return "system";
  });

  useEffect(() => {
    applyTheme(preference);
  }, [preference]);

  function toggleTheme() {
    const nextPreference = getNextThemePreference(preference);
    setPreference(nextPreference);
    window.localStorage.setItem("veyro-theme", nextPreference);
    applyTheme(nextPreference);
  }

  const isDark = preference === "dark";

  return (
    <Button
      aria-label={isDark ? t("theme.useLight") : t("theme.useDark")}
      className={cn(!compact && "justify-start", className)}
      size={compact ? "icon" : "sm"}
      type="button"
      variant="secondary"
      onClick={toggleTheme}
    >
      {isDark ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
      {compact ? null : t("theme.label")}
    </Button>
  );
}
