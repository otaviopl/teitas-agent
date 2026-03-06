import { NextRequest, NextResponse } from "next/server";
import { getJob } from "@/lib/jobs";
import type { JobResponse } from "@/types";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const job = getJob(id);

  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }

  const response: JobResponse = { job };
  return NextResponse.json(response);
}
