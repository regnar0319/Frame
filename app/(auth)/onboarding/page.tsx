import type { Metadata } from "next";
import OnboardingForm from "./onboarding-form";
import { listDepartments, type Row } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Welcome" };

// TODO: remove mock once departments are seeded
const mockDepartments: Pick<Row<"departments">, "id" | "name">[] = [
  { id: 1, name: "Acting & performance" },
  { id: 2, name: "Direction" },
  { id: 3, name: "Cinematography" },
  { id: 4, name: "Writing" },
  { id: 5, name: "Editing" },
  { id: 6, name: "Lighting & grip" },
  { id: 7, name: "Choreography" },
  { id: 8, name: "Sound & music" },
  { id: 9, name: "VFX & animation" },
  { id: 10, name: "Production" },
  { id: 11, name: "Makeup & hair" },
  { id: 12, name: "Costume & styling" },
  { id: 13, name: "Art & set design" },
  { id: 14, name: "Production crew" },
  { id: 15, name: "Stunts & action" },
];

export default async function OnboardingPage() {
  const db = await createClient();
  const departments = await listDepartments(db);
  const displayedDepartments =
    departments.length > 0 ? departments : mockDepartments;

  return (
    <main className="min-h-screen bg-card text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6">
          <p className="text-title font-extrabold uppercase tracking-tight">
            CINEFILE
          </p>
          <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
            YOUR PROFILE&nbsp; / &nbsp;QUICK SETUP
          </p>
        </div>
        <div className="h-0.5 w-1/3 bg-ink" />
      </header>

      <div className="mx-auto max-w-5xl space-y-8 px-6 py-12">
        <header className="space-y-2">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            A place for your craft.
          </h1>
          <p className="text-body text-muted">
            Choose your departments. Your work can belong to more than one.
          </p>
        </header>

        <nav aria-label="Onboarding steps" className="flex items-center gap-8">
          <span className="rounded-pill bg-pill px-3 py-1.5 text-meta text-ink">
            Your departments
          </span>
          <span className="text-meta text-muted">Experience · Add later</span>
          <span className="text-meta text-muted">Portfolio · Add later</span>
        </nav>

        <OnboardingForm departments={displayedDepartments} />
      </div>
    </main>
  );
}
