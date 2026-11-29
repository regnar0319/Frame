"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Row } from "@/lib/queries";

const workModes = ["on_set", "hybrid", "remote"] as const;
const engagementTypes = [
  "contract",
  "full_time",
  "freelance",
  "internship",
] as const;
const compensations = ["paid", "stipend", "deferred", "unpaid"] as const;
const payUnits = ["project", "day", "month", "hour"] as const;
const languageCodes = ["hi", "en", "mr", "ta", "te", "ml", "kn", "bn"] as const;
const languageOptions: {
  value: (typeof languageCodes)[number];
  label: string;
}[] = [
  { value: "hi", label: "Hindi" },
  { value: "en", label: "English" },
  { value: "mr", label: "Marathi" },
  { value: "ta", label: "Tamil" },
  { value: "te", label: "Telugu" },
  { value: "ml", label: "Malayalam" },
  { value: "kn", label: "Kannada" },
  { value: "bn", label: "Bengali" },
];

const fieldClassName =
  "w-full rounded-control border border-line bg-card px-3 py-2 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card aria-invalid:border-ink";
const labelClassName = "text-meta font-medium text-ink";

function todayInKolkata() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
    year: "numeric",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

const formSchema = z
  .object({
    title: z.string().trim().min(3, "Enter at least 3 characters.").max(120),
    tagline: z.string().trim().max(140, "Use 140 characters or fewer."),
    departmentId: z
      .string()
      .regex(/^[1-9]\d*$/, "Choose a department."),
    workMode: z.enum(workModes),
    city: z.string().trim(),
    state: z.string().trim(),
    engagement: z.enum(engagementTypes),
    compensation: z.enum(compensations),
    payMin: z.string(),
    payMax: z.string(),
    payUnit: z.union([z.enum(payUnits), z.literal("")]),
    durationText: z.string().trim(),
    startDate: z.string().refine(
      (value) => value === "" || isValidIsoDate(value),
      "Enter a valid date.",
    ),
    minExperienceYears: z.string().refine(
      (value) =>
        value === "" ||
        (/^\d+$/.test(value) &&
          Number(value) >= 0 &&
          Number(value) <= 50),
      "Enter a whole number from 0 to 50.",
    ),
    languages: z.array(z.enum(languageCodes)).max(8),
    description: z
      .string()
      .trim()
      .min(20, "Enter at least 20 characters.")
      .max(4000, "Use 4000 characters or fewer."),
    requirements: z.array(z.string().max(200)).max(10),
  })
  .superRefine((values, context) => {
    if (values.workMode !== "remote" && !values.city) {
      context.addIssue({
        code: "custom",
        path: ["city"],
        message: "City is required unless the role is remote.",
      });
    }

    if (values.compensation !== "unpaid") {
      const minimum = Number(values.payMin);
      const maximum = Number(values.payMax);
      if (!values.payMin || !Number.isFinite(minimum) || minimum <= 0) {
        context.addIssue({
          code: "custom",
          path: ["payMin"],
          message: "Enter a positive minimum pay amount.",
        });
      }
      if (!values.payMax || !Number.isFinite(maximum) || maximum <= 0) {
        context.addIssue({
          code: "custom",
          path: ["payMax"],
          message: "Enter a positive maximum pay amount.",
        });
      }
      if (
        values.payMin &&
        values.payMax &&
        Number.isFinite(minimum) &&
        Number.isFinite(maximum) &&
        minimum > maximum
      ) {
        context.addIssue({
          code: "custom",
          path: ["payMax"],
          message: "Maximum pay must be at least the minimum.",
        });
      }
      if (!values.payUnit) {
        context.addIssue({
          code: "custom",
          path: ["payUnit"],
          message: "Choose a pay unit.",
        });
      }
    }

    if (values.startDate && isValidIsoDate(values.startDate)) {
      if (values.startDate < todayInKolkata()) {
        context.addIssue({
          code: "custom",
          path: ["startDate"],
          message: "Start date cannot be in the past.",
        });
      }
    }
  });

type FormValues = z.infer<typeof formSchema>;
type DepartmentOption = Pick<Row<"departments">, "id" | "name">;
type NewOpportunityFormProps = {
  organizationId: string;
  departments: DepartmentOption[];
};
type FormField = keyof FormValues;
type ApiResponse = {
  data: { id: string } | null;
  error: string | null;
};

