import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const uuidSchema = z.string().uuid("Invalid organization ID");

const createReviewSchema = z.object({
  organization_id: z.string().uuid("Invalid organization ID"),
  communication_rating: z.number().int().min(1).max(5),
  payment_rating: z.number().int().min(1).max(5),
  environment_rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(2000, "Review comment must be 2000 characters or fewer")
    .optional(),
});

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export async function GET(request: NextRequest) {
  try {
    const organizationId = request.nextUrl.searchParams.get("organizationId");
    const parsedId = uuidSchema.safeParse(organizationId);

    if (!parsedId.success) {
      return NextResponse.json(
        { data: null, error: "Invalid organization ID" },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const { data: rows, error } = await supabase
      .from("org_reviews")
      .select(
        `
        id,
        organization_id,
        reviewer_id,
        communication_rating,
        payment_rating,
        environment_rating,
        comment,
        created_at,
        reviewer:profiles!org_reviews_reviewer_id_fkey (
          id,
          full_name,
          username,
          avatar_url,
          primary_role
        )
      `,
      )
      .eq("organization_id", parsedId.data)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { data: null, error: "Could not load reviews" },
        { status: 500 },
      );
    }

    const reviews = (rows ?? []).map((row) => {
      const reviewer = Array.isArray(row.reviewer)
        ? row.reviewer[0]
        : row.reviewer;
      return {
        id: row.id,
        organization_id: row.organization_id,
        reviewer_id: row.reviewer_id,
        communication_rating: row.communication_rating,
        payment_rating: row.payment_rating,
        environment_rating: row.environment_rating,
        comment: row.comment,
        created_at: row.created_at,
        reviewer: reviewer
          ? {
              id: reviewer.id,
              full_name: reviewer.full_name,
              username: reviewer.username,
              avatar_url: reviewer.avatar_url,
              primary_role: reviewer.primary_role,
            }
          : null,
      };
    });

    const count = reviews.length;
    const averages =
      count === 0
        ? {
            count: 0,
            overall: 0,
            communication: 0,
            payment: 0,
            environment: 0,
          }
        : (() => {
            const totals = reviews.reduce(
              (acc, r) => ({
                communication: acc.communication + r.communication_rating,
                payment: acc.payment + r.payment_rating,
                environment: acc.environment + r.environment_rating,
              }),
              { communication: 0, payment: 0, environment: 0 },
            );
            const communication = roundOneDecimal(totals.communication / count);
            const payment = roundOneDecimal(totals.payment / count);
            const environment = roundOneDecimal(totals.environment / count);
            const overall = roundOneDecimal(
              (totals.communication + totals.payment + totals.environment) /
                (count * 3),
            );
            return {
              count,
              overall,
              communication,
              payment,
              environment,
            };
          })();

    return NextResponse.json({
      data: { reviews, averages },
      error: null,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "Could not load reviews" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { data: null, error: "Authentication required" },
        { status: 401 },
      );
    }

    const json: unknown = await request.json().catch(() => null);
    const parsed = createReviewSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsed.error.issues[0]?.message ?? "Invalid review data",
        },
        { status: 400 },
      );
    }

    const {
      organization_id,
      communication_rating,
      payment_rating,
      environment_rating,
      comment,
    } = parsed.data;

    const { data: org, error: orgError } = await supabase
      .from("organizations")
      .select("id")
      .eq("id", organization_id)
      .maybeSingle();

    if (orgError) {
      return NextResponse.json(
        { data: null, error: "Could not verify organization" },
        { status: 500 },
      );
    }

    if (!org) {
      return NextResponse.json(
        { data: null, error: "Organization not found" },
        { status: 404 },
      );
    }

    const { data: inserted, error: insertError } = await supabase
      .from("org_reviews")
      .insert({
        organization_id,
        reviewer_id: user.id,
        communication_rating,
        payment_rating,
        environment_rating,
        comment: comment && comment.length > 0 ? comment : null,
      })
      .select(
        "id, organization_id, reviewer_id, communication_rating, payment_rating, environment_rating, comment, created_at",
      )
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          { data: null, error: "You have already reviewed this organization" },
          { status: 409 },
        );
      }

      return NextResponse.json(
        { data: null, error: "Could not submit review" },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { data: inserted, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "Could not submit review" },
      { status: 500 },
    );
  }
}
