import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, ShieldCheck } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Row } from "@/lib/queries";

type ProfileHeaderProps = {
  profile: Row<"profiles">;
  isOwner: boolean;
  featuredDepartment?: string | null;
  verifiedCreditsCount?: number;
};

const languageNames: Record<string, string> = {
  hi: "Hindi",
  en: "English",
  mr: "Marathi",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  bn: "Bengali",
};

function getInitials(fullName: string): string {
  const initials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return initials || "?";
}

function formatCount(count: number | null): string {
  const value = count ?? 0;
  if (value < 1000) {
    return String(value);
  }

  const thousands = (value / 1000).toFixed(1);
  return `${thousands.endsWith(".0") ? thousands.slice(0, -2) : thousands}k`;
}

function getAvailabilityLabel(profile: Row<"profiles">): string | null {
  if (profile.availability === "available") {
    return "Available now";
  }

  if (profile.availability === "available_from" && profile.available_from) {
    const date = new Date(profile.available_from);
    if (Number.isNaN(date.getTime())) {
      return null;
    }

    const formattedDate = new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(date);
    return `Available from ${formattedDate}`;
  }

  return null;
}

export default function ProfileHeader({
  profile,
  isOwner,
  featuredDepartment,
  verifiedCreditsCount,
}: ProfileHeaderProps) {
  const city = profile.city?.trim();
  const country = profile.country?.trim();
  const location = city
    ? `${city}, ${country || "India"}`
    : country;
  const languages = profile.languages
    ?.map((code) => languageNames[code] ?? code)
    .filter(Boolean)
    .join(", ");
  const experience =
    profile.years_experience === null
      ? null
      : `${profile.years_experience} ${
          profile.years_experience === 1 ? "year" : "years"
        } of experience`;
  const meta = [location, languages, experience].filter(Boolean).join(" · ");
  const availabilityLabel = getAvailabilityLabel(profile);
  const showVerifiedCreditsBadge =
    typeof verifiedCreditsCount === "number" &&
    Number.isFinite(verifiedCreditsCount) &&
    verifiedCreditsCount > 0;
  const verifiedCreditsLabel =
    verifiedCreditsCount === 1
      ? "Verified credit · 1"
      : showVerifiedCreditsBadge
        ? `Verified credits · ${verifiedCreditsCount}`
        : "";
  const verifiedCreditsTitle = showVerifiedCreditsBadge
    ? `${verifiedCreditsCount} project credits confirmed with proof`
    : "";

  return (
    <section className="overflow-hidden rounded-card border border-line bg-card">
      <div className="relative h-36 rounded-t-card bg-pill sm:h-44">
        {profile.cover_url && (
          <Image
            alt={`${profile.full_name}'s cover photo`}
            className="object-cover grayscale"
            fill
            sizes="(min-width: 640px) 100vw, 100vw"
            src={profile.cover_url}
            unoptimized
          />
        )}
        {featuredDepartment && (
          <Badge className="absolute left-4 top-4 bg-card text-ink">
            FEATURED PROFESSIONAL / {featuredDepartment.toUpperCase()}
          </Badge>
        )}
      </div>

      <div className="bg-card p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:justify-between">
          <div className="min-w-0">
            <Avatar
              aria-label={`${profile.full_name}'s profile photo`}
              className="relative z-10 -mt-10 size-20 border-4 border-card bg-card sm:-mt-12 sm:size-24"
            >
              <AvatarImage
                alt={`${profile.full_name}'s profile photo`}
                src={profile.avatar_url ?? undefined}
              />
              <AvatarFallback className="text-title font-semibold">
                {getInitials(profile.full_name)}
              </AvatarFallback>
            </Avatar>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <h2 className="text-h1 font-semibold text-ink">
                {profile.full_name}
              </h2>
              {profile.is_verified && (
                <BadgeCheck
                  aria-label="Verified"
                  className="size-5 text-ink"
                  role="img"
                />
              )}
            </div>

            {profile.headline && (
              <p className="mt-1 text-body font-medium text-ink">
                {profile.headline}
              </p>
            )}
            {meta && <p className="mt-2 text-meta text-muted">{meta}</p>}
            {(availabilityLabel || showVerifiedCreditsBadge) && (
              <div className="flex flex-wrap items-center gap-2">
                {availabilityLabel && (
                  <Badge className="mt-3">{availabilityLabel}</Badge>
                )}
                {showVerifiedCreditsBadge && (
                  <Badge
                    aria-label={verifiedCreditsTitle}
                    className="mt-3 rounded-pill bg-pill text-meta text-ink"
                    title={verifiedCreditsTitle}
                  >
                    <ShieldCheck aria-hidden="true" />
                    {verifiedCreditsLabel}
                  </Badge>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3 sm:pt-1">
            {isOwner ? (
              <Button asChild variant="secondary">
                <Link href={`/${profile.username}/edit`}>Edit profile</Link>
              </Button>
            ) : (
              <>
                <Button type="button" variant="secondary">
                  Connect +
                </Button>
                <Button type="button">Message</Button>
              </>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5 sm:gap-6">
          <p className="text-meta text-ink sm:text-body">
            <span className="font-semibold">
              {formatCount(profile.project_credits_count)}
            </span>{" "}
            <span className="text-muted">Project credits</span>
          </p>
          <p className="text-meta text-ink sm:text-body">
            <span className="font-semibold">
              {formatCount(profile.connections_count)}
            </span>{" "}
            <span className="text-muted">Connections</span>
          </p>
          <p className="text-meta text-ink sm:text-body">
            <span className="font-semibold">
              {formatCount(profile.collaborators_count)}
            </span>{" "}
            <span className="text-muted">Collaborators</span>
          </p>
        </div>
      </div>
    </section>
  );
}