function initialValues(): FormValues {
  return {
    title: "",
    tagline: "",
    departmentId: "",
    workMode: "on_set",
    city: "",
    state: "",
    engagement: "contract",
    compensation: "paid",
    payMin: "",
    payMax: "",
    payUnit: "project",
    durationText: "",
    startDate: "",
    minExperienceYears: "",
    languages: [],
    description: "",
    requirements: [""],
  };
}

function formatRupees(value: number) {
  return `₹${new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
  }).format(value)}`;
}

export default function NewOpportunityForm({
  organizationId,
  departments,
}: NewOpportunityFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(initialValues);
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>(
    {},
  );
  const [isSaving, setIsSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const validation = formSchema.safeParse(values);
  const fieldError = (field: FormField) => {
    if (!touched[field] || validation.success) return undefined;
    return validation.error.issues.find((issue) => issue.path[0] === field)
      ?.message;
  };
  const requirementsError =
    !validation.success && touched.requirements
      ? validation.error.issues.find(
          (issue) => issue.path[0] === "requirements",
        )?.message
      : undefined;

  function updateField<Field extends FormField>(
    field: Field,
    value: FormValues[Field],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setSubmitError(null);
  }

  function markTouched(field: FormField) {
    setTouched((current) => ({ ...current, [field]: true }));
  }

  function errorMessage(field: FormField) {
    const message = fieldError(field);
    return message ? (
      <p role="alert" className="text-meta text-ink">
        {message}
      </p>
    ) : null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = formSchema.safeParse(values);
    if (!parsed.success) {
      setTouched({
        title: true,
        tagline: true,
        departmentId: true,
        workMode: true,
        city: true,
        state: true,
        engagement: true,
        compensation: true,
        payMin: true,
        payMax: true,
        payUnit: true,
        durationText: true,
        startDate: true,
        minExperienceYears: true,
        languages: true,
        description: true,
        requirements: true,
      });
      return;
    }

    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const status =
      submitter instanceof HTMLButtonElement && submitter.value === "draft"
        ? "draft"
        : "open";
    const data = parsed.data;
    const isUnpaid = data.compensation === "unpaid";
    const body = {
      organizationId,
      title: data.title,
      tagline: data.tagline || undefined,
      departmentId: Number(data.departmentId),
      workMode: data.workMode,
      city: data.city || undefined,
      state: data.state || undefined,
      engagement: data.engagement,
      compensation: data.compensation,
      payMin: isUnpaid ? undefined : Number(data.payMin),
      payMax: isUnpaid ? undefined : Number(data.payMax),
      payUnit: isUnpaid ? undefined : data.payUnit || undefined,
      durationText: data.durationText || undefined,
      startDate: data.startDate || undefined,
      minExperienceYears:
        data.minExperienceYears === ""
          ? undefined
          : Number(data.minExperienceYears),
      languages: data.languages,
      description: data.description,
      requirements: data.requirements
        .map((requirement) => requirement.trim())
        .filter(Boolean),
      status,
    };

    setIsSaving(true);
    setSubmitError(null);
    try {
      const response = await fetch("/api/v1/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result: ApiResponse = await response.json();
      if (!response.ok || result.error) {
        setSubmitError(result.error ?? "Something went wrong");
        return;
      }
      router.push("/recruiter");
    } catch {
      setSubmitError("Something went wrong");
    } finally {
      setIsSaving(false);
    }
  }

  const minimum = Number(values.payMin);
  const maximum = Number(values.payMax);
  const payPreview =
    values.compensation !== "unpaid" &&
    Number.isFinite(minimum) &&
    minimum > 0 &&
    Number.isFinite(maximum) &&
    maximum >= minimum &&
    values.payUnit
      ? `${formatRupees(minimum)} – ${formatRupees(maximum)} / ${values.payUnit}`
      : null;

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="title" className={labelClassName}>
            Title
          </label>
          <Input
            id="title"
            value={values.title}
            maxLength={120}
            required
            aria-invalid={Boolean(fieldError("title"))}
            onBlur={() => markTouched("title")}
            onChange={(event) => updateField("title", event.target.value)}
          />
          {errorMessage("title")}
        </div>

        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="tagline" className={labelClassName}>
            Tagline
          </label>
          <Input
            id="tagline"
            value={values.tagline}
            maxLength={140}
            onBlur={() => markTouched("tagline")}
            onChange={(event) => updateField("tagline", event.target.value)}
          />
          {errorMessage("tagline")}
        </div>

        <div className="space-y-2">
          <label htmlFor="departmentId" className={labelClassName}>
            Department
          </label>
          <select
            id="departmentId"
            value={values.departmentId}
            required
            aria-invalid={Boolean(fieldError("departmentId"))}
            className={fieldClassName}
            onBlur={() => markTouched("departmentId")}
            onChange={(event) =>
              updateField("departmentId", event.target.value)
            }
          >
            <option value="">Choose a department</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
          {errorMessage("departmentId")}
        </div>

        <div className="space-y-2">
          <label htmlFor="workMode" className={labelClassName}>
            Work mode
          </label>
          <select
            id="workMode"
            value={values.workMode}
            className={fieldClassName}
            onBlur={() => markTouched("workMode")}
            onChange={(event) =>
              updateField(
                "workMode",
                event.target.value as FormValues["workMode"],
              )
            }
          >
            <option value="on_set">On set</option>
            <option value="hybrid">Hybrid</option>
            <option value="remote">Remote</option>
          </select>
          {errorMessage("workMode")}
        </div>

        <div className="space-y-2">
          <label htmlFor="city" className={labelClassName}>
            City
          </label>
          <Input
            id="city"
            value={values.city}
            required={values.workMode !== "remote"}
            aria-invalid={Boolean(fieldError("city"))}
            onBlur={() => markTouched("city")}
            onChange={(event) => updateField("city", event.target.value)}
          />
          {errorMessage("city")}
        </div>

        <div className="space-y-2">
          <label htmlFor="state" className={labelClassName}>
            State
          </label>
          <Input
            id="state"
            value={values.state}
            onBlur={() => markTouched("state")}
            onChange={(event) => updateField("state", event.target.value)}
          />
          {errorMessage("state")}
        </div>

        <div className="space-y-2">
          <label htmlFor="engagement" className={labelClassName}>
            Engagement / contract type
          </label>
          <select
            id="engagement"
            value={values.engagement}
            className={fieldClassName}
            onBlur={() => markTouched("engagement")}
            onChange={(event) =>
              updateField(
                "engagement",
                event.target.value as FormValues["engagement"],
              )
            }
          >
            <option value="contract">Contract</option>
            <option value="full_time">Full time</option>
            <option value="freelance">Freelance</option>
            <option value="internship">Internship</option>
          </select>
          {errorMessage("engagement")}
        </div>

        <div className="space-y-2">
          <label htmlFor="compensation" className={labelClassName}>
            Compensation
          </label>
          <select
            id="compensation"
            value={values.compensation}
            className={fieldClassName}
            onBlur={() => markTouched("compensation")}
            onChange={(event) =>
              updateField(
                "compensation",
                event.target.value as FormValues["compensation"],
              )
            }
          >
            <option value="paid">Paid</option>
            <option value="stipend">Stipend</option>
            <option value="deferred">Deferred</option>
            <option value="unpaid">Unpaid</option>
          </select>
          {errorMessage("compensation")}
        </div>

        {values.compensation === "unpaid" ? (
          <p className="text-meta text-muted sm:col-span-2">
            This role will be labelled Unpaid.
          </p>
        ) : (
          <>
            <div className="space-y-2">
              <label htmlFor="payMin" className={labelClassName}>
                Pay min (₹)
              </label>
              <Input
                id="payMin"
                type="number"
                min="0"
                step="0.01"
                value={values.payMin}
                required
                aria-invalid={Boolean(fieldError("payMin"))}
                onBlur={() => markTouched("payMin")}
                onChange={(event) => updateField("payMin", event.target.value)}
              />
              {errorMessage("payMin")}
            </div>
            <div className="space-y-2">
              <label htmlFor="payMax" className={labelClassName}>
                Pay max (₹)
              </label>
              <Input
                id="payMax"
                type="number"
                min="0"
                step="0.01"
                value={values.payMax}
                required
                aria-invalid={Boolean(fieldError("payMax"))}
                onBlur={() => markTouched("payMax")}
                onChange={(event) => updateField("payMax", event.target.value)}
              />
              {errorMessage("payMax")}
            </div>
            <div className="space-y-2">
              <label htmlFor="payUnit" className={labelClassName}>
                Pay unit
              </label>
              <select
                id="payUnit"
                value={values.payUnit}
                required
                aria-invalid={Boolean(fieldError("payUnit"))}
                className={fieldClassName}
                onBlur={() => markTouched("payUnit")}
                onChange={(event) =>
                  updateField(
                    "payUnit",
                    event.target.value as FormValues["payUnit"],
                  )
                }
              >
                <option value="">Choose a unit</option>
                <option value="project">Project</option>
                <option value="day">Day</option>
                <option value="month">Month</option>
                <option value="hour">Hour</option>
              </select>
              {errorMessage("payUnit")}
            </div>
            {payPreview && (
              <p className="self-end pb-2 text-meta text-muted">
                {payPreview}
              </p>
            )}
          </>
        )}

        <div className="space-y-2">
          <label htmlFor="durationText" className={labelClassName}>
            Duration
          </label>
          <Input
            id="durationText"
            placeholder="For example, 4-6 weeks"
            value={values.durationText}
            onBlur={() => markTouched("durationText")}
            onChange={(event) =>
              updateField("durationText", event.target.value)
            }
          />
          {errorMessage("durationText")}
        </div>

        <div className="space-y-2">
          <label htmlFor="startDate" className={labelClassName}>
            Start date
          </label>
          <Input
            id="startDate"
            type="date"
            value={values.startDate}
            aria-invalid={Boolean(fieldError("startDate"))}
            onBlur={() => markTouched("startDate")}
            onChange={(event) => updateField("startDate", event.target.value)}
          />
          {errorMessage("startDate")}
        </div>

        <div className="space-y-2">
          <label htmlFor="minExperienceYears" className={labelClassName}>
            Minimum experience in years
          </label>
          <Input
            id="minExperienceYears"
            type="number"
            min="0"
            max="50"
            step="1"
            value={values.minExperienceYears}
            aria-invalid={Boolean(fieldError("minExperienceYears"))}
            onBlur={() => markTouched("minExperienceYears")}
            onChange={(event) =>
              updateField("minExperienceYears", event.target.value)
            }
          />
          {errorMessage("minExperienceYears")}
        </div>

        <fieldset className="space-y-2 sm:col-span-2">
          <legend className={labelClassName}>Languages</legend>
          <div className="flex flex-wrap gap-2">
            {languageOptions.map((language) => {
              const selected = values.languages.includes(language.value);
              return (
                <Button
                  key={language.value}
                  type="button"
                  aria-pressed={selected}
                  variant={selected ? "default" : "secondary"}
                  className="h-auto rounded-pill px-3 py-1.5 text-meta"
                  onClick={() => {
                    const languages = selected
                      ? values.languages.filter(
                          (value) => value !== language.value,
                        )
                      : [...values.languages, language.value];
                    updateField("languages", languages);
                    markTouched("languages");
                  }}
                >
                  {language.label}
                </Button>
              );
            })}
          </div>
          {errorMessage("languages")}
        </fieldset>

        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="description" className={labelClassName}>
            Description
          </label>
          <textarea
            id="description"
            value={values.description}
            required
            aria-invalid={Boolean(fieldError("description"))}
            className={fieldClassName}
            rows={6}
            onBlur={() => markTouched("description")}
            onChange={(event) =>
              updateField("description", event.target.value)
            }
          />
          {errorMessage("description")}
        </div>

        <fieldset className="space-y-3 sm:col-span-2">
          <legend className={labelClassName}>What you bring</legend>
          <div className="space-y-3">
            {values.requirements.map((requirement, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  aria-label={`Requirement ${index + 1}`}
                  maxLength={200}
                  value={requirement}
                  onBlur={() => markTouched("requirements")}
                  onChange={(event) => {
                    const requirements = [...values.requirements];
                    requirements[index] = event.target.value;
                    updateField("requirements", requirements);
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  aria-label={`Remove requirement ${index + 1}`}
                  onClick={() => {
                    updateField(
                      "requirements",
                      values.requirements.filter(
                        (_item, itemIndex) => itemIndex !== index,
                      ),
                    );
                    markTouched("requirements");
                  }}
                >
                  Remove
                </Button>
              </div>
            ))}
          </div>
          {requirementsError && (
            <p role="alert" className="text-meta text-ink">
              {requirementsError}
            </p>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={values.requirements.length >= 10}
            onClick={() => {
              updateField("requirements", [...values.requirements, ""]);
              markTouched("requirements");
            }}
          >
            Add requirement
          </Button>
        </fieldset>
      </div>

      {submitError && (
        <p role="alert" className="text-meta text-ink">
          {submitError}
        </p>
      )}

      {!validation.success && (
        <p className="text-meta text-muted">
          Complete the required fields to enable saving.
        </p>
      )}

      <footer className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button
          type="submit"
          value="draft"
          variant="secondary"
          disabled={!validation.success || isSaving}
        >
          {isSaving ? "Saving…" : "Save as draft"}
        </Button>
        <Button
          type="submit"
          value="open"
          disabled={!validation.success || isSaving}
        >
          {isSaving ? "Saving…" : "Publish opportunity →"}
        </Button>
      </footer>
    </form>
  );
}
