import { NextRequest, NextResponse } from "next/server";
import { uuidSchema } from "../../_lib/helpers";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { data: null, error: "Invalid project ID" },
        { status: 400 },
      );
    }

    // TODO: Enable project producer contact flow once messaging RLS policies are added.
    // The existing database schema (0001_initial_schema.sql) defines `conversations` and
    // `conversation_members` tables with SELECT policies, but lacks INSERT policies for
    // authenticated users to create conversations.
    return NextResponse.json(
      {
        data: null,
        error: "Direct messaging is not yet supported: conversation creation policies are pending in the database schema.",
      },
      { status: 501 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "An unexpected error occurred while processing contact request" },
      { status: 500 },
    );
  }
}
