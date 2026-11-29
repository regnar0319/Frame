"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  onboardingSchema,
  type OnboardingInput,
} from "@/lib/validators/onboarding";
import type { Row } from "@/lib/queries";

type DepartmentOption = Pick<Row<"departments">, "id" | "name">;
type Intent = OnboardingInput["intents"][number];

const intentOptions: { value: Intent; label: string }[] = [
  { value: "showcase", label: "Showcase my work" },
  { value: "discover", label: "Discover collaborators" },
  { value: "hire", label: "Hire professionals" },
];

type OnboardingFormProps = {
  departments: DepartmentOption[];
};

export default function OnboardingForm({
  departments,
}: OnboardingFormProps) {
  const router = useRouter();
  const [selectedDepartmentIds, setSelectedDepartmentIds] = useState<number[]>(
    [],
  );
  const [selectedIntents, setSelectedIntents] = useState<Intent[]>([
    "showcase",
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function toggleDepartment(departmentId: number) {
    setSelectedDepartmentIds((current) =>
      current.includes(departmentId)
        ? current.filter((id) => id !== departmentId)
        : [...current, departmentId],
    );
    setErrorMessage(null);
  }

  function toggleIntent(intent: Intent) {
    setSelectedIntents((current) =>
      current.includes(intent)
        ? current.filter((value) => value !== intent)
        : [...current, intent],
    );
    setErrorMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = onboardingSchema.safeParse({
      departmentIds: selectedDepartmentIds,
      primaryDepartmentId: selectedDepartmentIds[0],
      intents: selectedIntents,
    });

    if (!validation.success) {
      setErrorMessage(
        validation.error.issues[0]?.message ?? "Please check your selections.",
      );
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/v1/me/onboarding", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const result: unknown = await response.json();

      if (
        response.ok &&
        typeof result === "object" &&
        result !== null &&
        "data" in result &&
        typeof result.data === "object" &&
        result.data !== null &&
        "ok" in result.data &&
        result.data.ok === true
      ) {
        router.push("/home");
        return;
      }

      const responseError =
        typeof result === "object" &&
        result !== null &&
        "error" in result &&
        typeof result.error === "string"
          ? result.error
          : "Something went wrong";
      setErrorMessage(responseError);
    } catch {
      setErrorMessage("Something went wrong");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="space-y-10" onSubmit={handleSubmit}>
      <section
        aria-label="Choose your departments"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {departments.map((department) => {
          const selected = selectedDepartmentIds.includes(department.id);

          return (
            <button
              key={department.id}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleDepartment(department.id)}
              className={`flex w-full items-center justify-between rounded-card border px-4 py-3 text-left text-body transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
                selected
                  ? "border-ink bg-ink text-card"
                  : "border-line bg-card text-ink hover:border-ink"
              }`}
            >
              <span>{department.name}</span>
              <span aria-hidden="true" className={selected ? "text-card" : "text-muted"}>
                {selected ? "✓" : "+"}
              </span>
            </button>
          );
        })}
      </section>

      <fieldset className="space-y-3">
        <legend className="text-meta text-ink">I&apos;m here to</legend>
        <div className="flex flex-wrap gap-3">
          {intentOptions.map((intent) => {
            const selected = selectedIntents.includes(intent.value);

            return (
              <button
                key={intent.value}
                type="button"
                aria-pressed={selected}
                onClick={() => toggleIntent(intent.value)}
                className={`inline-flex items-center gap-1.5 rounded-pill border px-3 py-1.5 text-meta transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
                  selected
                    ? "border-ink bg-pill text-ink"
                    : "border-line bg-pill text-ink"
                }`}
              >
                {selected && <span aria-hidden="true">✓</span>}
                {intent.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <footer className="flex items-center justify-between gap-4">
        <p className="text-meta text-muted">You can update this anytime.</p>
        <Button
          type="submit"
          disabled={selectedDepartmentIds.length === 0 || isSaving}
          className="min-w-32"
        >
          {isSaving ? "Saving…" : "Continue →"}
        </Button>
      </footer>

      {errorMessage && (
        <p role="alert" className="text-meta text-ink">
          {errorMessage}
        </p>
      )}
    </form>
  );
}
