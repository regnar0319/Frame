import Link from "next/link";

type DepartmentCardProps = {
  number: number;
  name: string;
  slug: string;
  sampleRoles: string[];
};

export default function DepartmentCard({
  number,
  name,
  slug,
  sampleRoles,
}: DepartmentCardProps) {
  return (
    <Link
      href={`/departments/${slug}`}
      className="group rounded-card border border-line bg-card p-4 transition-colors duration-200 hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <div className="flex items-center gap-3">
        <span className="text-meta text-muted">
          {String(number).padStart(2, "0")}
        </span>
        <h2 className="text-title font-semibold text-ink">{name}</h2>
        <span
          aria-hidden="true"
          className="ml-auto transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
        >
          ↗
        </span>
      </div>
      <p className="mt-4 text-meta text-muted">
        {sampleRoles.slice(0, 3).join(" · ")}
      </p>
    </Link>
  );
}
