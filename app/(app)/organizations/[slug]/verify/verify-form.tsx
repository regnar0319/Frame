"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const registrationTypes = ["gst", "cin", "other"] as const;
const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => value.startsWith("http://") || value.startsWith("https://"),
    "Enter a URL starting with http:// or https://.",
  );

const verificationFormSchema = z
  .object({
    companyName: z
      .string()
      .trim()
      .min(2, "Company name must be at least 2 characters.")
      .max(200, "Company name must be 200 characters or fewer."),
    registrationType: z.enum(registrationTypes),
    registrationId: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase()),
    websiteUrl: httpUrlSchema,
    showreelUrl: z.union([z.literal(""), httpUrlSchema]),
  })
  .superRefine((values, context) => {
    const registrationId = values.registrationId;
    const valid =
      values.registrationType === "gst"
        ? /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(registrationId)
        : values.registrationType === "cin"
          ? /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(registrationId)
          : registrationId.length >= 5 && registrationId.length <= 40;

    if (!valid) {
      context.addIssue({
        code: "custom",
        path: ["registrationId"],
        message:
          values.registrationType === "gst"
            ? "Enter a valid 15-character GST number."
            : values.registrationType === "cin"
              ? "Enter a valid 21-character CIN."
              : "Registration ID must be 5 to 40 characters.",
      });
    }
  });

type FormValues = {
  companyName: string;
  registrationType: (typeof registrationTypes)[number];
  registrationId: string;
  websiteUrl: string;
  showreelUrl: string;
};

type FormField = keyof FormValues;

type VerifyFormProps = {
  organizationId: string;
};

export default function VerifyForm({ organizationId }: VerifyFormProps) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>({
    companyName: "",
    registrationType: "gst",
    registrationId: "",
    websiteUrl: "",
    showreelUrl: "",
  });
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<FormField, string>>
  >({});
  const [requestError, setRequestError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateField<Field extends FormField>(
    field: Field,
    value: FormValues[Field],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
    setRequestError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRequestError(null);

    const validation = verificationFormSchema.safeParse(values);
    if (!validation.success) {
      const nextErrors: Partial<Record<FormField, string>> = {};
      for (const issue of validation.error.issues) {
        switch (issue.path[0]) {
          case "companyName":
            nextErrors.companyName ??= issue.message;
            break;
          case "registrationType":
            nextErrors.registrationType ??= issue.message;
            break;
          case "registrationId":
            nextErrors.registrationId ??= issue.message;
            break;
          case "websiteUrl":
            nextErrors.websiteUrl ??= issue.message;
            break;
          case "showreelUrl":
            nextErrors.showreelUrl ??= issue.message;
            break;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSaving(true);

    try {
      const response = await fetch(
        `/api/v1/organizations/${organizationId}/verification`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...validation.data,
            showreelUrl: validation.data.showreelUrl || undefined,
          }),
        },
      );
      const payload: unknown = await response.json();
      const responseSchema = z.object({
        data: z.unknown().nullable(),
        error: z.string().nullable(),
      });
      const parsedResponse = responseSchema.safeParse(payload);

      if (!parsedResponse.success) {
        setRequestError("Could not submit your request. Please try again.");
        return;
      }
      if (!response.ok) {
        setRequestError(
          parsedResponse.data.error ??
            "Could not submit your request. Please try again.",
        );
        return;
      }

      router.refresh();
    } catch {
      setRequestError("Could not submit your request. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="space-y-5 rounded-card border border-line bg-card p-6"
      onSubmit={handleSubmit}
    >
      <div className="space-y-2">
        <label className="text-body font-medium text-ink" htmlFor="companyName">
          Company name
        </label>
        <Input
          id="companyName"
          maxLength={200}
          minLength={2}
          onChange={(event) => updateField("companyName", event.target.value)}
          required
          value={values.companyName}
          aria-describedby={
            fieldErrors.companyName ? "companyName-error" : undefined
          }
          aria-invalid={Boolean(fieldErrors.companyName)}
        />
        {fieldErrors.companyName && (
          <p className="text-meta text-ink" id="companyName-error" role="alert">
            {fieldErrors.companyName}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          className="text-body font-medium text-ink"
          htmlFor="registrationType"
        >
          Registration type
        </label>
        <select
          className="h-10 w-full rounded-control border border-line bg-card px-3 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          id="registrationType"
          onChange={(event) => {
            const value = z.enum(registrationTypes).safeParse(
              event.target.value,
            );
            if (value.success) {
              updateField("registrationType", value.data);
            }
          }}
          value={values.registrationType}
          aria-describedby={
            fieldErrors.registrationType ? "registrationType-error" : undefined
          }
          aria-invalid={Boolean(fieldErrors.registrationType)}
        >
          <option value="gst">GST number</option>
          <option value="cin">CIN</option>
          <option value="other">Other registration ID</option>
        </select>
        {fieldErrors.registrationType && (
          <p
            className="text-meta text-ink"
            id="registrationType-error"
            role="alert"
          >
            {fieldErrors.registrationType}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          className="text-body font-medium text-ink"
          htmlFor="registrationId"
        >
          Registration ID
        </label>
        <Input
          id="registrationId"
          onChange={(event) =>
            updateField("registrationId", event.target.value)
          }
          required
          value={values.registrationId}
          aria-describedby={
            fieldErrors.registrationId ? "registrationId-error" : undefined
          }
          aria-invalid={Boolean(fieldErrors.registrationId)}
        />
        {fieldErrors.registrationId && (
          <p
            className="text-meta text-ink"
            id="registrationId-error"
            role="alert"
          >
            {fieldErrors.registrationId}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label className="text-body font-medium text-ink" htmlFor="websiteUrl">
          Official website URL
        </label>
        <Input
          id="websiteUrl"
          onChange={(event) => updateField("websiteUrl", event.target.value)}
          placeholder="https://example.com"
          required
          type="url"
          value={values.websiteUrl}
          aria-describedby={
            fieldErrors.websiteUrl ? "websiteUrl-error" : undefined
          }
          aria-invalid={Boolean(fieldErrors.websiteUrl)}
        />
        {fieldErrors.websiteUrl && (
          <p className="text-meta text-ink" id="websiteUrl-error" role="alert">
            {fieldErrors.websiteUrl}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label
          className="text-body font-medium text-ink"
          htmlFor="showreelUrl"
        >
          Showreel URL <span className="text-muted">(optional)</span>
        </label>
        <Input
          id="showreelUrl"
          onChange={(event) => updateField("showreelUrl", event.target.value)}
          placeholder="https://example.com/showreel"
          type="url"
          value={values.showreelUrl}
          aria-describedby={
            fieldErrors.showreelUrl ? "showreelUrl-error" : undefined
          }
          aria-invalid={Boolean(fieldErrors.showreelUrl)}
        />
        {fieldErrors.showreelUrl && (
          <p
            className="text-meta text-ink"
            id="showreelUrl-error"
            role="alert"
          >
            {fieldErrors.showreelUrl}
          </p>
        )}
      </div>

      {requestError && (
        <p className="text-body text-ink" role="alert">
          {requestError}
        </p>
      )}

      <Button className="w-full" disabled={saving} type="submit">
        {saving ? "Submitting…" : "Submit for review →"}
      </Button>
    </form>
  );
}
