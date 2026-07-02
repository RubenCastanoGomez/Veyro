"use client";

import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarDays,
  CarFront,
  ClipboardList,
  Clock,
  LayoutDashboard,
  Map,
  MapPin,
  Radio,
  Route,
  Table2,
  UserRound,
  Users
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils/cn";

type RoleNavProps = {
  collapsed?: boolean;
  items: { href: string; iconKey?: string; label: string }[];
  onNavigate?: () => void;
  variant?: "mobile" | "rail" | "tabs";
};

const iconByLabel: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  Active: Radio,
  Alerts: Bell,
  Dashboard: LayoutDashboard,
  Drivers: Users,
  Events: CalendarDays,
  History: Clock,
  Incidents: AlertTriangle,
  Locations: MapPin,
  "Live map": Map,
  Metrics: BarChart3,
  "New transfer": Route,
  Operations: Table2,
  Transfers: ClipboardList,
  Vehicles: CarFront
};

export function RoleNav({
  collapsed = false,
  items,
  onNavigate,
  variant = "tabs"
}: RoleNavProps) {
  const pathname = usePathname();

  const navClassName = cn(
    variant === "rail" && "scrollbar-soft grid gap-1 overflow-y-auto p-1",
    variant === "tabs" &&
      "mx-auto flex w-full max-w-7xl gap-2 overflow-x-auto px-4 pb-4 sm:px-6 lg:px-8",
    variant === "mobile" && "scrollbar-soft grid gap-1 overflow-y-auto"
  );

  return (
    <nav aria-label="Role navigation" className={navClassName}>
      {items.map((item) => {
        const isActive =
          pathname === item.href ||
          (item.href !== "/" && pathname.startsWith(`${item.href}/`));
        const Icon = iconByLabel[item.iconKey ?? item.label] ?? UserRound;

        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "focus-ring flex items-center gap-2 whitespace-nowrap border text-sm font-medium transition-colors",
              variant !== "rail" && "interactive-lift",
              variant === "rail" &&
                "rounded-2xl px-3 py-2.5 text-muted hover:bg-panel/64 hover:text-ink",
              variant === "rail" && collapsed && "justify-center px-2.5",
              variant === "tabs" && "rounded-2xl px-3 py-2 shadow-soft",
              variant === "mobile" && "rounded-2xl px-3 py-2 text-sm",
              isActive
                ? "border-action/40 bg-action/12 text-action shadow-soft"
                : "border-transparent text-muted"
            )}
            href={item.href}
            key={item.href}
            title={item.label}
            onClick={onNavigate}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {collapsed && variant === "rail" ? (
              <span className="sr-only">{item.label}</span>
            ) : (
              item.label
            )}
          </Link>
        );
      })}
    </nav>
  );
}
