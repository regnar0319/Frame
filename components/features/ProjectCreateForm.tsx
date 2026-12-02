"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, AlertCircle, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COMMITMENT_LABELS, PROJECT_TYPE_LABELS, COMPENSATION_LABELS } from "@/components/features/ProjectCard";
import type { Database } from "@/types/database";

export interface DepartmentOption {
  id: number;
  name: string;
  slug: string;
}

export interface PositionEntry {
  id: string;
  departmentId: number;
  roleTitle: string;
  slots: number;
}

export interface ProjectCreateFormProps {
  departments: DepartmentOption[];
}

export function ProjectCreateForm({ departments }: ProjectCreateFormProps) {
  const router = useRouter();

  // Basic Details
  const [title, setTitle] = React.useState("");
  const [type, setType] = React.useState<Database["public"]["Enums"]["project_type"]>("short");
  const [summary, setSummary] = React.useState("");
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("");
  const [compensation, setCompensation] = React.useState<Database["public"]["Enums"]["comp_type"]>("paid");

  // Default start month: next month in YYYY-MM format
  const nextMonthDefault = React.useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
  }, []);

  const [startMonth, setStartMonth] = React.useState(nextMonthDefault);

  // Commitments selection
  const [commitments, setCommitments] = React.useState<string[]>([
    "fair_pay",
    "safe_sets",
    "inclusive_crews",
    "credit_for_all",
  ]);

  // Positions builder
  const [positions, setPositions] = React.useState<PositionEntry[]>([
    {
      id: "pos-1",
      departmentId: departments[0]?.id ?? 2,
      roleTitle: "Director",
      slots: 1,
    },
    {
      id: "pos-2",
      departmentId: departments[1]?.id ?? 3,
      roleTitle: "Cinematographer",
      slots: 1,
    },
  ]);

  // Submission & validation state
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [authError, setAuthError] = React.useState(false);

  function toggleCommitment(key: string) {
    setCommitments((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  function addPositionEntry() {
    setPositions((prev) => [
      ...prev,
      {
        id: `pos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        departmentId: departments[0]?.id ?? 1,
        roleTitle: "",
        slots: 1,
      },
    ]);
  }

  function updatePosition(id: string, updates: Partial<PositionEntry>) {
    setPositions((prev) =>
      prev.map((pos) => (pos.id === id ? { ...pos, ...updates } : pos)),
    );
  }

  function removePosition(id: string) {
    if (positions.length <= 1) {
      setFormError("At least one initial crew position is required.");
      return;
    }
    setFormError(null);
    setPositions((prev) => prev.filter((pos) => pos.id !== id));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setAuthError(false);

    // Client-side validations
    if (!title.trim()) {
      setFormError("Please enter a project title.");
      return;
    }

    if (!city.trim()) {
      setFormError("Please enter the primary shooting city or location.");
      return;
    }

    if (!startMonth || !/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth)) {
      setFormError("Please select a valid estimated start month (YYYY-MM).");
      return;
    }

    if (positions.length === 0) {
      setFormError("Please add at least one initial position.");
      return;
    }

    for (const pos of positions) {
      if (!pos.roleTitle.trim()) {
        setFormError("All position entries must have a role title.");
        return;
      }
      if (!pos.slots || pos.slots < 1 || pos.slots > 10) {
        setFormError("Position slots must be between 1 and 10.");
        return;
      }
    }

    setSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        type,
        summary: summary.trim() || undefined,
        city: city.trim(),
        state: state.trim() || undefined,
        compensation,
        startMonth,
        commitments,
        positions: positions.map((p) => ({
          departmentId: Number(p.departmentId),
          roleTitle: p.roleTitle.trim(),
          slots: Number(p.slots),
        })),
      };

      const res = await fetch("/api/v1/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json().catch(() => null)) as {
        data: { id: string } | null;
        error: string | null;
      } | null;

      if (res.status === 401) {
        setAuthError(true);
        setFormError("You must be signed in to create a project.");
        return;
      }

      if (!res.ok || !json?.data?.id) {
        setFormError(json?.error || "Could not create project. Please verify your inputs.");
        return;
      }

      // Successful creation: navigate to project detail page
      router.push(`/projects/${json.data.id}`);
    } catch {
      setFormError("A network error occurred while submitting. Your entered data is preserved.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-8 max-w-3xl mx-auto">
      {/* Back Link */}
      <div>
        <Link
          href="/projects"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink transition-colors outline-none focus-visible:ring-1 focus-visible:ring-ink rounded-control"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to projects
        </Link>
      </div>

      {/* Page Title */}
      <div className="flex flex-col gap-1">
        <h1 className="text-[28px] sm:text-[32px] font-semibold tracking-tight text-ink">
          Create a project
        </h1>
        <p className="text-[13px] sm:text-[14px] text-muted">
          Assemble your creative crew, define production commitments, and find verified craftspeople.
        </p>
      </div>

      {/* Global Error Banner */}
      {formError && (
        <div className="flex items-start gap-3 rounded-card border border-line bg-card p-4 text-[13px] text-ink">
          <AlertCircle className="size-4 shrink-0 text-ink mt-0.5" aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <span>{formError}</span>
            {authError && (
              <Link href="/login" className="font-semibold underline underline-offset-4">
                Click here to sign in →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Section 1: Project Details */}
      <section className="flex flex-col gap-5 rounded-card border border-line bg-card p-5 sm:p-6 text-ink">
        <div className="flex flex-col gap-0.5 border-b border-line pb-3">
          <h2 className="text-[16px] font-semibold tracking-tight text-ink">
            Project details
          </h2>
          <p className="text-[12px] text-muted">
            The core identity, format, and overview of your production.
          </p>
        </div>

        {/* Title */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-title" className="text-[12px] font-medium text-ink">
            Project title <span className="text-muted">*</span>
          </label>
          <input
            id="project-title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Stories from the coast"
            maxLength={200}
            className="h-9 w-full rounded-control border border-line bg-canvas px-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink"
          />
        </div>

        {/* Type & Compensation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="project-type" className="text-[12px] font-medium text-ink">
              Project type <span className="text-muted">*</span>
            </label>
            <select
              id="project-type"
              value={type}
              onChange={(e) => setType(e.target.value as Database["public"]["Enums"]["project_type"])}
              className="h-9 w-full rounded-control border border-line bg-canvas px-3 text-[13px] text-ink outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink"
            >
              {Object.entries(PROJECT_TYPE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="project-comp" className="text-[12px] font-medium text-ink">
              Compensation <span className="text-muted">*</span>
            </label>
            <select
              id="project-comp"
              value={compensation}
              onChange={(e) => setCompensation(e.target.value as Database["public"]["Enums"]["comp_type"])}
              className="h-9 w-full rounded-control border border-line bg-canvas px-3 text-[13px] text-ink outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink"
            >
              {Object.entries(COMPENSATION_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="project-summary" className="text-[12px] font-medium text-ink">
            Project summary
          </label>
          <textarea
            id="project-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="A brief description of the story, logline, production vision, or who you're looking to meet..."
            maxLength={2000}
            className="w-full resize-none rounded-control border border-line bg-canvas p-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink"
          />
          <span className="text-right text-[10.5px] text-muted">
            {summary.length}/2000
          </span>
        </div>

        {/* Location (City & State separately) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="project-city" className="text-[12px] font-medium text-ink">
              City / Base location <span className="text-muted">*</span>
            </label>
            <input
              id="project-city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Kochi"
              className="h-9 w-full rounded-control border border-line bg-canvas px-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="project-state" className="text-[12px] font-medium text-ink">
              State (optional)
            </label>
            <input
              id="project-state"
              type="text"
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="e.g. Kerala"
              className="h-9 w-full rounded-control border border-line bg-canvas px-3 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus-visible:ring-2 focus-visible:ring-ink"
            />
          </div>
        </div>

        {/* Estimated Start Month */}
        <div className="flex flex-col gap-1.5 max-w-xs">
          <label htmlFor="project-start-month" className="text-[12px] font-medium text-ink">
            Estimated start month <span className="text-muted">*</span>
          </label>
          <input
            id="project-start-month"
            type="month"
            required
            value={startMonth}
            onChange={(e) => setStartMonth(e.target.value)}
            className="h-9 w-full rounded-control border border-line bg-canvas px-3 text-[13px] text-ink outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ink"
          />
          <span className="text-[11px] text-muted">
            Format: YYYY-MM (e.g. 2027-01)
          </span>
        </div>
      </section>

      {/* Section 2: Values & Commitments */}
      <section className="flex flex-col gap-4 rounded-card border border-line bg-card p-5 sm:p-6 text-ink">
        <div className="flex flex-col gap-0.5 border-b border-line pb-3">
          <h2 className="text-[16px] font-semibold tracking-tight text-ink">
            Production commitments
          </h2>
          <p className="text-[12px] text-muted">
            CINEFILE projects pledge to transparent standards. Select the commitments for this set.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          {Object.entries(COMMITMENT_LABELS).map(([key, label]) => {
            const isChecked = commitments.includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleCommitment(key)}
                className={`flex items-center justify-between rounded-control p-3.5 border transition-all text-left outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  isChecked
                    ? "border-ink bg-canvas font-medium text-ink"
                    : "border-line bg-card text-muted hover:border-muted/50"
                }`}
              >
                <span className="text-[13px]">{label}</span>
                <span
                  className={`flex size-5 items-center justify-center rounded-control border ${
                    isChecked ? "border-ink bg-ink text-card" : "border-line bg-card"
                  }`}
                >
                  {isChecked && <Check className="size-3 text-card" aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 3: Initial Positions Builder */}
      <section className="flex flex-col gap-5 rounded-card border border-line bg-card p-5 sm:p-6 text-ink">
        <div className="flex flex-col gap-0.5 border-b border-line pb-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold tracking-tight text-ink">
              Open crew positions
            </h2>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={addPositionEntry}
              className="h-8 gap-1 px-3 text-[11px]"
            >
              <Plus className="size-3" aria-hidden="true" />
              Add position
            </Button>
          </div>
          <p className="text-[12px] text-muted">
            Define the key roles you are seeking. Each slot will expand into a verified crew opening.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          {positions.map((pos, index) => (
            <div
              key={pos.id}
              className="flex flex-col sm:flex-row items-start sm:items-center gap-3 rounded-control border border-line bg-canvas p-3"
            >
              {/* Department */}
              <div className="flex-1 w-full sm:w-auto">
                <label
                  htmlFor={`pos-dept-${pos.id}`}
                  className="block sm:hidden text-[11px] text-muted mb-1"
                >
                  Department
                </label>
                <select
                  id={`pos-dept-${pos.id}`}
                  value={pos.departmentId}
                  onChange={(e) =>
                    updatePosition(pos.id, { departmentId: Number(e.target.value) })
                  }
                  className="h-9 w-full rounded-control border border-line bg-card px-2.5 text-[12.5px] text-ink outline-none focus-visible:ring-1 focus-visible:ring-ink"
                >
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Role Title */}
              <div className="flex-[1.5] w-full sm:w-auto">
                <label
                  htmlFor={`pos-title-${pos.id}`}
                  className="block sm:hidden text-[11px] text-muted mb-1"
                >
                  Role title
                </label>
                <input
                  id={`pos-title-${pos.id}`}
                  type="text"
                  required
                  value={pos.roleTitle}
                  onChange={(e) => updatePosition(pos.id, { roleTitle: e.target.value })}
                  placeholder="e.g. Lead Editor, 1st AC"
                  maxLength={100}
                  className="h-9 w-full rounded-control border border-line bg-card px-3 text-[12.5px] text-ink outline-none placeholder:text-muted focus-visible:ring-1 focus-visible:ring-ink"
                />
              </div>

              {/* Slots Count */}
              <div className="w-24 shrink-0">
                <label
                  htmlFor={`pos-slots-${pos.id}`}
                  className="block sm:hidden text-[11px] text-muted mb-1"
                >
                  Slots (1–10)
                </label>
                <input
                  id={`pos-slots-${pos.id}`}
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={pos.slots}
                  onChange={(e) =>
                    updatePosition(pos.id, { slots: Math.max(1, Math.min(10, Number(e.target.value))) })
                  }
                  className="h-9 w-full rounded-control border border-line bg-card px-2.5 text-[12.5px] text-center text-ink outline-none focus-visible:ring-1 focus-visible:ring-ink"
                />
              </div>

              {/* Delete Entry */}
              <button
                type="button"
                onClick={() => removePosition(pos.id)}
                disabled={positions.length <= 1}
                aria-label={`Remove position ${index + 1}`}
                className="flex size-9 shrink-0 items-center justify-center rounded-control text-muted hover:text-ink hover:bg-pill transition-colors disabled:opacity-30 disabled:pointer-events-none self-end sm:self-auto"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Form Submission */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 pb-12">
        <span className="text-[12px] text-muted order-2 sm:order-1">
          Projects are published immediately and open for crew applications.
        </span>

        <Button
          type="submit"
          variant="default"
          disabled={submitting}
          className="h-10 px-6 text-[13px] font-medium w-full sm:w-auto order-1 sm:order-2"
        >
          {submitting ? (
            "Creating project..."
          ) : (
            <>
              <Sparkles className="size-4 mr-1.5" aria-hidden="true" />
              Create project
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
