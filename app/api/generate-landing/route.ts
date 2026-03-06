import { NextRequest, NextResponse } from "next/server";
import { createJob } from "@/lib/jobs";
import { runClaudeCode } from "@/lib/claude";
import { buildPrompt } from "@/lib/prompt-builder";
import type { LandingRequest, GenerateResponse } from "@/types";

export async function POST(req: NextRequest) {
  let body: LandingRequest;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { projectName, description, targetAudience, objective, cta } = body;

  if (!projectName || !description || !targetAudience || !objective || !cta) {
    return NextResponse.json(
      { error: "All fields are required: projectName, description, targetAudience, objective, cta" },
      { status: 422 }
    );
  }

  // Create the job synchronously so the client gets an ID immediately
  const job = createJob(body);
  console.log(`[generate-landing] Job criado: ${job.id} — projeto: "${body.projectName}"`);

  // Fire-and-forget: run Claude Code in the background.
  // The client polls GET /api/jobs/[id] for updates.
  const prompt = buildPrompt(body);
  console.log(`[generate-landing] Iniciando runClaudeCode para job ${job.id}`);
  runClaudeCode({ jobId: job.id, prompt }).catch((err) => {
    console.error(`[generate-landing] Erro não tratado no job ${job.id}:`, err);
  });

  const response: GenerateResponse = { jobId: job.id };
  return NextResponse.json(response, { status: 202 });
}
