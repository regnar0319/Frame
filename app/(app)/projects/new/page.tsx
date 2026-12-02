import { createClient } from "@/lib/supabase/server";
import { ProjectCreateForm, type DepartmentOption } from "@/components/features/ProjectCreateForm";

const FALLBACK_DEPARTMENTS: DepartmentOption[] = [
  { id: 1, name: "Acting & performance", slug: "acting" },
  { id: 2, name: "Direction", slug: "direction" },
  { id: 3, name: "Cinematography", slug: "cinematography" },
  { id: 4, name: "Writing", slug: "writing" },
  { id: 5, name: "Editing", slug: "editing" },
  { id: 6, name: "Lighting & grip", slug: "lighting-grip" },
  { id: 7, name: "Choreography", slug: "choreography" },
  { id: 8, name: "Sound & music", slug: "sound-music" },
  { id: 9, name: "VFX & animation", slug: "vfx-animation" },
  { id: 10, name: "Production", slug: "production" },
  { id: 11, name: "Makeup & hair", slug: "makeup-hair" },
  { id: 12, name: "Costume & styling", slug: "costume-styling" },
  { id: 13, name: "Art & set design", slug: "art-set-design" },
  { id: 14, name: "Production crew", slug: "production-crew" },
  { id: 15, name: "Stunts & action", slug: "stunts-action" },
];

export default async function NewProjectPage() {
  const supabase = await createClient();
  const { data: rawDepartments } = await supabase
    .from("departments")
    .select("id, name, slug")
    .order("id", { ascending: true });

  const departments: DepartmentOption[] =
    rawDepartments && rawDepartments.length > 0
      ? rawDepartments
      : FALLBACK_DEPARTMENTS;

  return (
    <div className="px-4 py-8 md:px-8">
      <ProjectCreateForm departments={departments} />
    </div>
  );
}
