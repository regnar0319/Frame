"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, MapPin, Calendar, Banknote, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Database } from "@/types/database";

export const COMMITMENT_LABELS: Record<string, string> = {
  fair_pay: "Fair pay",
  safe_sets: "Safe sets",
  inclusive_crews: "Inclusive crews",
  credit_for_all: "Credit for every contribution",
};

export const COMPENSATION_LABELS: Record<string, string> = {
  paid: "Paid collaboration",
  stipend: "Stipend",
  deferred: "Deferred compensation",
  unpaid: "Unpaid collaboration",
};

export const PROJECT_TYPE_LABELS: Record<string, string> = {
  feature: "Feature film",
  short: "Short film",
  documentary: "Documentary",
  series: "Series",
  web_series: "Web series",
  ad: "Commercial / Ad",
  music_video: "Music video",
  other: "Project",
};

export const PROJECT_STATUS_LABELS: Record<string, string> = {
  development: "Development",
  recruiting: "Recruiting crew",
  in_production: "In production",
  post_production: "Post-production",
  released: "Released",
};

export function formatStartMonth(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return null;
    const formatted = d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
    return `Starting ${formatted}`;
  } catch {
    return null;
  }
}

export interface ProjectCardData {
  id: string;
  title: string;
  type?: Database["public"]["Enums"]["project_type"] | null;
  summary?: string | null;
  cover?: string | null;
  coverUrl?: string | null;
  cover_url?: string | null;
  city?: string | null;
  state?: string | null;
  location?: string | null;
  compensation?: Database["public"]["Enums"]["comp_type"] | null;
  startDate?: string | null;
  start_date?: string | null;
  status?: Database["public"]["Enums"]["project_status"] | null;
  commitments?: string[] | null;
  owner?: {
    id?: string;
    name?: string;
    username?: string;
    avatarUrl?: string | null;
  } | null;
  openPositionsCount?: number;
}

export interface ProjectCardProps {
  project: ProjectCardData;
  featured?: boolean;
  hideViewRoles?: boolean;
  showContact?: boolean;
  isOwner?: boolean;
  className?: string;
}

