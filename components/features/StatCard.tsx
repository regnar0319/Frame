type StatCardProps = {
  label: string;
  value: number | string;
  hint?: string;
};

export default function StatCard({ label, value, hint }: StatCardProps) {
  return (
    <article className="rounded-card border border-line bg-card p-4">
      <p className="text-meta text-muted">{label}</p>
      <p className="text-h1 font-semibold tabular-nums text-ink">{value}</p>
      {hint && <p className="text-meta text-muted">{hint}</p>}
    </article>
  );
}
