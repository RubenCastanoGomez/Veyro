"use client";

import {
  CarFront,
  ClipboardList,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  X
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { Wordmark } from "@/components/brand/wordmark";
import { RealtimeRefresh } from "@/components/realtime/realtime-refresh";
import { signOutAction } from "@/features/auth/actions";
import { selectActiveEventAction } from "@/features/event-context/actions";
import { LanguageSwitcher, useT } from "@/i18n/client";
import type { AppRole, AuthenticatedProfile } from "@/types/domain";

import { RoleNav } from "./role-nav";
import { Button } from "../ui/button";
import { GlassSurface } from "../ui/glass-card";
import { ThemeToggle } from "../ui/theme-toggle";

type RoleShellProps = {
  children: React.ReactNode;
  profile: AuthenticatedProfile;
  role: AppRole;
};

export const roleContent: Record<
  AppRole,
  {
    label: string;
    labelKey: string;
    title: string;
    titleKey: string;
    nav: { label: string; labelKey: string; href: string }[];
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  client: {
    label: "Client",
    labelKey: "roles.client",
    title: "Client operations",
    titleKey: "roles.clientTitle",
    nav: [
      {
        href: "/client/dashboard",
        label: "Dashboard",
        labelKey: "common.dashboard"
      },
      {
        href: "/client/transfers/new",
        label: "New transfer",
        labelKey: "roles.newTransfer"
      },
      { href: "/client/active", label: "Active", labelKey: "common.active" },
      { href: "/client/history", label: "History", labelKey: "roles.history" }
    ],
    icon: ClipboardList
  },
  driver: {
    label: "Driver",
    labelKey: "roles.driver",
    title: "Driver console",
    titleKey: "roles.driverTitle",
    nav: [
      {
        href: "/driver/dashboard",
        label: "Dashboard",
        labelKey: "common.dashboard"
      },
      {
        href: "/driver/transfers",
        label: "Transfers",
        labelKey: "roles.transfers"
      }
    ],
    icon: CarFront
  },
  coordinator: {
    label: "Coordinator",
    labelKey: "roles.coordinator",
    title: "Control room",
    titleKey: "roles.coordinatorTitle",
    nav: [
      {
        href: "/coordinator/dashboard",
        label: "Dashboard",
        labelKey: "common.dashboard"
      },
      {
        href: "/coordinator/operations",
        label: "Operations",
        labelKey: "roles.operations"
      },
      {
        href: "/coordinator/live-map",
        label: "Live map",
        labelKey: "roles.liveMap"
      },
      {
        href: "/coordinator/transfers",
        label: "Transfers",
        labelKey: "roles.transfers"
      },
      {
        href: "/coordinator/drivers",
        label: "Drivers",
        labelKey: "roles.drivers"
      },
      {
        href: "/coordinator/vehicles",
        label: "Vehicles",
        labelKey: "roles.vehicles"
      },
      {
        href: "/coordinator/locations",
        label: "Locations",
        labelKey: "roles.locations"
      },
      {
        href: "/coordinator/alerts",
        label: "Alerts",
        labelKey: "roles.alerts"
      },
      {
        href: "/coordinator/incidents",
        label: "Incidents",
        labelKey: "roles.incidents"
      },
      {
        href: "/coordinator/metrics",
        label: "Metrics",
        labelKey: "roles.metrics"
      }
    ],
    icon: Radio
  }
};

const realtimeTablesByRole: Record<AppRole, string[]> = {
  client: ["transfers"],
  coordinator: ["transfers", "driver_locations", "driver_shifts", "incidents"],
  driver: ["transfers", "driver_locations", "driver_shifts", "incidents"]
};

const sidebarPreferenceKey = "veyro-sidebar-collapsed";
const sidebarPreferenceEvent = "veyro-sidebar-preference-changed";

function subscribeToSidebarPreference(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(sidebarPreferenceEvent, onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(sidebarPreferenceEvent, onStoreChange);
  };
}

function getSidebarPreferenceSnapshot() {
  return window.localStorage.getItem(sidebarPreferenceKey) === "1";
}

function getSidebarPreferenceServerSnapshot() {
  return false;
}

function subscribeToClientMount(onStoreChange: () => void) {
  const timeout = window.setTimeout(onStoreChange, 0);

  return () => window.clearTimeout(timeout);
}

function getClientMountSnapshot() {
  return true;
}

function getClientMountServerSnapshot() {
  return false;
}

export function RoleShell({ children, profile, role }: RoleShellProps) {
  const content = roleContent[role];
  const t = useT();
  const isCollapsed = useSyncExternalStore(
    subscribeToSidebarPreference,
    getSidebarPreferenceSnapshot,
    getSidebarPreferenceServerSnapshot
  );
  const isMounted = useSyncExternalStore(
    subscribeToClientMount,
    getClientMountSnapshot,
    getClientMountServerSnapshot
  );
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    if (!isMobileOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen]);

  function toggleCollapsed() {
    window.localStorage.setItem(sidebarPreferenceKey, isCollapsed ? "0" : "1");
    window.dispatchEvent(new Event(sidebarPreferenceEvent));
  }

  const navItems = content.nav.map((item) => ({
    href: item.href,
    iconKey: item.label,
    label: t(item.labelKey)
  }));
  const displayName = profile.fullName ?? t(content.labelKey);
  const displayInitial = displayName.trim().charAt(0).toUpperCase() || "V";
  const activeEvent = profile.activeEvent;
  const availableEvents = profile.availableEvents;
  const eventLabel = activeEvent?.name ?? t("eventContext.noEventShort");
  const hasMultipleEvents = Boolean(activeEvent && availableEvents.length > 1);

  function renderEventSwitcher(id: string, className: string) {
    if (!activeEvent || !hasMultipleEvents) {
      return (
        <div className={className} title={eventLabel}>
          <span className="min-w-0 truncate">{eventLabel}</span>
        </div>
      );
    }

    return (
      <form action={selectActiveEventAction} className="min-w-0 flex-1">
        <label className="sr-only" htmlFor={id}>
          {t("eventContext.changeEvent")}
        </label>
        <select
          className={`${className} focus-ring appearance-none`}
          defaultValue={activeEvent.id}
          id={id}
          name="eventId"
          title={eventLabel}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
        >
          {availableEvents.map((event) => (
            <option key={event.id} value={event.id}>
              {event.name}
            </option>
          ))}
        </select>
      </form>
    );
  }

  const eventControlClassName =
    "flex h-11 w-full min-w-0 items-center rounded-2xl border border-line/70 bg-panel/78 px-3 text-sm font-semibold text-ink shadow-soft backdrop-blur-xl";

  const accountToolbar = (
    <div
      className="pointer-events-none sticky top-3 z-30 mb-4 grid w-full gap-2 lg:flex lg:justify-end"
      data-testid="role-topbar"
    >
      <div className="material-glass-subtle material-glass-readable liquid-edge pointer-events-auto flex min-h-[60px] w-full min-w-0 items-center gap-2 rounded-[24px] border border-white/40 p-2 shadow-floating backdrop-blur-2xl backdrop-saturate-150 lg:w-auto">
        <Button
          aria-label={t("roles.openNavigation")}
          className="shrink-0 lg:hidden"
          size="icon"
          type="button"
          variant="glass"
          onClick={() => setIsMobileOpen(true)}
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </Button>

        <div className="ml-auto flex min-w-0 items-center gap-2">
          <div className="hidden min-w-0 max-w-[220px] lg:block">
            {renderEventSwitcher(
              "active-event-select-desktop",
              eventControlClassName
            )}
          </div>
          <LanguageSwitcher className="shrink-0" compact />
          <ThemeToggle className="shrink-0" compact />
          <div
            className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-line/70 bg-panel/78 px-1.5 text-sm font-semibold text-ink shadow-soft backdrop-blur-xl md:max-w-[180px] md:justify-start md:px-2"
            title={`${displayName} · ${t(content.labelKey)}`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-action/12 text-xs font-bold text-action">
              {displayInitial}
            </span>
            <span className="hidden min-w-0 truncate md:block">
              {displayName}
            </span>
          </div>
          <form action={signOutAction} className="shrink-0">
            <Button
              aria-label={t("common.logout")}
              size="icon"
              type="submit"
              variant="ghost"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
        </div>
      </div>

      {hasMultipleEvents ? (
        <div
          className="material-glass-subtle material-glass-readable liquid-edge pointer-events-auto min-w-0 rounded-[22px] border border-white/40 p-2 shadow-floating backdrop-blur-2xl backdrop-saturate-150 lg:hidden"
          data-testid="mobile-event-switcher"
        >
          {renderEventSwitcher(
            "active-event-select-mobile",
            eventControlClassName
          )}
        </div>
      ) : null}
    </div>
  );

  const sidebar = (
    <>
      <div
        className={
          isCollapsed
            ? "flex flex-col items-center gap-3"
            : "flex items-center justify-between gap-3"
        }
      >
        <Wordmark
          className={isCollapsed ? "justify-center" : undefined}
          symbolOnly={isCollapsed}
          tone="navigation"
        />
        <Button
          aria-label={
            isCollapsed ? t("roles.expandSidebar") : t("roles.collapseSidebar")
          }
          className="hidden shrink-0 lg:inline-flex"
          size="icon"
          type="button"
          variant="ghost"
          onClick={toggleCollapsed}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
      </div>

      <div className="mt-6 min-h-0">
        <RoleNav collapsed={isCollapsed} items={navItems} variant="rail" />
      </div>
    </>
  );

  const desktopSidebar = (
    <GlassSurface
      as="aside"
      className={`brand-navigation !fixed left-4 top-4 z-40 hidden h-fit max-h-[calc(100dvh-2rem)] shrink-0 overflow-y-auto p-4 transition-[width] duration-200 ease-fluid lg:flex lg:flex-col ${
        isCollapsed ? "w-[88px]" : "w-[248px]"
      }`}
      data-testid="desktop-sidebar"
      material="glass"
    >
      {sidebar}
    </GlassSurface>
  );

  return (
    <div className="app-shell-bg min-h-screen text-ink">
      <RealtimeRefresh
        eventId={activeEvent?.id ?? null}
        tables={realtimeTablesByRole[role]}
      />
      {isMounted ? createPortal(desktopSidebar, document.body) : null}

      <div
        className={`w-full px-3 py-3 transition-[padding-left] duration-200 ease-fluid sm:px-5 lg:py-5 lg:pr-6 ${
          isCollapsed ? "lg:pl-[128px]" : "lg:pl-[288px]"
        }`}
      >
        <div className="mx-auto min-w-0 max-w-[1720px]">
          <main className="w-full px-1 pb-10 sm:px-0">
            {accountToolbar}
            {children}
          </main>
        </div>
      </div>

      {isMobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label={t("roles.closeNavigation")}
            className="absolute inset-0 bg-black/35 backdrop-blur-sm"
            type="button"
            onClick={() => setIsMobileOpen(false)}
          />
          <GlassSurface
            as="aside"
            aria-label={t("roles.openNavigation")}
            aria-modal="true"
            className="brand-navigation !absolute bottom-3 left-3 top-3 flex w-[min(320px,calc(100vw-1.5rem))] flex-col p-4"
            material="prominent"
            role="dialog"
          >
            <div className="flex items-center justify-between gap-3">
              <Wordmark tone="navigation" />
              <Button
                aria-label={t("roles.closeNavigation")}
                size="icon"
                type="button"
                variant="ghost"
                onClick={() => setIsMobileOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="mt-5 min-h-0 flex-1 overflow-y-auto">
              <RoleNav
                items={navItems}
                variant="mobile"
                onNavigate={() => setIsMobileOpen(false)}
              />
            </div>
          </GlassSurface>
        </div>
      ) : null}
    </div>
  );
}
