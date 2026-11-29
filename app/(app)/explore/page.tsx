import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import ProfessionalCard, {
  type Professional,
} from "@/components/features/ProfessionalCard";
import ExploreFilters, {
  type ExploreFilterValues,
} from "./explore-filters";
import { listDepartments, type Row } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Explore professionals" };

const cities = [
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Kochi",
  "Pune",
  "Kolkata",
] as const;
const languages = ["hi", "en", "mr", "ta", "te", "ml", "kn", "bn"] as const;
const availabilities = ["available", "available_from", "busy"] as const;
const sortOptions = ["recommended", "experience", "recent"] as const;

const querySchema = z.object({
  q: z.string().trim().min(1).max(200).optional().catch(undefined),
  department: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(15))
    .optional()
    .catch(undefined),
  city: z.enum(cities).optional().catch(undefined),
  minExperience: z
    .enum(["1", "3", "5", "10"])
    .transform(Number)
    .optional()
    .catch(undefined),
  languages: z
    .string()
    .transform((value) => value.split(",").map((language) => language.trim()))
    .pipe(z.array(z.enum(languages)).min(1).max(languages.length))
    .optional()
    .catch(undefined),
  availability: z.enum(availabilities).optional().catch(undefined),
  verifiedOnly: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional()
    .catch(undefined),
  sort: z.enum(sortOptions).optional().catch(undefined),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional()
    .catch(undefined),
});

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type DepartmentOption = Pick<Row<"departments">, "id" | "name">;

// TODO: remove mock once profiles are seeded
const mockProfessionals: Professional[] = [
  {
    id: "aditi-rao",
    username: "aditi-rao",
    full_name: "Aditi Rao",
    headline: "Cinematographer",
    avatar_url: "/images/aditi.jpg",
    city: "Mumbai",
    years_experience: 8,
    is_verified: true,
    availability: "available",
    available_from: "",
    specialties: ["Narrative", "Documentary"],
    total_count: 6,
  },
  {
    id: "kabir-menon",
    username: "kabir-menon",
    full_name: "Kabir Menon",
    headline: "Sound designer",
    avatar_url: "/images/kabir.jpg",
    city: "Bengaluru",
    years_experience: 6,
    is_verified: true,
    availability: "available",
    available_from: "",
    specialties: ["Location sound", "Mixing"],
    total_count: 6,
  },
  {
    id: "meera-nair",
    username: "meera-nair",
    full_name: "Meera Nair",
    headline: "Production designer",
    avatar_url: "/images/meera.jpg",
    city: "Kochi",
    years_experience: 9,
    is_verified: true,
    availability: "available",
    available_from: "",
    specialties: ["Art direction", "Set design"],
    total_count: 6,
  },
  {
    id: "rohan-shah",
    username: "rohan-shah",
    full_name: "Rohan Shah",
    headline: "Editor",
    avatar_url: "/images/rohan.jpg",
    city: "Pune",
    years_experience: 5,
    is_verified: true,
    availability: "available",
    available_from: "",
    specialties: ["Avid", "DaVinci Resolve"],
    total_count: 6,
  },
  {
    id: "sana-sheikh",
    username: "sana-sheikh",
    full_name: "Sana Sheikh",
    headline: "Costume designer",
    avatar_url: "/images/sana.jpg",
    city: "Hyderabad",
    years_experience: 7,
    is_verified: true,
    availability: "available",
    available_from: "",
    specialties: ["Period costume", "Styling"],
    total_count: 6,
  },
  {
    id: "dev-iyer",
    username: "dev-iyer",
    full_name: "Dev Iyer",
    headline: "Lighting technician",
    avatar_url: "/images/dev.jpg",
    city: "Chennai",
    years_experience: 12,
    is_verified: true,
    availability: "available",
    available_from: "",
    specialties: ["Gaffer", "Studio lighting"],
    total_count: 6,
  },
];

export default async function ExplorePage({ searchParams }: PageProps) {
  const query = querySchema.parse(await searchParams);
  const page = query.page ?? 1;
  const filters: ExploreFilterValues = {
    q: query.q,
    department: query.department,
    city: query.city,
    minExperience: query.minExperience,
    languages: query.languages,
    availability: query.availability,
    verifiedOnly: query.verifiedOnly ?? false,
    sort: query.sort ?? "recommended",
    page,
  };
  const hasFilters = Boolean(
    filters.q ||
      filters.department ||
      filters.city ||
      filters.minExperience ||
      filters.languages?.length ||
      filters.availability ||
      filters.verifiedOnly,
  );
  const rpcArgs = {
    p_limit: 20,
    p_offset: (page - 1) * 20,
    p_sort: filters.sort,
    p_verified_credits_only: filters.verifiedOnly,
    ...(filters.q ? { p_q: filters.q } : {}),
    ...(filters.department !== undefined
      ? { p_department: filters.department }
      : {}),
    ...(filters.city ? { p_city: filters.city } : {}),
    ...(filters.minExperience !== undefined
      ? { p_min_experience: filters.minExperience }
      : {}),
    ...(filters.languages?.length
      ? { p_languages: filters.languages }
      : {}),
    ...(filters.availability
      ? { p_availability: filters.availability }
      : {}),
  };

  const db = await createClient();
  const [departments, result] = await Promise.all([
    listDepartments(db),
    db.rpc("search_professionals", rpcArgs),
  ]);
  if (result.error) {
    throw new Error(result.error.message);
  }

  const rows = result.data ?? [];
  const useMock = rows.length === 0 && !hasFilters && page === 1;
  const professionals = useMock ? mockProfessionals : rows;
  const totalCount = useMock
    ? mockProfessionals.length
    : Number(rows[0]?.total_count ?? 0);

  function pageHref(targetPage: number) {
    const params = new URLSearchParams();
    if (filters.q) params.set("q", filters.q);
    if (filters.department !== undefined) {
      params.set("department", String(filters.department));
    }
    if (filters.city) params.set("city", filters.city);
    if (filters.minExperience !== undefined) {
      params.set("minExperience", String(filters.minExperience));
    }
    if (filters.languages?.length) {
      params.set("languages", filters.languages.join(","));
    }
    if (filters.availability) {
      params.set("availability", filters.availability);
    }
    if (filters.verifiedOnly) params.set("verifiedOnly", "true");
    if (filters.sort !== "recommended") params.set("sort", filters.sort);
    if (targetPage > 1) params.set("page", String(targetPage));
    const queryString = params.toString();
    return queryString ? `/explore?${queryString}` : "/explore";
  }

  const departmentOptions: DepartmentOption[] = departments.map(
    ({ id, name }) => ({ id, name }),
  );

  return (
    <main className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-h1 font-semibold tracking-tight text-ink">
          Find the people behind the possible.
        </h1>
        <p className="text-body text-muted">
          Discover exceptional professionals across every entertainment craft.
        </p>
      </header>

      <ExploreFilters
        key={filters.q ?? ""}
        departments={departmentOptions}
        filters={filters}
        totalCount={totalCount}
      >
        {professionals.length > 0 ? (
          <div className="space-y-4">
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
                  <Link href={pageHref(page - 1)}>← Previous</Link>
                </Button>
              ) : (
                <span />
              )}
              {page * 20 < totalCount && (
                <Button asChild variant="outline">
                  <Link href={pageHref(page + 1)}>Next →</Link>
                </Button>
              )}
            </nav>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-body text-muted">
              No one matches yet. Try widening your filters.
            </p>
            <Button asChild variant="ghost" size="sm">
              <Link href="/explore">Reset filters</Link>
            </Button>
          </div>
        )}
      </ExploreFilters>
    </main>
  );
}
