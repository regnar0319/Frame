"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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

type Department = Pick<Row<"departments">, "id" | "name">;
type WorkMode = Database["public"]["Enums"]["work_mode"];
type Compensation = Database["public"]["Enums"]["comp_type"];
type PayUnit = Database["public"]["Enums"]["pay_unit"];

export type OpportunityFilters = {
  q?: string;
  department?: number;
  city?: (typeof cities)[number];
  workMode?: WorkMode;
  compensation?: Compensation;
  minPay?: number;
  payUnit?: PayUnit;
  sort: "recent" | "pay";
  page: number;
  job?: string;
};

type OpportunitiesFiltersProps = {
  departments: Department[];
  filters: OpportunityFilters;
};

export default function OpportunitiesFilters({
  departments,
  filters,
}: OpportunitiesFiltersProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const currentQuery = searchParams.get("q") ?? "";
  const [query, setQuery] = useState(filters.q ?? "");

  const updateParameter = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      params.delete("page");
      params.delete("job");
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

  return (
    <Card className="flex-row flex-wrap items-center gap-2 p-2">
      <Input
        aria-label="Role or skill"
        placeholder="Role or skill"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        className="w-full min-w-0 sm:w-auto sm:flex-1"
      />
      <label className="sr-only" htmlFor="department-filter">
        Department
      </label>
      <select
        id="department-filter"
        aria-label="Department"
        value={filters.department?.toString() ?? ""}
        onChange={(event) =>
          updateParameter("department", event.currentTarget.value || null)
        }
        className="h-10 w-full min-w-0 rounded-control border border-line bg-card px-3 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:w-auto sm:min-w-36 sm:flex-1"
      >
        <option value="">All departments</option>
        {departments.map((department) => (
          <option key={department.id} value={department.id}>
            {department.name}
          </option>
        ))}
      </select>

      <label className="sr-only" htmlFor="city-filter">
        Location
      </label>
      <select
        id="city-filter"
        aria-label="Location"
        value={filters.city ?? ""}
        onChange={(event) =>
          updateParameter("city", event.currentTarget.value || null)
        }
        className="h-10 w-full min-w-0 rounded-control border border-line bg-card px-3 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:w-auto sm:min-w-36 sm:flex-1"
      >
        <option value="">Anywhere in India</option>
        {cities.map((city) => (
          <option key={city} value={city}>
            {city}
          </option>
        ))}
      </select>

      <Button
        type="button"
        variant="ghost"
        aria-label="More filters"
        disabled
        aria-disabled="true"
        title="Coming soon"
      >
        Filters <span aria-hidden="true">▦</span>
        <span className="text-meta text-muted">Soon</span>
      </Button>
    </Card>
  );
}
