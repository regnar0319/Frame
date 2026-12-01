import { notFound, redirect } from "next/navigation";
import { z } from "zod";

type PageProps = {
  params: Promise<{ id: string }>;
};

const jobIdSchema = z.string().uuid();

export default async function ApplyPage({ params }: PageProps) {
  const { id } = await params;
  const validation = jobIdSchema.safeParse(id);

  if (!validation.success) {
    notFound();
  }

  redirect(`/opportunities/${validation.data}`);
}