export function ProjectCard({
  project,
  featured = false,
  hideViewRoles = false,
  showContact = true,
  isOwner = false,
  className,
}: ProjectCardProps) {
  const [contactFeedback, setContactFeedback] = React.useState<string | null>(null);
  const [contactError, setContactError] = React.useState<string | null>(null);
  const [contacting, setContacting] = React.useState(false);

  const coverSrc =
    project.coverUrl ||
    project.cover_url ||
    project.cover ||
    "/images/coast-cover.jpg";

  const derivedLocation =
    project.location ||
    [project.city, project.state].filter(Boolean).join(", ");

  const rawDate = project.startDate || project.start_date;
  const formattedStart = formatStartMonth(rawDate);

  const typeLabel = project.type
    ? PROJECT_TYPE_LABELS[project.type] ?? project.type
    : "Project";

  const statusLabel = project.status
    ? PROJECT_STATUS_LABELS[project.status] ?? project.status
    : "Recruiting";

  const compLabel = project.compensation
    ? COMPENSATION_LABELS[project.compensation] ?? project.compensation
    : "Paid collaboration";

  const commitmentsList = (project.commitments ?? []).filter((c) =>
    Boolean(COMMITMENT_LABELS[c]),
  );

  async function handleContactProducer() {
    if (contacting) return;
    setContacting(true);
    setContactError(null);
    setContactFeedback(null);

    try {
      const res = await fetch(`/api/v1/projects/${project.id}/contact`, {
        method: "POST",
      });
      const json = (await res.json().catch(() => null)) as {
        data: unknown;
        error: string | null;
      } | null;

      if (res.status === 501) {
        // Direct messaging policies pending in schema
        setContactError(
          json?.error ||
            "Direct messaging is not yet supported: conversation creation policies are pending in the database schema.",
        );
      } else if (!res.ok) {
        setContactError(json?.error || "Could not contact producer. Please sign in.");
      } else {
        setContactFeedback("Conversation opened with producer.");
      }
    } catch {
      setContactError("Could not reach messaging service.");
    } finally {
      setContacting(false);
    }
  }

  return (
    <article
      data-testid={`project-card-${project.id}`}
      className={cn(
        "flex flex-col gap-5 rounded-card border border-line bg-card p-5 sm:p-6 text-ink transition-all",
        featured && "ring-1 ring-ink/10",
        className,
      )}
    >
      {/* Featured / Cover Image */}
      {coverSrc && (
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-control bg-canvas">
          <Image
            src={coverSrc}
            alt={project.title}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 70vw, 800px"
            className="object-cover grayscale transition-transform duration-300 hover:scale-[1.01]"
            priority={featured}
          />
        </div>
      )}

      {/* Eyebrow: Type and Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
          {typeLabel} · {statusLabel}
        </span>

        {typeof project.openPositionsCount === "number" && project.openPositionsCount > 0 && (
          <Badge variant="default" className="text-[11px] font-medium text-ink bg-pill">
            {project.openPositionsCount} {project.openPositionsCount === 1 ? "open role" : "open roles"}
          </Badge>
        )}
      </div>

      {/* Title & Summary */}
      <div className="flex flex-col gap-2">
        <h2 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-ink">
          {project.title}
        </h2>
        {project.summary && (
          <p className="text-[13px] sm:text-[14px] leading-relaxed text-muted line-clamp-3">
            {project.summary}
          </p>
        )}
      </div>

      {/* Meta Row: Location, Compensation, Start Date */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] text-muted">
        {derivedLocation && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
            <span className="text-ink font-medium">{derivedLocation}</span>
          </span>
        )}

        <span className="inline-flex items-center gap-1.5">
          <Banknote className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
          <span>{compLabel}</span>
        </span>

        {formattedStart && (
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="size-3.5 shrink-0 text-muted" aria-hidden="true" />
            <span>{formattedStart}</span>
          </span>
        )}
      </div>

      {/* Values / Commitments strip */}
      {commitmentsList.length > 0 && (
        <div className="flex flex-col gap-2 pt-1 border-t border-line/60">
          <span className="text-[10px] uppercase tracking-[0.14em] text-muted font-medium">
            PROJECT COMMITMENTS
          </span>
          <div className="flex flex-wrap gap-1.5">
            {commitmentsList.map((key) => (
              <span
                key={key}
                className="inline-flex items-center gap-1 rounded-pill bg-pill px-2.5 py-1 text-[11px] font-medium text-ink"
              >
                <Check className="size-3 text-ink" aria-hidden="true" />
                {COMMITMENT_LABELS[key]}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Inline Feedback / Errors for Producer Contact */}
      {contactError && (
        <div className="flex items-start gap-2 rounded-control border border-line bg-canvas p-3 text-[12px] text-muted">
          <ShieldAlert className="size-4 shrink-0 text-ink mt-0.5" aria-hidden="true" />
          <span>{contactError}</span>
        </div>
      )}

      {contactFeedback && (
        <div className="rounded-control border border-line bg-canvas p-3 text-[12px] text-ink font-medium">
          {contactFeedback}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        {!hideViewRoles && (
          <Button asChild variant="default" size="sm" className="h-9 px-4 text-[12px]">
            <Link href={`/projects/${project.id}`}>
              View open roles
              <ArrowRight className="size-3.5 ml-1" aria-hidden="true" />
            </Link>
          </Button>
        )}

        {showContact && !isOwner && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleContactProducer}
            disabled={contacting}
            className="h-9 px-4 text-[12px]"
          >
            {contacting ? "Contacting..." : "Contact producer"}
          </Button>
        )}
      </div>
    </article>
  );
}
