import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Database } from "@/types/database";

export type Professional =
  Database["public"]["Functions"]["search_professionals"]["Returns"][number];

type ProfessionalCardProps = {
  professional: Professional;
};

export default function ProfessionalCard({
  professional,
}: ProfessionalCardProps) {
  const initials = professional.full_name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  let availabilityLabel: string | null = null;
  let isBusy = false;

  if (professional.availability === "available") {
    availabilityLabel = "Available";
  } else if (professional.availability === "available_from") {
    const availableDate = professional.available_from
      ? new Date(professional.available_from)
      : null;
    if (availableDate && !Number.isNaN(availableDate.getTime())) {
      availabilityLabel = `Available from ${new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }).format(availableDate)}`;
    }
  } else if (professional.availability === "busy") {
    availabilityLabel = "Busy";
    isBusy = true;
  }

  const professionalDetails: string[] = [];
  if (professional.city) {
    professionalDetails.push(professional.city);
  }
  if (Number.isFinite(professional.years_experience)) {
    professionalDetails.push(
      professional.years_experience === 1
        ? "1 year"
        : `${professional.years_experience} years`,
    );
  }

  return (
    <article className="flex h-full flex-col rounded-card border border-line bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <Avatar className="size-12">
          <AvatarImage
            src={professional.avatar_url || undefined}
            alt={professional.full_name}
          />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        {availabilityLabel && (
          <Badge className={isBusy ? "bg-pill text-muted" : "bg-pill text-ink"}>
            {availabilityLabel}
          </Badge>
        )}
      </div>

      <div className="mt-4 flex items-center gap-1.5">
        <h2 className="text-title font-semibold text-ink">
          {professional.full_name}
        </h2>
        {professional.is_verified && (
          <BadgeCheck
            aria-label="Verified"
            role="img"
            className="size-4 shrink-0 text-ink"
          />
        )}
      </div>
      {professional.headline && (
        <p className="mt-1 text-body text-ink">{professional.headline}</p>
      )}
      {professionalDetails.length > 0 && (
        <p className="mt-2 text-meta text-muted">
          {professionalDetails.join(" · ")}
        </p>
      )}
      {professional.specialties.length > 0 && (
        <p className="mt-2 text-meta text-muted">
          {professional.specialties.join(" • ")}
        </p>
      )}

      <div className="mt-auto pt-4">
        <Button asChild variant="secondary" className="w-full">
          <Link href={`/${professional.username}`}>
            View profile <span aria-hidden="true">→</span>
          </Link>
        </Button>
      </div>
    </article>
  );
}
