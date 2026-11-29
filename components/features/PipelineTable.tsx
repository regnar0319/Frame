import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Database } from "@/types/database";

type PipelineRow =
  Database["public"]["Functions"]["hiring_pipeline"]["Returns"][number];

type PipelineTableProps = {
  rows: PipelineRow[];
};

function statusLabel(status: string) {
  return status
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export default function PipelineTable({ rows }: PipelineTableProps) {
  return (
    <Card className="gap-0 p-0">
      <div className="flex items-center justify-between gap-4 px-4 pt-4">
        <h2 className="text-title font-semibold text-ink">
          Your hiring pipeline
        </h2>
        <Link
          href="/opportunities"
          className="shrink-0 text-meta text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
        >
          View all opportunities →
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-3 p-4">
          <p className="text-body text-muted">
            No opportunities yet. Post your first one.
          </p>
          <Button asChild>
            <Link href="/opportunities/new">+ Post an opportunity</Link>
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto p-4">
          <table className="w-full text-left">
            <thead>
              <tr className="text-eyebrow uppercase text-muted">
                <th scope="col" className="pb-3 pr-4 font-medium">
                  Role / project
                </th>
                <th scope="col" className="pb-3 px-4 text-right font-medium">
                  Applicants
                </th>
                <th scope="col" className="pb-3 px-4 text-right font-medium">
                  Shortlisted
                </th>
                <th scope="col" className="pb-3 pl-4 text-right font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.job_id} className="border-t border-line">
                  <td className="py-3 pr-4">
                    <Link
                      href={`/recruiter/jobs/${row.job_id}`}
                      className="rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    >
                      <span className="text-body font-semibold text-ink">
                        {row.job_title}
                      </span>
                    </Link>
                    {row.project_title && (
                      <span className="ml-2 text-meta text-muted">
                        {row.project_title}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right text-body text-ink">
                    {row.applicants}
                  </td>
                  <td className="px-4 py-3 text-right text-body text-ink">
                    {row.shortlisted}
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <Badge>{statusLabel(row.status)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
