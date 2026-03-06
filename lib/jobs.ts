/**
 * In-memory job store.
 * For production, replace with a database (Redis, Postgres, etc.).
 * The Map survives across API requests within the same Next.js server process.
 */

import type { Job, JobStatus, LandingRequest } from "@/types";
import { v4 as uuidv4 } from "uuid";

// Module-level singleton — persists for the lifetime of the Node.js process
const jobs = new Map<string, Job>();

export function createJob(request: LandingRequest): Job {
  const job: Job = {
    id: uuidv4(),
    status: "pending",
    logs: [],
    result: null,
    error: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
    request,
  };
  jobs.set(job.id, job);
  return job;
}

export function getJob(id: string): Job | undefined {
  return jobs.get(id);
}

export function appendLog(id: string, line: string): void {
  const job = jobs.get(id);
  if (!job) return;
  job.logs.push(line);
}

export function updateStatus(id: string, status: JobStatus): void {
  const job = jobs.get(id);
  if (!job) return;
  job.status = status;
  if (status === "completed" || status === "failed") {
    job.completedAt = new Date().toISOString();
  }
}

export function setResult(id: string, result: string): void {
  const job = jobs.get(id);
  if (!job) return;
  job.result = result;
}

export function setError(id: string, error: string): void {
  const job = jobs.get(id);
  if (!job) return;
  job.error = error;
}
