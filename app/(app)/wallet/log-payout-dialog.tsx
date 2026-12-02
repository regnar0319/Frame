"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type ProjectOption = {
  id: string;
  title: string;
  role: "crew" | "payer";
  crew: { id: string; name: string }[];
};

type LogPayoutDialogProps = {
  mode: "daily_wage" | "post_project";
  projects: ProjectOption[];
  loadError: string | null;
};

type FieldName =
  | "projectId"
  | "crewMemberId"
  | "dayRate"
  | "workDates"
  | "milestoneTitle"
  | "amountInr";

type FieldErrors = Partial<Record<FieldName, string>>;

function getApiError(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    return value.error;
  }
  return "Something went wrong";
}

export default function LogPayoutDialog({
  mode,
  projects,
  loadError,
}: LogPayoutDialogProps) {
  const router = useRouter();
  const eligibleProjects = useMemo(
    () =>
      mode === "post_project"
        ? projects.filter((project) => project.role === "payer")
        : projects,
    [mode, projects],
  );
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [projectId, setProjectId] = useState(eligibleProjects[0]?.id ?? "");
  const [crewMemberId, setCrewMemberId] = useState("");
  const [dayRate, setDayRate] = useState("");
  const [workDates, setWorkDates] = useState([""]);
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [amountInr, setAmountInr] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [requestError, setRequestError] = useState<string | null>(null);

  const selectedProjectId = eligibleProjects.some(
    (project) => project.id === projectId,
  )
    ? projectId
    : (eligibleProjects[0]?.id ?? "");
  const selectedProject = eligibleProjects.find(
    (project) => project.id === selectedProjectId,
  );
  const today = new Date().toISOString().slice(0, 10);
  const numberFormatter = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  });
  const enteredDateCount = workDates.filter((date) => date.length > 0).length;
  const numericDayRate = Number(dayRate);
  const preview =
    mode === "daily_wage" &&
    Number.isFinite(numericDayRate) &&
    numericDayRate > 0 &&
    enteredDateCount > 0
      ? `₹${numberFormatter.format(numericDayRate)}/day × ${enteredDateCount} days = ₹${numberFormatter.format(numericDayRate * enteredDateCount)}`
      : null;

  function resetForm() {
    setProjectId(eligibleProjects[0]?.id ?? "");
    setCrewMemberId("");
    setDayRate("");
    setWorkDates([""]);
    setMilestoneTitle("");
    setAmountInr("");
    setFieldErrors({});
    setRequestError(null);
  }

  function clearFieldError(field: FieldName) {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setRequestError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors: FieldErrors = {};
    const project = eligibleProjects.find(
      (item) => item.id === selectedProjectId,
    );

    if (!project) {
      errors.projectId = "Choose a project.";
    }

    const numericRate = Number(dayRate);
    const numericAmount = Number(amountInr);

    if (mode === "daily_wage") {
      if (
        !dayRate ||
        !Number.isFinite(numericRate) ||
        !Number.isInteger(numericRate) ||
        numericRate < 1 ||
        numericRate > 1_000_000
      ) {
        errors.dayRate = "Enter a whole-number day rate from ₹1 to ₹1,000,000.";
      }

      if (
        workDates.length < 1 ||
        workDates.length > 31 ||
        workDates.some((date) => date.length === 0)
      ) {
        errors.workDates = "Add between 1 and 31 valid shoot dates.";
      } else {
        const uniqueDates = new Set(workDates);
        if (uniqueDates.size !== workDates.length) {
          errors.workDates = "Choose each shoot date only once.";
        } else if (
          workDates.some((date) => {
            const parsedDate = new Date(`${date}T00:00:00.000Z`);
            return (
              !Number.isFinite(parsedDate.getTime()) ||
              parsedDate.toISOString().slice(0, 10) !== date ||
              date > today
            );
          })
        ) {
          errors.workDates = "Use valid dates that are not in the future.";
        }
      }

      if (
        project?.role === "payer" &&
        !project.crew.some((member) => member.id === crewMemberId)
      ) {
        errors.crewMemberId = "Choose a confirmed crew member.";
      }
    } else {
      const trimmedTitle = milestoneTitle.trim();
      if (trimmedTitle.length < 2 || trimmedTitle.length > 120) {
        errors.milestoneTitle = "Enter a milestone title from 2 to 120 characters.";
      }
      if (
        !amountInr ||
        !Number.isFinite(numericAmount) ||
        numericAmount <= 0 ||
        numericAmount > 100_000_000
      ) {
        errors.amountInr = "Enter an amount greater than ₹0 and at most ₹100,000,000.";
      }
      if (
        !project?.crew.some((member) => member.id === crewMemberId)
      ) {
        errors.crewMemberId = "Choose a confirmed crew member.";
      }
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !project) {
      return;
    }

    const payload =
      mode === "daily_wage"
        ? {
            payoutType: "daily_wage",
            projectId: project.id,
            dayRate: numericRate,
            workDates,
            ...(project.role === "payer" ? { crewMemberId } : {}),
          }
        : {
            payoutType: "post_project",
            projectId: project.id,
            crewMemberId,
            milestoneTitle: milestoneTitle.trim(),
            amountInr: numericAmount,
          };

    setSaving(true);
    setRequestError(null);
    try {
      const response = await fetch("/api/v1/wallet/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        setRequestError(getApiError(result));
        return;
      }

      setOpen(false);
      resetForm();
      router.refresh();
    } catch {
      setRequestError("Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  const focusRing =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
  const selectClassName =
    "h-10 w-full rounded-control border border-line bg-card px-3 text-body text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

  return (
    <div className="flex flex-col items-start gap-1">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            className={`bg-accent text-accent-foreground ${focusRing}`}
            disabled={eligibleProjects.length === 0}
          >
            {mode === "daily_wage" ? "Log shoot day" : "Add milestone"}
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {mode === "daily_wage" ? "Log shoot day" : "Add milestone"}
            </DialogTitle>
            <DialogDescription>
              Crewline records this entry. Payment itself happens between you
              and your crew.
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" noValidate onSubmit={handleSubmit}>
            <div className="space-y-2">
              <label className="text-meta font-medium text-ink" htmlFor="projectId">
                Project
              </label>
              <select
                className={selectClassName}
                id="projectId"
                onChange={(event) => {
                  setProjectId(event.currentTarget.value);
                  setCrewMemberId("");
                  clearFieldError("projectId");
                  clearFieldError("crewMemberId");
                }}
                value={selectedProjectId}
              >
                <option value="">Choose a project</option>
                {eligibleProjects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {mode === "daily_wage"
                      ? `${project.title} ${
                          project.role === "crew"
                            ? "(your days)"
                            : "(pay a crew member)"
                        }`
                      : project.title}
                  </option>
                ))}
              </select>
              {fieldErrors.projectId && (
                <p className="text-meta text-muted" role="alert">
                  {fieldErrors.projectId}
                </p>
              )}
            </div>

            {selectedProject &&
              (mode === "post_project" || selectedProject.role === "payer") && (
                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="crewMemberId"
                  >
                    Crew member
                  </label>
                  <select
                    className={selectClassName}
                    id="crewMemberId"
                    onChange={(event) => {
                      setCrewMemberId(event.currentTarget.value);
                      clearFieldError("crewMemberId");
                    }}
                    value={crewMemberId}
                  >
                    <option value="">Choose a crew member</option>
                    {selectedProject.crew.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                  {selectedProject.crew.length === 0 && (
                    <p className="text-meta text-muted">
                      No confirmed crew members are available for this project.
                    </p>
                  )}
                  {fieldErrors.crewMemberId && (
                    <p className="text-meta text-muted" role="alert">
                      {fieldErrors.crewMemberId}
                    </p>
                  )}
                </div>
              )}

            {mode === "daily_wage" ? (
              <>
                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="dayRate"
                  >
                    Day rate (₹)
                  </label>
                  <Input
                    id="dayRate"
                    max={1_000_000}
                    min={1}
                    onChange={(event) => {
                      setDayRate(event.currentTarget.value);
                      clearFieldError("dayRate");
                    }}
                    step={1}
                    type="number"
                    value={dayRate}
                  />
                  {fieldErrors.dayRate && (
                    <p className="text-meta text-muted" role="alert">
                      {fieldErrors.dayRate}
                    </p>
                  )}
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-meta font-medium text-ink">
                    Shoot dates
                  </legend>
                  <div className="space-y-2">
                    {workDates.map((date, index) => (
                      <div
                        className="flex items-center gap-2"
                        key={`shoot-date-${index}`}
                      >
                        <Input
                          aria-label={`Shoot date ${index + 1}`}
                          className="focus-visible:ring-accent"
                          max={today}
                          onChange={(event) => {
                            setWorkDates((current) =>
                              current.map((item, itemIndex) =>
                                itemIndex === index
                                  ? event.currentTarget.value
                                  : item,
                              ),
                            );
                            clearFieldError("workDates");
                          }}
                          type="date"
                          value={date}
                        />
                        <Button
                          aria-label="Remove date"
                          className={`border border-line bg-card text-ink ${focusRing}`}
                          disabled={saving || workDates.length === 1}
                          onClick={() => {
                            setWorkDates((current) =>
                              current.filter((_, itemIndex) => itemIndex !== index),
                            );
                            clearFieldError("workDates");
                          }}
                          type="button"
                          variant="secondary"
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button
                    className={`border border-line bg-card text-ink ${focusRing}`}
                    disabled={saving || workDates.length >= 31}
                    onClick={() => {
                      setWorkDates((current) => [...current, ""]);
                      clearFieldError("workDates");
                    }}
                    type="button"
                    variant="secondary"
                  >
                    Add date
                  </Button>
                  {fieldErrors.workDates && (
                    <p className="text-meta text-muted" role="alert">
                      {fieldErrors.workDates}
                    </p>
                  )}
                </fieldset>

                {preview && <p className="text-meta text-muted">{preview}</p>}
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="milestoneTitle"
                  >
                    Milestone title
                  </label>
                  <Input
                    id="milestoneTitle"
                    maxLength={120}
                    minLength={2}
                    onChange={(event) => {
                      setMilestoneTitle(event.currentTarget.value);
                      clearFieldError("milestoneTitle");
                    }}
                    placeholder="Rough cut delivery"
                    value={milestoneTitle}
                  />
                  {fieldErrors.milestoneTitle && (
                    <p className="text-meta text-muted" role="alert">
                      {fieldErrors.milestoneTitle}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="amountInr"
                  >
                    Amount (₹)
                  </label>
                  <Input
                    id="amountInr"
                    max={100_000_000}
                    min={1}
                    onChange={(event) => {
                      setAmountInr(event.currentTarget.value);
                      clearFieldError("amountInr");
                    }}
                    step="0.01"
                    type="number"
                    value={amountInr}
                  />
                  {fieldErrors.amountInr && (
                    <p className="text-meta text-muted" role="alert">
                      {fieldErrors.amountInr}
                    </p>
                  )}
                </div>
              </>
            )}

            {requestError && (
              <p className="text-meta text-muted" role="alert">
                {requestError}
              </p>
            )}

            <DialogFooter>
              <Button
                className={`border border-line bg-card text-ink ${focusRing}`}
                disabled={saving}
                onClick={() => setOpen(false)}
                type="button"
                variant="secondary"
              >
                Cancel
              </Button>
              <Button
                className={`bg-accent text-accent-foreground ${focusRing}`}
                disabled={
                  saving ||
                  !selectedProject ||
                  ((mode === "post_project" ||
                    selectedProject.role === "payer") &&
                    selectedProject.crew.length === 0)
                }
                type="submit"
              >
                {saving
                  ? "Saving…"
                  : mode === "daily_wage"
                    ? "Log shoot days"
                    : "Add milestone"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {loadError ? (
        <p className="text-meta text-muted" role="alert">
          {loadError}
        </p>
      ) : eligibleProjects.length === 0 ? (
        <p className="text-meta text-muted">
          No projects yet. You need to be confirmed crew or a project owner.
        </p>
      ) : null}
    </div>
  );
}
