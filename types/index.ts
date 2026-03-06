export interface LandingRequest {
  projectName: string;
  description: string;
  targetAudience: string;
  objective: string;
  cta: string;
}

export type JobStatus = "pending" | "running" | "completed" | "failed";

export interface Job {
  id: string;
  status: JobStatus;
  logs: string[];
  result: string | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
  request: LandingRequest;
}

export interface GenerateResponse {
  jobId: string;
}

export interface JobResponse {
  job: Job;
}
