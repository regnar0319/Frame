import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const registrationTypes = ["gst", "cin", "other"] as const;
const idSchema = z.string().uuid();
const httpUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => value.startsWith("http://") || value.startsWith("https://"),
    "Enter a URL starting with http:// or https://.",
  );
const requestSchema = z
  .object({
    companyName: z.string().trim().min(2).max(200),
    registrationType: z.enum(registrationTypes),
    registrationId: z
      .string()
      .trim()
      .transform((value) => value.toUpperCase()),
    websiteUrl: httpUrlSchema,
    showreelUrl: httpUrlSchema.optional(),
  })
  .superRefine((values, context) => {
    const valid =
      values.registrationType === "gst"
        ? /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(
            values.registrationId,
          )
        : values.registrationType === "cin"
          ? /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/.test(
              values.registrationId,
            )
          : values.registrationId.length >= 5 &&
            values.registrationId.length <= 40;

    if (!valid) {
      context.addIssue({
        code: "custom",
        path: ["registrationId"],
        message: "Registration ID is invalid for the selected type.",
      });
    }
  });

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function getAuthorizedOrganization(
  organizationId: string,
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  return supabase.rpc("is_org_member", {
    p_org: organizationId,
    p_roles: ["owner", "admin"],
  });
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { data: null, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id: rawId } = await params;
    const idResult = idSchema.safeParse(rawId);
    if (!idResult.success) {
      return NextResponse.json(
        { data: null, error: "Invalid organization ID" },
        { status: 400 },
      );
    }

    const { data: isMember, error: membershipError } =
      await getAuthorizedOrganization(idResult.data, supabase);
    if (membershipError) {
      throw new Error(membershipError.message);
    }
    if (!isMember) {
      return NextResponse.json(
        { data: null, error: "Forbidden" },
        { status: 403 },
      );
    }

    const { data, error } = await supabase
      .from("organization_verifications")
      .select(
        "id, organization_id, company_name, registration_type, registration_id, website_url, showreel_url, status, rejection_reason, submitted_by, reviewed_by, reviewed_at, created_at, updated_at",
      )
      .eq("organization_id", idResult.data)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({ data, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { data: null, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { id: rawId } = await params;
    const idResult = idSchema.safeParse(rawId);
    if (!idResult.success) {
      return NextResponse.json(
        { data: null, error: "Invalid organization ID" },
        { status: 400 },
      );
    }

    const { data: isMember, error: membershipError } =
      await getAuthorizedOrganization(idResult.data, supabase);
    if (membershipError) {
      throw new Error(membershipError.message);
    }
    if (!isMember) {
      return NextResponse.json(
        { data: null, error: "Forbidden" },
        { status: 403 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { data: null, error: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const validation = requestSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid request",
        },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("organization_verifications")
      .insert({
        organization_id: idResult.data,
        company_name: validation.data.companyName,
        registration_type: validation.data.registrationType,
        registration_id: validation.data.registrationId,
        website_url: validation.data.websiteUrl,
        showreel_url: validation.data.showreelUrl ?? null,
        submitted_by: user.id,
        status: "pending",
      })
      .select("id")
      .single();

    if (error?.code === "23505") {
      return NextResponse.json(
        { data: null, error: "A request is already under review" },
        { status: 409 },
      );
    }
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json(
      { data: { id: data.id }, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
