import Link from "next/link";
import { cn } from "@/lib/utils";

export interface ProjectTabsProps {
  activeTab: "discover" | "collaborations" | "saved";
  className?: string;
}

export function ProjectTabs({ activeTab, className }: ProjectTabsProps) {
  return (
    <nav
      className={cn("flex border-b border-line gap-6 overflow-x-auto", className)}
      aria-label="Projects navigation"
    >
      <Link
        href="/projects"
        className={cn(
          "pb-3 text-[13px] transition-colors relative whitespace-nowrap outline-none focus-visible:ring-1 focus-visible:ring-ink",
          activeTab === "discover" ? "font-semibold text-ink" : "text-muted hover:text-ink",
        )}
      >
        Discover projects
        {activeTab === "discover" && (
          <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-ink" />
        )}
      </Link>
      <Link
        href="/projects/collaborations"
        className={cn(
          "pb-3 text-[13px] transition-colors relative whitespace-nowrap outline-none focus-visible:ring-1 focus-visible:ring-ink",
          activeTab === "collaborations" ? "font-semibold text-ink" : "text-muted hover:text-ink",
        )}
      >
        My collaborations
        {activeTab === "collaborations" && (
          <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-ink" />
        )}
      </Link>
      <Link
        href="/projects?tab=saved"
        className={cn(
          "pb-3 text-[13px] transition-colors relative whitespace-nowrap outline-none focus-visible:ring-1 focus-visible:ring-ink",
          activeTab === "saved" ? "font-semibold text-ink" : "text-muted hover:text-ink",
        )}
      >
        Saved
        {activeTab === "saved" && (
          <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-ink" />
        )}
      </Link>
    </nav>
  );
}
