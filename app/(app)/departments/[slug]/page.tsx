import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import ProfessionalCard from "@/components/features/ProfessionalCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { listDepartments, type Row } from "@/lib/queries";

// TODO: remove mock once departments are seeded
const mockDepartments: Row<"departments">[] = [
  { id: 1, name: "Acting & performance", slug: "acting-performance", sample_roles: ["Actors", "Voice artists", "Presenters"] },
  { id: 2, name: "Direction", slug: "direction", sample_roles: ["Directors", "ADs", "Script supervisors"] },
  { id: 3, name: "Cinematography", slug: "cinematography", sample_roles: ["DOPs", "Camera operators", "Focus pullers"] },
  { id: 4, name: "Writing", slug: "writing", sample_roles: ["Screenwriters", "Lyricists", "Story editors"] },
  { id: 5, name: "Editing", slug: "editing", sample_roles: ["Editors", "Colourists", "Assistant editors"] },
  { id: 6, name: "Lighting & grip", slug: "lighting-grip", sample_roles: ["Gaffers", "Light technicians", "Grips"] },
  { id: 7, name: "Choreography", slug: "choreography", sample_roles: ["Choreographers", "Dancers", "Movement"] },
  { id: 8, name: "Sound & music", slug: "sound-music", sample_roles: ["Sound designers", "Recordists", "Composers"] },
  { id: 9, name: "VFX & animation", slug: "vfx-animation", sample_roles: ["Compositors", "3D artists", "Animators"] },
  { id: 10, name: "Production", slug: "production", sample_roles: ["Producers", "Line producers", "Managers"] },
  { id: 11, name: "Makeup & hair", slug: "makeup-hair", sample_roles: ["Makeup artists", "Hair stylists", "SFX"] },
  { id: 12, name: "Costume & styling", slug: "costume-styling", sample_roles: ["Costume designers", "Stylists", "Dressers"] },
  { id: 13, name: "Art & set design", slug: "art-set-design", sample_roles: ["Art directors", "Set designers", "Props"] },
  { id: 14, name: "Production crew", slug: "production-crew", sample_roles: ["Location teams", "Runners", "Logistics"] },
  { id: 15, name: "Stunts & action", slug: "stunts-action", sample_roles: ["Stunt coordinators", "Action performers"] },
];

const pageSchema = z.object({
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional()
    .catch(undefined),
});

type RouteProps = {
  params: Promise<{ slug: string }>;
};

type PageProps = RouteProps & {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function loadDepartment(slug: string) {
  const db = await createClient();
  const departments = await listDepartments(db);
  const availableDepartments =
    departments.length > 0 ? departments : mockDepartments;

  return {
    db,
    department: availableDepartments.find((item) => item.slug === slug),
  };
}

export async function generateMetadata({
  params,
}: RouteProps): Promise<Metadata> {
  const { slug } = await params;
  const { department } = await loadDepartment(slug);

  return { title: department?.name ?? "Department" };
}

export default async function DepartmentPage({
  params,
  searchParams,
}: PageProps) {
  const [{ slug }, query] = await Promise.all([
    params,
    searchParams.then((value) => pageSchema.parse(value)),
  ]);
  const page = query.page ?? 1;
  const { db, department } = await loadDepartment(slug);

  if (!department) {
    notFound();
  }

  const result = await db.rpc("search_professionals", {
    p_department: department.id,
    p_limit: 20,
    p_offset: (page - 1) * 20,
    p_sort: "recommended",
    p_verified_credits_only: false,
  });
  const professionals = result.data ?? [];
  const totalCount = Number(professionals[0]?.total_count ?? 0);
  const departmentHref = `/departments/${encodeURIComponent(department.slug)}`;

  return (
    <main className="space-y-8">
      <header className="space-y-5">
        <Link
          href="/departments"
          className="inline-flex rounded-control text-meta text-muted outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          ← All departments
        </Link>

        <div className="space-y-3">
          <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
            {String(department.id).padStart(2, "0")} · DEPARTMENT
          </p>
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            {department.name}
          </h1>
          {department.sample_roles.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {department.sample_roles.map((role) => (
                <Badge
                  key={role}
                  className="rounded-pill bg-pill text-meta text-ink"
                >
                  {role}
                </Badge>
              ))}
            </div>
          )}
          <p className="text-body text-muted">
            Meet the people who make {department.name} happen across India.
          </p>
        </div>
      </header>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-title font-semibold text-ink">
            Professionals in {department.name}
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-meta text-muted">
              {totalCount} {totalCount === 1 ? "professional" : "professionals"}
            </p>
            <Button asChild variant="secondary">
              <Link href={`/explore?department=${department.id}`}>
                Refine in Explore <span aria-hidden="true">→</span>
              </Link>
            </Button>
          </div>
        </div>

        {result.error ? (
          <p role="status" className="text-body text-muted">
            We couldn&apos;t load professionals right now. Please try again.
          </p>
        ) : professionals.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {professionals.map((professional) => (
                <ProfessionalCard
                  key={professional.id}
                  professional={professional}
                />
              ))}
            </div>
            <nav
              aria-label="Professional results pages"
              className="flex justify-between"
            >
              {page > 1 ? (
                <Button asChild variant="outline">
                  <Link href={`${departmentHref}?page=${page - 1}`}>
                    ← Previous
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              {page * 20 < totalCount && (
                <Button asChild variant="outline">
                  <Link href={`${departmentHref}?page=${page + 1}`}>
                    Next →
                  </Link>
                </Button>
              )}
            </nav>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-card border border-line bg-card p-6 text-center">
            <p className="text-title font-semibold text-ink">
              Be the first in {department.name}.
            </p>
            <p className="text-body text-muted">
              Add your craft and experience to help others find you.
            </p>
            <Button asChild variant="secondary">
              <Link href="/onboarding">
                Complete your profile <span aria-hidden="true">→</span>
              </Link>
            </Button>
          </div>
        )}
      </section>
    </main>
  );
}
