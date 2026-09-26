"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { LanguageSwitcher, useT } from "@/i18n/client";
import { cn } from "@/lib/utils/cn";

const navItems = [
  { href: "/", labelKey: "common.home" },
  { href: "/about", labelKey: "common.about" },
  { href: "/how-it-works", labelKey: "common.howItWorks" },
  { href: "/contact", labelKey: "common.contact" }
];

type PublicLayoutProps = {
  children: React.ReactNode;
};

export function PublicLayout({ children }: PublicLayoutProps) {
  return (
    <main className="min-h-screen overflow-x-clip">
      <PublicNavbar />
      <div className="pt-[88px] sm:pt-[96px]">{children}</div>
      <PublicFooter />
    </main>
  );
}

export function PublicNavbar() {
  const pathname = usePathname();
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }

      if (event.key !== "Tab" || !drawerRef.current) {
        return;
      }

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        "a, button, select, [tabindex]:not([tabindex='-1'])"
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      drawerRef.current
        ?.querySelector<HTMLElement>("a, button, select")
        ?.focus();
    }
  }, [isOpen]);

  return (
    <header className="fixed left-0 right-0 top-0 z-[80] px-3 py-3">
      <div className="material-glass-subtle material-glass-readable liquid-edge mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-4 rounded-[26px] border border-white/45 px-4 shadow-floating backdrop-blur-2xl backdrop-saturate-150 sm:px-5">
        <Link aria-label="Veyro" href="/">
          <Wordmark />
        </Link>
        <nav
          aria-label={t("public.navLabel")}
          className="hidden items-center gap-1 md:flex"
        >
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href));

            return (
              <Link
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "rounded-2xl px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-action/12 text-action"
                    : "text-muted hover:bg-panel/64 hover:text-ink"
                )}
                href={item.href}
                key={item.href}
              >
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitcher />
          <ThemeToggle compact />
          <Link
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-action/60 bg-action px-4 text-sm font-semibold text-action-foreground shadow-glow"
            href="/login"
          >
            {t("common.login")}
          </Link>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 md:hidden">
          <LanguageSwitcher compact />
          <ThemeToggle compact />
          <Button
            aria-expanded={isOpen}
            aria-label={t("public.openMenu")}
            size="icon"
            type="button"
            variant="glass"
            onClick={() => setIsOpen(true)}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {isOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            aria-label={t("public.closeMenu")}
            className="absolute inset-0 bg-black/35 backdrop-blur-sm"
            type="button"
            onClick={() => setIsOpen(false)}
          />
          <div
            ref={drawerRef}
            aria-label={t("public.navLabel")}
            aria-modal="true"
            className="material-glass-prominent liquid-edge !absolute left-3 right-3 top-3 grid max-h-[calc(100dvh-1.5rem)] gap-3 overflow-y-auto rounded-[28px] p-4 shadow-floating sm:left-auto sm:w-[min(360px,calc(100vw-1.5rem))]"
            role="dialog"
          >
            <div className="flex items-center justify-between gap-3">
              <Wordmark />
              <Button
                aria-label={t("public.closeMenu")}
                size="icon"
                type="button"
                variant="ghost"
                onClick={() => setIsOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <nav className="grid gap-1" aria-label={t("public.navLabel")}>
              {navItems.map((item) => (
                <Link
                  className="rounded-2xl px-3 py-3 text-sm font-semibold text-muted hover:bg-panel/70 hover:text-ink"
                  href={item.href}
                  key={item.href}
                  onClick={() => setIsOpen(false)}
                >
                  {t(item.labelKey)}
                </Link>
              ))}
            </nav>
            <div className="grid gap-3 border-t border-line/60 pt-3">
              <LanguageSwitcher />
              <ThemeToggle />
              <Link
                className="inline-flex h-11 items-center justify-center rounded-2xl border border-action/60 bg-action px-4 text-sm font-semibold text-action-foreground shadow-glow"
                href="/login"
                onClick={() => setIsOpen(false)}
              >
                {t("common.login")}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}

export function PublicFooter() {
  const t = useT();

  return (
    <footer className="border-t border-line/60 px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Wordmark textClassName="text-base" />
        <nav className="flex flex-wrap gap-4 text-sm font-medium text-muted">
          <Link href="/about">{t("common.about")}</Link>
          <Link href="/how-it-works">{t("common.howItWorks")}</Link>
          <Link href="/contact">{t("common.contact")}</Link>
          <Link href="/privacy">{t("common.privacy")}</Link>
          <Link href="/terms">{t("common.terms")}</Link>
          <Link href="/cookies">{t("legal.cookiesTitle")}</Link>
          <Link href="/legal">{t("legal.legalTitle")}</Link>
          <Link href="/login">{t("common.login")}</Link>
        </nav>
      </div>
    </footer>
  );
}
