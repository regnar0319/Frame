"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Menu, Moon, Search, Sun, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SidebarContent } from "@/components/features/Sidebar";
import type { Database } from "@/types/database";

interface TopbarProps {
  hasUnreadNotifications?: boolean;
  name?: string;
  username?: string;
  avatar?: string | null;
  profile?: Database["public"]["Tables"]["profiles"]["Row"] | null;
}

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/home", title: "Home feed" },
  { prefix: "/explore", title: "Explore professionals" },
  { prefix: "/departments", title: "Departments" },
  { prefix: "/projects", title: "Projects & collaborations" },
  { prefix: "/opportunities", title: "Job opportunities" },
  { prefix: "/messages", title: "Messages" },
  { prefix: "/recruiter", title: "Recruiter dashboard" },
  { prefix: "/organizations", title: "Production house" },
  { prefix: "/wallet", title: "Payments" },
  { prefix: "/settings", title: "Settings" },
];

function getRouteTitle(pathname: string): string {
  const match = ROUTE_TITLES.find(
    (item) => pathname === item.prefix || pathname.startsWith(`${item.prefix}/`),
  );
  if (match) return match.title;

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) return "Home feed";
  const lastSegment = segments[segments.length - 1];
  return lastSegment
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const THEME_EVENT = "crewline-theme";

function subscribeTheme(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  return () => window.removeEventListener(THEME_EVENT, callback);
}

function getThemeSnapshot(): "light" | "dark" {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function getThemeServerSnapshot(): null {
  return null;
}

export function Topbar({
  hasUnreadNotifications = true,
  name = "Crewline Member",
  username = "",
  avatar = null,
}: TopbarProps) {
  const pathname = usePathname();
  const [prevPathname, setPrevPathname] = React.useState(pathname);
  const [query, setQuery] = React.useState("");
  const [language, setLanguage] = React.useState<"EN" | "HI">("EN");
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = React.useState(false);

  // Close the drawer and mobile search bar on route change without an effect
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setIsDrawerOpen(false);
    setIsMobileSearchOpen(false);
  }

  const theme = React.useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot,
  );

  // Known limitation: without a pre-hydration inline script in app/layout.tsx
  // (protected in this sprint), returning dark-mode users may see a brief light flash on load.
  React.useEffect(() => {
    let initial: "light" | "dark" = "light";
    try {
      const saved = window.localStorage.getItem("crewline-theme");
      if (saved === "dark" || saved === "light") {
        initial = saved;
      } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
        initial = "dark";
      }
    } catch {
      if (
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ) {
        initial = "dark";
      }
    }

    document.documentElement.classList.toggle("dark", initial === "dark");
    window.dispatchEvent(new Event(THEME_EVENT));
  }, []);

  function handleToggleTheme() {
    const next: "light" | "dark" = theme === "dark" ? "light" : "dark";
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem("crewline-theme", next);
    } catch {
      // Ignore storage errors (e.g. private browsing or quota exceeded)
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  }

  const title = getRouteTitle(pathname);

  return (
    <header className="sticky top-0 z-30 flex flex-col border-b border-line bg-card">
      <div className="flex h-14 items-center justify-between gap-4 px-4 md:px-6">
        {/* Left: Mobile Menu Trigger & Title */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Open navigation drawer"
            className="flex size-8 items-center justify-center rounded-control text-ink transition-colors hover:bg-pill outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden"
          >
            <Menu className="size-5 shrink-0" />
          </button>

          <span className="text-body font-semibold text-ink truncate">
            {title}
          </span>
        </div>

        {/* Center: Search (centered, not full width, rounded-control) */}
        <div className="relative hidden max-w-sm flex-1 md:block lg:max-w-md">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, skills, projects and opportunities"
            aria-label="Search people, skills, projects and opportunities"
            className="h-8 w-full rounded-control border border-line bg-pill pl-8.5 pr-3 text-meta text-ink outline-none placeholder:text-meta placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>

        {/* Right: Theme toggle, INDIA / EN and Notifications • */}
        <div className="flex shrink-0 items-center gap-3 sm:gap-5">
          {/* Mobile search toggle icon */}
          <button
            type="button"
            onClick={() => setIsMobileSearchOpen((prev) => !prev)}
            aria-label={isMobileSearchOpen ? "Close search bar" : "Open search bar"}
            className="flex size-7 items-center justify-center rounded-control text-ink transition-colors hover:bg-pill outline-none focus-visible:ring-2 focus-visible:ring-accent md:hidden"
          >
            {isMobileSearchOpen ? (
              <X className="size-4 shrink-0 text-ink" />
            ) : (
              <Search className="size-4 shrink-0 text-muted" />
            )}
          </button>

          {/* Dark / Light theme toggle */}
          {theme !== null ? (
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
              }
              aria-pressed={theme === "dark"}
              className="flex size-7 items-center justify-center rounded-control border border-line text-muted transition-colors hover:bg-pill hover:text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {theme === "dark" ? (
                <Sun className="size-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="size-3.5 shrink-0" aria-hidden="true" />
              )}
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-control border border-line text-muted"
            />
          )}

          {/* INDIA / EN plain text button */}
          <button
            type="button"
            onClick={() => setLanguage((prev) => (prev === "EN" ? "HI" : "EN"))}
            aria-label={`Region and language: India / ${language}. Toggle language`}
            className="rounded-control text-meta text-muted outline-none transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-accent"
          >
            INDIA / <span className="font-semibold text-ink">{language}</span>
          </button>

          {/* Notifications • plain text button (no route) */}
          <button
            type="button"
            aria-label={hasUnreadNotifications ? "Notifications (unread)" : "Notifications"}
            className="inline-flex items-center gap-1 rounded-control text-meta font-medium text-ink outline-none transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span>Notifications</span>
            {hasUnreadNotifications && (
              <span className="text-accent" aria-hidden="true">
                •
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Collapsible Full-Width Search Input */}
      {isMobileSearchOpen && (
        <div className="border-t border-line px-4 py-2 md:hidden">
          <div className="relative w-full">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people, skills, projects and opportunities"
              aria-label="Search people, skills, projects and opportunities"
              className="h-8 w-full rounded-control border border-line bg-pill pl-8.5 pr-3 text-meta text-ink outline-none placeholder:text-meta placeholder:text-muted focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>
        </div>
      )}

      {/* Left Sheet Drawer for Mobile */}
      <Sheet open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
        <SheetContent side="left" className="w-[220px] p-0 border-r border-line bg-card">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation menu</SheetTitle>
          </SheetHeader>
          <SidebarContent
            name={name}
            username={username}
            avatarUrl={avatar}
            onNavigate={() => setIsDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </header>
  );
}
