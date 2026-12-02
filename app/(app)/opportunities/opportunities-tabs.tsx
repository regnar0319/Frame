"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export type OpportunitiesTab = "discover" | "saved" | "applied";

interface OpportunitiesTabsProps {
  activeTab: OpportunitiesTab;
  counts: {
    discover: number;
    saved: number;
    applied: number;
  };
  hrefs: {
    discover: string;
    saved: string;
    applied: string;
  };
}

export function OpportunitiesTabs({
  activeTab,
  counts,
  hrefs,
}: OpportunitiesTabsProps) {
  const tabs: Array<{ id: OpportunitiesTab; label: string; count: number; href: string }> = [
    { id: "discover", label: "Discover", count: counts.discover, href: hrefs.discover },
    { id: "saved", label: "Saved", count: counts.saved, href: hrefs.saved },
    { id: "applied", label: "Applied", count: counts.applied, href: hrefs.applied },
  ];

  return (
    <nav
      role="tablist"
      aria-label="Opportunity buckets"
      className="inline-flex flex-wrap items-center gap-1 rounded-pill border border-line bg-pill p-1"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            role="tab"
            aria-selected={isActive}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-meta font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent",
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted hover:text-ink",
            )}
          >
            <span>{tab.label}</span>
            <span
              className={cn(
                "rounded-pill px-1.5 py-0.5 text-eyebrow font-semibold leading-none",
                isActive
                  ? "bg-card/20 text-accent-foreground"
                  : "bg-card text-ink",
              )}
            >
              {tab.count}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
