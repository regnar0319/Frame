"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Row } from "@/lib/queries";
import { SUPPORTED_LANGUAGES } from "@/lib/validators/common";
import { availabilityStatusSchema } from "@/lib/validators/enums";
import { updateProfileSchema } from "@/lib/validators/profile";

type ApiResponse<T> = {
  data: T | null;
  error: { message: string } | null;
};

type ProfileLoadResult =
  | { kind: "unauthorized" }
  | { kind: "redirect" }
  | { kind: "error" }
  | { kind: "loaded"; profile: Row<"profiles"> };

type ProfileForm = {
  fullName: string;
  headline: string;
  primaryRole: string;
  bio: string;
  city: string;
  state: string;
  languages: string[];
  yearsExperience: string;
  availability: NonNullable<Row<"profiles">["availability"]>;
  availableFrom: string;
};

const languageNames: Record<(typeof SUPPORTED_LANGUAGES)[number], string> = {
  hi: "Hindi",
  en: "English",
  mr: "Marathi",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  bn: "Bengali",
};

export default function EditProfilePage() {
  const { username } = useParams<{ username: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<Row<"profiles"> | null>(null);
  const [form, setForm] = useState<ProfileForm>({
    fullName: "",
    headline: "",
    primaryRole: "",
    bio: "",
    city: "",
    state: "",
    languages: [],
    yearsExperience: "",
    availability: "available",
    availableFrom: "",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const fetchProfile = useCallback(async (): Promise<ProfileLoadResult> => {
    try {
      const response = await fetch("/api/v1/me");
      if (response.status === 401) {
        return { kind: "unauthorized" };
      }

      const result = (await response.json()) as ApiResponse<Row<"profiles">>;
      if (!response.ok || !result.data) {
        return { kind: "error" };
      }

      if (result.data.username !== username) {
        return { kind: "redirect" };
      }

      return { kind: "loaded", profile: result.data };
    } catch {
      return { kind: "error" };
    }
  }, [username]);

  const applyProfileLoad = useCallback(
    (result: ProfileLoadResult) => {
      if (result.kind === "unauthorized") {
        router.replace("/login");
        return;
      }
      if (result.kind === "redirect") {
        router.replace(`/${username}`);
        return;
      }
      if (result.kind === "error") {
        setLoadError(true);
        setIsLoading(false);
        return;
      }

      setProfile(result.profile);
      setForm({
        fullName: result.profile.full_name ?? "",
        headline: result.profile.headline ?? "",
        primaryRole: result.profile.primary_role ?? "",
        bio: result.profile.bio ?? "",
        city: result.profile.city ?? "",
        state: result.profile.state ?? "",
        languages: result.profile.languages ?? [],
        yearsExperience:
          result.profile.years_experience === null
            ? ""
            : String(result.profile.years_experience),
        availability: result.profile.availability ?? "available",
        availableFrom: result.profile.available_from ?? "",
      });
      setLoadError(false);
      setIsLoading(false);
    },
    [router, username],
  );

  useEffect(() => {
    let active = true;
    void fetchProfile().then((result) => {
      if (active) {
        applyProfileLoad(result);
      }
    });

    return () => {
      active = false;
    };
  }, [applyProfileLoad, fetchProfile]);

  function toggleLanguage(language: (typeof SUPPORTED_LANGUAGES)[number]) {
    setForm((current) => ({
      ...current,
      languages: current.languages.includes(language)
        ? current.languages.filter((item) => item !== language)
        : [...current.languages, language],
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const payload = {
      fullName: form.fullName.trim() || undefined,
      headline: form.headline.trim() || undefined,
      primaryRole: form.primaryRole.trim() || undefined,
      bio: form.bio.trim() || undefined,
      city: form.city.trim() || undefined,
      state: form.state.trim() || undefined,
      languages: form.languages,
      yearsExperience:
        form.yearsExperience === ""
          ? undefined
          : Number(form.yearsExperience),
      availability: form.availability,
      availableFrom:
        form.availability === "available_from"
          ? form.availableFrom || undefined
          : undefined,
    };
    const result = updateProfileSchema.safeParse(payload);

    if (!result.success) {
      setFormError(
        result.error.issues[0]?.message ?? "Please check your profile details.",
      );
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/v1/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
      });
      const responseData = (await response.json()) as ApiResponse<
        Row<"profiles">
      >;

      if (!response.ok || !responseData.data) {
        setFormError(
          responseData.error?.message ?? "Could not save your changes.",
        );
        return;
      }

      router.push(`/${username}`);
      router.refresh();
    } catch {
      setFormError("Could not save your changes.");
    } finally {
      setIsSaving(false);
    }
  }

  const pageClassName =
    "min-h-screen bg-canvas px-4 py-8";
  const containerClassName = "mx-auto w-full max-w-2xl";

  if (isLoading) {
    return (
      <main className={pageClassName}>
        <div className={containerClassName}>
          <Card className="gap-0 p-6">
            <CardContent className="p-0">
              <p className="text-body text-muted">Loading…</p>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  if (loadError || !profile) {
    return (
      <main className={pageClassName}>
        <div className={containerClassName}>
          <Card className="gap-4 p-6">
            <CardContent className="space-y-4 p-0">
              <p className="text-body text-muted" role="alert">
                Could not load your profile.
              </p>
              <Button
                onClick={() => {
                  setIsLoading(true);
                  setLoadError(false);
                  void fetchProfile().then(applyProfileLoad);
                }}
                variant="secondary"
              >
                Try again
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className={pageClassName}>
      <div className={containerClassName}>
        <Card className="gap-0 p-0">
          <CardHeader className="gap-2 border-b border-line px-6 py-6">
            <p className="text-eyebrow font-medium uppercase tracking-widest text-muted">
              Your profile
            </p>
            <CardTitle className="text-h1 font-semibold text-ink">
              Edit your profile.
            </CardTitle>
            <CardDescription className="text-body text-muted">
              Keep it honest and specific. This is what collaborators see.
            </CardDescription>
          </CardHeader>

          <form className="w-full" onSubmit={handleSubmit}>
            <CardContent className="space-y-5 px-6 py-6">
              <fieldset className="min-w-0 space-y-5" disabled={isSaving}>
                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="fullName"
                  >
                    Name
                  </label>
                  <Input
                    autoComplete="name"
                    id="fullName"
                    name="fullName"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        fullName: event.target.value,
                      }))
                    }
                    value={form.fullName}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="headline"
                  >
                    Headline
                  </label>
                  <Input
                    id="headline"
                    name="headline"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        headline: event.target.value,
                      }))
                    }
                    value={form.headline}
                  />
                  <p className="text-meta text-muted">Up to 120 characters</p>
                </div>

                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="primaryRole"
                  >
                    Primary role
                  </label>
                  <Input
                    id="primaryRole"
                    name="primaryRole"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        primaryRole: event.target.value,
                      }))
                    }
                    value={form.primaryRole}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="bio"
                  >
                    About you
                  </label>
                  <textarea
                    className="h-auto w-full rounded-control border border-line bg-card px-3 py-2 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-50"
                    id="bio"
                    name="bio"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        bio: event.target.value,
                      }))
                    }
                    rows={5}
                    value={form.bio}
                  />
                  <p className="text-meta text-muted">Up to 2000 characters</p>
                </div>

                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="city"
                  >
                    City
                  </label>
                  <Input
                    id="city"
                    name="city"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        city: event.target.value,
                      }))
                    }
                    value={form.city}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="state"
                  >
                    State
                  </label>
                  <Input
                    id="state"
                    name="state"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        state: event.target.value,
                      }))
                    }
                    value={form.state}
                  />
                </div>

                <div
                  aria-labelledby="languages-label"
                  className="space-y-2"
                  role="group"
                >
                  <p
                    className="text-meta font-medium text-ink"
                    id="languages-label"
                  >
                    Languages
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {SUPPORTED_LANGUAGES.map((language) => {
                      const selected = form.languages.includes(language);
                      return (
                        <Button
                          aria-pressed={selected}
                          className={
                            selected
                              ? "h-auto rounded-pill px-3 py-1 text-meta"
                              : "h-auto rounded-pill border-line bg-pill px-3 py-1 text-meta text-ink"
                          }
                          key={language}
                          onClick={() => toggleLanguage(language)}
                          type="button"
                          variant={selected ? "default" : "secondary"}
                        >
                          {languageNames[language]}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="yearsExperience"
                  >
                    Years of experience
                  </label>
                  <Input
                    id="yearsExperience"
                    max={70}
                    min={0}
                    name="yearsExperience"
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        yearsExperience: event.target.value,
                      }))
                    }
                    step={1}
                    type="number"
                    value={form.yearsExperience}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-meta font-medium text-ink"
                    htmlFor="availability"
                  >
                    Availability
                  </label>
                  <select
                    className="h-10 w-full rounded-control border border-line bg-card px-3 py-1 text-body text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-50"
                    id="availability"
                    name="availability"
                    onChange={(event) => {
                      const result = availabilityStatusSchema.safeParse(
                        event.target.value,
                      );
                      if (result.success) {
                        setForm((current) => ({
                          ...current,
                          availability: result.data,
                        }));
                      }
                    }}
                    value={form.availability}
                  >
                    <option value="available">Available now</option>
                    <option value="available_from">
                      Available from a date
                    </option>
                    <option value="busy">Busy</option>
                  </select>
                </div>

                {form.availability === "available_from" && (
                  <div className="space-y-2">
                    <label
                      className="text-meta font-medium text-ink"
                      htmlFor="availableFrom"
                    >
                      Available from
                    </label>
                    <Input
                      id="availableFrom"
                      name="availableFrom"
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          availableFrom: event.target.value,
                        }))
                      }
                      type="date"
                      value={form.availableFrom}
                    />
                  </div>
                )}
              </fieldset>

              {formError && (
                <p className="text-meta text-ink" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-3">
                <Button disabled={isSaving} type="submit">
                  {isSaving ? "Saving…" : "Save changes"}
                </Button>
                <Button asChild variant="secondary">
                  <Link href={`/${username}`}>Cancel</Link>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      </div>
    </main>
  );
}
