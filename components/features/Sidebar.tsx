"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  Building2,
  Compass,
  FolderKanban,
  Home,
  Layers,
  MessageSquare,
  Wallet,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

export interface NavItemConfig {
  label: string;
  mobileTabLabel: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isPrimaryTab: boolean;
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    label: "Home feed",
    mobileTabLabel: "Home",
    href: "/home",
    icon: Home,
    isPrimaryTab: true,
  },
  {
    label: "Explore professionals",
    mobileTabLabel: "Explore",
    href: "/explore",
    icon: Compass,
    isPrimaryTab: true,
  },
  {
    label: "Departments",
    mobileTabLabel: "Departments",
    href: "/departments",
    icon: Layers,
    isPrimaryTab: false,
  },
  {
    label: "Projects",
    mobileTabLabel: "Projects",
    href: "/projects",
    icon: FolderKanban,
    isPrimaryTab: true,
  },
  {
    label: "Opportunities",
    mobileTabLabel: "Opportunities",
    href: "/opportunities",
    icon: Briefcase,
    isPrimaryTab: true,
  },
  {
    label: "Messages",
    mobileTabLabel: "Messages",
    href: "/messages",
    icon: MessageSquare,
    isPrimaryTab: true,
  },
  {
    label: "Recruiter studio",
    mobileTabLabel: "Recruiter",
    href: "/recruiter",
    icon: Building2,
    isPrimaryTab: false,
  },
  {
    label: "Credit wallet",
    mobileTabLabel: "Wallet",
    href: "/wallet",
    icon: Wallet,
    isPrimaryTab: false,
  },
];

export interface SidebarProps {
  name: string;
  username: string;
  avatar?: string | null;
  avatarUrl?: string | null;
  profile?: Database["public"]["Tables"]["profiles"]["Row"] | null;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function SidebarContent({
  name,
  username,
  avatarUrl,
  onNavigate,
}: {
  name: string;
  username: string;
  avatarUrl: string | null;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const profileHref = username ? `/${username}` : "/settings";

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex h-full flex-col justify-between bg-card px-3 py-6 text-ink">
      <div className="flex flex-col gap-6">
        {/* Wordmark and tagline */}
        <Link
          href="/home"
          onClick={onNavigate}
          className="flex flex-col gap-1 px-2 outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          <span className="text-[20px] font-bold tracking-tight uppercase text-ink leading-none">
            CREWLINE
          </span>
          <span className="text-[8.5px] uppercase tracking-[0.18em] text-muted font-medium">
            EVERY CRAFT. CONNECTED.
          </span>
        </Link>

        {/* WORKSPACE Nav */}
        <nav aria-label="Workspace" className="flex flex-col gap-1">
          <span className="px-2 pb-1 text-[9.5px] uppercase tracking-[0.14em] text-muted font-medium">
            WORKSPACE
          </span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-[13px] transition-colors outline-none",
                  "focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-1 focus-visible:ring-offset-card",
                  active
                    ? "bg-ink font-medium text-card"
                    : "font-normal text-ink hover:bg-pill",
                )}
              >
                <Icon className="size-[15px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* 1px border-line divider above YOUR NETWORK */}
        <div className="flex flex-col gap-1.5 border-t border-line px-2 pt-4">
          <span className="text-[9.5px] uppercase tracking-[0.14em] text-muted font-medium">
            YOUR NETWORK
          </span>
          <div className="flex flex-col pt-0.5">
            <span className="text-[12px] font-medium text-ink">
              Mumbai Film Collective
            </span>
            <span className="text-[10.5px] text-muted">
              Independent cinema · India
            </span>
          </div>
        </div>
      </div>

      {/* User chip and Settings */}
      <div className="flex flex-col gap-3 pt-4">
        <Link
          href={profileHref}
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-control bg-canvas p-2.5 transition-colors hover:bg-pill outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <Avatar className="size-8 shrink-0">
            {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
            <AvatarFallback className="text-[11px] font-medium text-ink bg-pill">
              {getInitials(name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-[12px] font-semibold text-ink">
              {name}
            </span>
            <span className="text-[10px] text-muted">View your profile →</span>
          </div>
        </Link>

        <Link
          href="/settings"
          onClick={onNavigate}
          className="px-2 text-[12px] text-muted transition-colors hover:text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          Settings ↗
        </Link>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  const pathname = usePathname();
  const activeAvatar = props.avatar ?? props.avatarUrl ?? null;

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const primaryTabs = NAV_ITEMS.filter((item) => item.isPrimaryTab);

  return (
    <>
      {/* Desktop Sidebar (hidden below md breakpoint) */}
      <aside className="hidden w-[190px] shrink-0 border-r border-line bg-card md:block">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarContent
            name={props.name}
            username={props.username}
            avatarUrl={activeAvatar}
          />
        </div>
      </aside>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around border-t border-line bg-card px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 rounded-control py-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ink",
                active ? "font-semibold text-ink" : "text-muted hover:text-ink",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="text-[10.5px] leading-none">{item.mobileTabLabel}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
