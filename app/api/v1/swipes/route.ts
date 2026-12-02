import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, type Row } from "@/lib/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const REQUIRED_CREDITS = 5;
const PAGE_SIZE = 500;
const ID_BATCH_SIZE = 100;

const swipeSchema = z
  .object({
    targetType: z.enum(["job", "talent"]),
    targetId: z.uuid(),
    jobId: z.uuid().optional(),
    direction: z.enum(["left", "up", "right"]),
  })
  .superRefine((body, context) => {
    if (body.targetType === "talent" && !body.jobId) {
      context.addIssue({
        code: "custom",
        path: ["jobId"],
        message: "jobId is required for talent swipes",
      });
    }
  });

type SwipeBody = z.infer<typeof swipeSchema>;
type SwipeDirection = SwipeBody["direction"];
type SwipeTargetType = SwipeBody["targetType"];
type ApplicationStatus = Row<"job_applications">["status"];
type SwipeJob = Pick<
  Row<"jobs">,
  "id" | "organization_id" | "status" | "engagement" | "compensation"
>;
type SwipeWrite = {
  swiper_id: string;
  target_type: SwipeTargetType;
  target_id: string;
  job_id: string;
  direction: SwipeDirection;
};
type SwipeWriteResult = { ok: true } | { ok: false; code: string | null };
type ApplicationResult =
  | { ok: true; talentApplied: boolean }
  | { ok: false };

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(
  status: number,
  message: string,
  extra: { code?: string; currentCredits?: number; requiredCredits?: number } = {},
) {
  return NextResponse.json(
    { data: null, error: { message, ...extra } },
    { status },
  );
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

function getJobContextId(body: SwipeBody) {
  return body.targetType === "job" ? body.targetId : body.jobId;
}

async function updateSwipe(db: Awaited<ReturnType<typeof createClient>>, swipe: SwipeWrite) {
  return db
    .from("swipes")
    .update({ direction: swipe.direction })
    .eq("swiper_id", swipe.swiper_id)
    .eq("target_type", swipe.target_type)
    .eq("target_id", swipe.target_id)
    .eq("job_id", swipe.job_id)
    .select("id");
}

async function upsertSwipe(
  db: Awaited<ReturnType<typeof createClient>>,
  swipe: SwipeWrite,
): Promise<SwipeWriteResult> {
  // The unique index uses COALESCE, so PostgREST cannot target it with onConflict columns.
  const existing = await updateSwipe(db, swipe);
  if (existing.error) {
    return { ok: false, code: existing.error.code };
  }
  if ((existing.data ?? []).length > 0) {
    return { ok: true };
  }

  const inserted = await db.from("swipes").insert(swipe);
  if (!inserted.error) {
    return { ok: true };
  }
  if (inserted.error.code !== "23505") {
    return { ok: false, code: inserted.error.code };
  }

  const retried = await updateSwipe(db, swipe);
  if (retried.error) {
    return { ok: false, code: retried.error.code };
  }
  return (retried.data ?? []).length > 0
    ? { ok: true }
    : { ok: false, code: inserted.error.code };
}

function writeFailure(
  result: Extract<SwipeWriteResult, { ok: false }>,
  message: string,
) {
  return failure(result.code === "42501" ? 403 : 500, message);
}

function isApplicantStatus(status: ApplicationStatus) {
  // Recruiter-created shortlisted rows are not evidence of an applicant-side match.
  return (
    status === "submitted" ||
    status === "reviewing" ||
    status === "interviewing" ||
    status === "offered"
  );
}

async function upsertTalentApplication(
  db: Awaited<ReturnType<typeof createClient>>,
  jobId: string,
  applicantId: string,
) {
  const { error } = await db.from("job_applications").upsert(
    {
      job_id: jobId,
      applicant_id: applicantId,
      status: "submitted",
    },
    {
      onConflict: "job_id,applicant_id",
      ignoreDuplicates: true,
    },
  );
  return error;
}

async function shortlistTalentApplication(
  db: Awaited<ReturnType<typeof createClient>>,
  jobId: string,
  applicantId: string,
): Promise<ApplicationResult> {
  const { data: existing, error: lookupError } = await db
    .from("job_applications")
    .select("status")
    .eq("job_id", jobId)
    .eq("applicant_id", applicantId)
    .maybeSingle();
  if (lookupError) {
    return { ok: false };
  }

  let status = existing?.status ?? null;
  if (!existing) {
    const admin = createAdminClient();
    const { error: insertError } = await admin.from("job_applications").upsert(
      {
        job_id: jobId,
        applicant_id: applicantId,
        status: "shortlisted",
      },
      {
        onConflict: "job_id,applicant_id",
        ignoreDuplicates: true,
      },
    );
    if (insertError) {
      return { ok: false };
    }

    const { data: latest, error: latestError } = await db
      .from("job_applications")
      .select("status")
      .eq("job_id", jobId)
      .eq("applicant_id", applicantId)
      .maybeSingle();
    if (latestError) {
      return { ok: false };
    }
    status = latest?.status ?? null;
  }

  const talentApplied = isApplicantStatus(status);
  if (status === "submitted" || status === "reviewing") {
    const { error: updateError } = await db
      .from("job_applications")
      .update({ status: "shortlisted" })
      .eq("job_id", jobId)
      .eq("applicant_id", applicantId)
      .in("status", ["submitted", "reviewing"]);
    if (updateError) {
      return { ok: false };
    }
  }

  return { ok: true, talentApplied };
}

async function findRecruiterRightSwipe(
  organizationId: string,
  talentId: string,
  jobId: string,
): Promise<{ recruiterId: string | null; failed: boolean }> {
  const admin = createAdminClient();
  const organizationMemberIds = new Set<string>();

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await admin
      .from("organization_members")
      .select("profile_id")
      .eq("organization_id", organizationId)
      .order("profile_id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return { recruiterId: null, failed: true };
    }
    const page = data ?? [];
    for (const member of page) {
      organizationMemberIds.add(member.profile_id);
    }
    if (page.length < PAGE_SIZE) break;
  }

  for (const memberBatch of chunks(
    [...organizationMemberIds],
    ID_BATCH_SIZE,
  )) {
    const { data, error } = await admin
      .from("swipes")
      .select("swiper_id")
      .eq("target_type", "talent")
      .eq("target_id", talentId)
      .eq("job_id", jobId)
      .eq("direction", "right")
      .in("swiper_id", memberBatch)
      .order("swiper_id", { ascending: true })
      .limit(1);
    if (error) {
      return { recruiterId: null, failed: true };
    }
    const swipe = data?.[0];
    if (swipe) {
      return { recruiterId: swipe.swiper_id, failed: false };
    }
  }

  return { recruiterId: null, failed: false };
}

