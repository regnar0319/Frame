import type { Metadata } from "next";
import { listDepartments, type Row } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import DepartmentCard from "@/components/features/DepartmentCard";

export const metadata: Metadata = { title: "Departments" };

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

export default async function DepartmentsPage() {
  const db = await createClient();
  const departments = await listDepartments(db);
  const displayedDepartments =
    departments.length > 0 ? departments : mockDepartments;

  return (
    <main className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-h1 font-semibold tracking-tight text-ink">
          Many crafts. One industry.
        </h1>
        <p className="text-body text-muted">
          Explore the departments that bring every production to life.
        </p>
      </header>

      <section className="space-y-2 rounded-card bg-ink p-5 text-card">
        <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
          NO SMALL ROLES. ONLY SHARED VISION.
        </p>
        <h2 className="text-title font-medium">
          From the first draft to the final mix, find your community.
        </h2>
      </section>

      <section
        aria-label="Departments"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {displayedDepartments.map((department) => (
          <DepartmentCard
            key={department.id}
            number={department.id}
            name={department.name}
            slug={department.slug}
            sampleRoles={department.sample_roles}
          />
        ))}
      </section>
    </main>
  );
}
