"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Row } from "@/lib/queries";
import type { Database } from "@/types/database";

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

type Availability = Database["public"]["Enums"]["availability_status"];
type SortOption = "recommended" | "experience" | "recent";
type DepartmentOption = Pick<Row<"departments">, "id" | "name">;

export type ExploreFilterValues = {
  q?: string;
  department?: number;
  city?: (typeof cities)[number];
  minExperience?: number;
  languages?: string[];
  availability?: Availability;
  verifiedOnly: boolean;
  sort: SortOption;
  page: number;
};

type ExploreFiltersProps = {
  departments: DepartmentOption[];
  filters: ExploreFilterValues;
  totalCount: number;
  children: ReactNode;
};

export default function ExploreFilters({
  departments,
  filters,
  totalCount,
  children,
}: ExploreFiltersProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(filters.q ?? "");

  const updateParameter = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page");
      const queryString = params.toString();
      router.replace(queryString ? `${pathname}?${queryString}` : pathname, {
        scroll: false,
      });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const normalizedQuery = query.trim();
      if (normalizedQuery !== currentQuery) {
        updateParameter("q", normalizedQuery || null);
      }
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [currentQuery, query, updateParameter]);

  function resetFilters() {
    setQuery("");
    router.replace(pathname, { scroll: false });
  }

  return (
    <div className="space-y-4">
      <section className="flex items-center gap-3 rounded-card border border-line bg-card px-4 py-2">
        <Search aria-hidden="true" className="size-4 shrink-0 text-muted" />
        <Input
          aria-label="Search by name, skill or project credit"
          placeholder="Search by name, skill or project credit"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          className="border-0 px-0"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled
          aria-disabled="true"
          title="Coming soon"
          className="shrink-0"
        >
          Save search ♡
          <span className="text-meta text-muted">Coming soon</span>
        </Button>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside className="h-fit space-y-5 rounded-card border border-line bg-card p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-title font-semibold text-ink">
              Refine your search
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
            >
              Reset
            </Button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="department" className="text-meta text-ink">
                Department
              </label>
              <select
                id="department"
                value={filters.department?.toString() ?? ""}
                onChange={(event) =>
                  updateParameter("department", event.currentTarget.value || null)
                }
                className="h-10 w-full rounded-control border border-line bg-card px-3 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <option value="">All departments</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="city" className="text-meta text-ink">
                Location
              </label>
              <select
                id="city"
                value={filters.city ?? ""}
                onChange={(event) =>
                  updateParameter("city", event.currentTarget.value || null)
                }
                className="h-10 w-full rounded-control border border-line bg-card px-3 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <option value="">Anywhere in India</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="experience" className="text-meta text-ink">
                Experience
              </label>
              <select
                id="experience"
                value={filters.minExperience?.toString() ?? ""}
                onChange={(event) =>
                  updateParameter(
                    "minExperience",
                    event.currentTarget.value || null,
                  )
                }
                className="h-10 w-full rounded-control border border-line bg-card px-3 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <option value="">Any experience</option>
                <option value="1">1+ years</option>
                <option value="3">3+ years</option>
                <option value="5">5+ years</option>
                <option value="10">10+ years</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="language" className="text-meta text-ink">
                Languages
              </label>
              <select
                id="language"
                value={filters.languages?.[0] ?? ""}
                onChange={(event) =>
                  updateParameter("languages", event.currentTarget.value || null)
                }
                className="h-10 w-full rounded-control border border-line bg-card px-3 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <option value="">Any language</option>
                <option value="hi">Hindi</option>
                <option value="en">English</option>
                <option value="mr">Marathi</option>
                <option value="ta">Tamil</option>
                <option value="te">Telugu</option>
                <option value="ml">Malayalam</option>
                <option value="kn">Kannada</option>
                <option value="bn">Bengali</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="availability" className="text-meta text-ink">
                Availability
              </label>
              <select
                id="availability"
                value={filters.availability ?? ""}
                onChange={(event) =>
                  updateParameter(
                    "availability",
                    event.currentTarget.value || null,
                  )
                }
                className="h-10 w-full rounded-control border border-line bg-card px-3 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <option value="">Any availability</option>
                <option value="available">Available</option>
                <option value="available_from">Available from</option>
                <option value="busy">Busy</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-meta text-ink">
            <input
              type="checkbox"
              checked={filters.verifiedOnly}
              onChange={(event) =>
                updateParameter(
                  "verifiedOnly",
                  event.currentTarget.checked ? "true" : null,
                )
              }
              className="size-4 accent-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            />
            Verified credits only
          </label>
        </aside>

        <section className="min-w-0 space-y-4" aria-label="Professionals">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-meta text-ink">
              {totalCount} {totalCount === 1 ? "professional" : "professionals"}
            </p>
            <label className="flex items-center gap-1.5 text-meta text-muted">
              <span>Sort by:</span>
              <select
                aria-label="Sort professionals"
                value={filters.sort}
                onChange={(event) =>
                  updateParameter("sort", event.currentTarget.value)
                }
                className="rounded-control border border-line bg-card px-2 py-1 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
              >
                <option value="recommended">Recommended</option>
                <option value="experience">Most experienced</option>
                <option value="recent">Newest</option>
              </select>
            </label>
          </div>
          {children}
        </section>
      </div>
    </div>
  );
}