async function hasTalentRightSwipe(
  talentId: string,
  jobId: string,
): Promise<{ matched: boolean; failed: boolean }> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("swipes")
    .select("id")
    .eq("swiper_id", talentId)
    .eq("target_type", "job")
    .eq("target_id", jobId)
    .eq("job_id", jobId)
    .eq("direction", "right")
    .maybeSingle();
  if (error) {
    return { matched: false, failed: true };
  }
  return { matched: Boolean(data), failed: false };
}

async function createOrFetchConversation(
  db: Awaited<ReturnType<typeof createClient>>,
  recipientId: string,
): Promise<{ conversationId: string | null; status: number | null }> {
  const { data, error } = await db.rpc("start_conversation", {
    p_recipient: recipientId,
  });
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("not authenticated")) {
      return { conversationId: null, status: 401 };
    }
    if (message.includes("not allowed") || message.includes("cannot message yourself")) {
      return { conversationId: null, status: 403 };
    }
    return { conversationId: null, status: 500 };
  }
  return data
    ? { conversationId: data, status: null }
    : { conversationId: null, status: 500 };
}

export async function POST(request: Request) {
  try {
    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not signed in");
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return failure(400, "Invalid JSON body");
    }

    const parsed = swipeSchema.safeParse(body);
    if (!parsed.success) {
      return failure(
        400,
        parsed.error.issues[0]?.message ?? "Invalid swipe body",
      );
    }
    const swipe = parsed.data;
    const jobContextId = getJobContextId(swipe);
    if (!jobContextId) {
      return failure(400, "jobId is required for talent swipes");
    }

    let job: SwipeJob | null = null;
    if (swipe.targetType === "job") {
      const { data, error } = await db
        .from("jobs")
        .select("id, organization_id, status, engagement, compensation")
        .eq("id", swipe.targetId)
        .maybeSingle();
      if (error) {
        return failure(500, "Could not load target");
      }
      if (!data) {
        return failure(404, "Not found");
      }
      job = data;
    } else {
      const { data, error } = await db
        .from("jobs")
        .select("id, organization_id, status, engagement, compensation")
        .eq("id", jobContextId)
        .maybeSingle();
      if (error) {
        return failure(500, "Could not load job");
      }
      if (!data) {
        return failure(404, "Job not found");
      }
      job = data;

      const { data: membership, error: membershipError } = await db
        .from("organization_members")
        .select("profile_id")
        .eq("organization_id", job.organization_id)
        .eq("profile_id", user.id)
        .maybeSingle();
      if (membershipError) {
        return failure(500, "Could not verify organization membership");
      }
      if (!membership) {
        return failure(403, "Not allowed");
      }

      const { data: target, error: targetError } = await db
        .from("profiles")
        .select("id")
        .eq("id", swipe.targetId)
        .maybeSingle();
      if (targetError) {
        return failure(500, "Could not load target");
      }
      if (!target) {
        return failure(404, "Not found");
      }
    }
    if (!job) {
      return failure(500, "Could not load target");
    }

    if (swipe.direction === "left" || swipe.direction === "up") {
      const swipeResult = await upsertSwipe(db, {
        swiper_id: user.id,
        target_type: swipe.targetType,
        target_id: swipe.targetId,
        job_id: jobContextId,
        direction: swipe.direction,
      });
      if (swipeResult.ok === false) {
        return writeFailure(swipeResult, "Could not save swipe");
      }

      if (swipe.direction === "up" && swipe.targetType === "job") {
        const { error } = await db.from("bookmarks").upsert(
          {
            user_id: user.id,
            target_type: "job",
            target_id: swipe.targetId,
          },
          {
            onConflict: "user_id,target_type,target_id",
            ignoreDuplicates: true,
          },
        );
        if (error) {
          return failure(error.code === "42501" ? 403 : 500, "Could not save bookmark");
        }
      }

      if (swipe.direction === "left" && swipe.targetType === "job") {
        const { error } = await db
          .from("bookmarks")
          .delete()
          .eq("user_id", user.id)
          .eq("target_type", "job")
          .eq("target_id", swipe.targetId);
        if (error) {
          return failure(error.code === "42501" ? 403 : 500, "Could not update bookmark");
        }
      }

      return success({ direction: swipe.direction, matched: false });
    }

    if (swipe.targetType === "job") {
      const isInternship = job.engagement === "internship";
      const isCreditLocked =
        !isInternship &&
        (job.engagement === "full_time" || job.compensation === "paid");
      if (isCreditLocked) {
        let currentCredits = 0;
        try {
          const { count, error } = await db
            .from("project_credits")
            .select("*", { count: "exact", head: true })
            .eq("profile_id", user.id)
            .eq("status", "verified");
          if (error) {
            return failure(500, "Could not check eligibility");
          }
          currentCredits = count ?? 0;
        } catch {
          return failure(500, "Could not check eligibility");
        }

        if (currentCredits < REQUIRED_CREDITS) {
          return failure(
            403,
            "Complete 5 verified project credits to apply for full-time or paid jobs.",
            {
              code: "ELIGIBILITY_LOCKED",
              currentCredits,
              requiredCredits: REQUIRED_CREDITS,
            },
          );
        }
      }

      const applicationError = await upsertTalentApplication(
        db,
        jobContextId,
        user.id,
      );
      if (applicationError) {
        return failure(
          applicationError.code === "42501" ? 403 : 500,
          "Could not apply to job",
        );
      }
    } else {
      const applicationResult = await shortlistTalentApplication(
        db,
        jobContextId,
        swipe.targetId,
      );
      if (!applicationResult.ok) {
        return failure(500, "Could not shortlist talent");
      }

      const swipeResult = await upsertSwipe(db, {
        swiper_id: user.id,
        target_type: swipe.targetType,
        target_id: swipe.targetId,
        job_id: jobContextId,
        direction: "right",
      });
      if (swipeResult.ok === false) {
        return writeFailure(swipeResult, "Could not save swipe");
      }

      const talentSwipeResult = applicationResult.talentApplied
        ? { matched: false, failed: false }
        : await hasTalentRightSwipe(swipe.targetId, jobContextId);
      if (talentSwipeResult.failed) {
        return failure(500, "Could not check for a mutual match");
      }
      const matched =
        applicationResult.talentApplied || talentSwipeResult.matched;
      if (!matched) {
        return success({ direction: "right", matched: false });
      }

      const conversation = await createOrFetchConversation(db, swipe.targetId);
      if (!conversation.conversationId) {
        return failure(
          conversation.status ?? 500,
          conversation.status === 403
            ? "Not allowed to start conversation"
            : "Could not start conversation",
        );
      }
      return success({
        direction: "right",
        matched: true,
        conversationId: conversation.conversationId,
      });
    }

    const swipeResult = await upsertSwipe(db, {
      swiper_id: user.id,
      target_type: swipe.targetType,
      target_id: swipe.targetId,
      job_id: jobContextId,
      direction: "right",
    });
    if (swipeResult.ok === false) {
      return writeFailure(swipeResult, "Could not save swipe");
    }
    const application = await db
      .from("job_applications")
      .select("id")
      .eq("job_id", jobContextId)
      .eq("applicant_id", user.id)
      .maybeSingle();
    if (application.error) {
      return failure(500, "Could not check for a mutual match");
    }
    if (!application.data) {
      return success({ direction: "right", matched: false });
    }

    const recruiterSwipe = await findRecruiterRightSwipe(
      job.organization_id,
      user.id,
      jobContextId,
    );
    if (recruiterSwipe.failed) {
      return failure(500, "Could not check for a mutual match");
    }
    if (!recruiterSwipe.recruiterId) {
      return success({ direction: "right", matched: false });
    }

    const conversation = await createOrFetchConversation(
      db,
      recruiterSwipe.recruiterId,
    );
    if (!conversation.conversationId) {
      return failure(
        conversation.status ?? 500,
        conversation.status === 403
          ? "Not allowed to start conversation"
          : "Could not start conversation",
      );
    }
    return success({
      direction: "right",
      matched: true,
      conversationId: conversation.conversationId,
    });
  } catch {
    return failure(500, "Could not save swipe");
  }
}
