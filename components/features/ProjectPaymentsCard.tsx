import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";

type ProjectPaymentsCardProps = {
  projectId: string;
};

export default async function ProjectPaymentsCard({
  projectId,
}: ProjectPaymentsCardProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const [summaryResult, entriesResult] = await Promise.all([
    supabase.rpc("payout_summary", { p_project: projectId }),
    supabase
      .from("project_payouts")
      .select(
        "id,payout_type,status,day_rate,days_worked,milestone_title,total_inr,crew_member:profiles!project_payouts_crew_member_id_fkey(full_name),recruiter:profiles!project_payouts_recruiter_id_fkey(full_name)",
        { count: "exact" },
      )
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(4),
  ]);

  if (summaryResult.error || entriesResult.error) {
    return (
      <section
        aria-labelledby="project-payments-heading"
        className="space-y-4 rounded-card border border-line bg-card p-4"
      >
        <div>
          <h2
            className="text-title font-semibold text-ink"
            id="project-payments-heading"
          >
            Payments &amp; wages
          </h2>
          <p className="text-meta text-muted">
            We couldn&apos;t load payments right now.
          </p>
        </div>
      </section>
    );
  }

  const entries = entriesResult.data ?? [];
  if (entries.length === 0) {
    return null;
  }

  const summary = summaryResult.data?.[0];
  const currencyFormatter = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
  const stats = [
    {
      label: "Settled",
      value: currencyFormatter.format(Number(summary?.total_paid ?? 0)),
    },
    {
      label: "Pending",
      value: currencyFormatter.format(Number(summary?.pending_release ?? 0)),
    },
    {
      label: "Unpaid wages",
      value: currencyFormatter.format(
        Number(summary?.unpaid_daily_wages ?? 0),
      ),
    },
  ];
  const statusLabels = {
    logged: "Logged",
    approved: "Approved",
    paid: "Paid",
    pending: "Pending",
    released: "Released",
  };
  const totalCount = entriesResult.count ?? 0;

  return (
    <section
      aria-labelledby="project-payments-heading"
      className="space-y-4 rounded-card border border-line bg-card p-4"
    >
      <div>
        <h2
          className="text-title font-semibold text-ink"
          id="project-payments-heading"
        >
          Payments &amp; wages
        </h2>
        <p className="text-meta text-muted">
          Tracked in Crewline. Payments are made between you and your crew.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div className="min-w-0 space-y-1" key={stat.label}>
            <p className="text-meta text-muted">{stat.label}</p>
            <p className="truncate text-body font-semibold tabular-nums text-ink">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        {entries.slice(0, 3).map((entry) => {
          const description =
            entry.payout_type === "daily_wage"
              ? `${entry.crew_member?.full_name ?? "Crew member"} · ${currencyFormatter.format(Number(entry.day_rate ?? 0))}/day × ${entry.days_worked ?? 0} days = ${currencyFormatter.format(Number(entry.total_inr ?? 0))}`
              : `${entry.milestone_title ?? "Project milestone"} · ${currencyFormatter.format(Number(entry.total_inr ?? 0))}`;

          return (
            <div
              className="flex min-w-0 items-center justify-between gap-3 border-t border-line pt-3"
              key={entry.id}
            >
              <p className="min-w-0 truncate text-meta text-ink">
                {description}
              </p>
              <Badge className="shrink-0 rounded-pill bg-pill text-meta text-ink">
                {statusLabels[entry.status]}
              </Badge>
            </div>
          );
        })}
      </div>

      {totalCount > 3 && (
        <p className="text-meta text-muted">+{totalCount - 3} more</p>
      )}

      <Button
        asChild
        className="focus-visible:ring-accent"
        variant="secondary"
      >
        <Link href="/wallet">Open payments hub →</Link>
      </Button>
    </section>
  );
}
