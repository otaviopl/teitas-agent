"use client";

import { useState, useEffect, useRef } from "react";
import type { LandingRequest, Job, JobStatus } from "@/types";

const INITIAL_FORM: LandingRequest = {
  projectName: "",
  description: "",
  targetAudience: "",
  objective: "",
  cta: "",
};

const POLL_INTERVAL_MS = 2000;

function StatusBadge({ status }: { status: JobStatus }) {
  const styles: Record<JobStatus, string> = {
    pending: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
    running: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    completed: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    failed: "bg-red-500/20 text-red-300 border-red-500/30",
  };
  const labels: Record<JobStatus, string> = {
    pending: "Aguardando",
    running: "Gerando...",
    completed: "Concluído",
    failed: "Falhou",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status]}`}
    >
      {status === "running" && (
        <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
      )}
      {labels[status]}
    </span>
  );
}

export default function Home() {
  const [form, setForm] = useState<LandingRequest>(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState<string | null>(null);
  const logsEndRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [job?.logs]);

  // Polling for job status
  useEffect(() => {
    if (!jobId) return;

    const poll = async () => {
      try {
        const res = await fetch(`/api/jobs/${jobId}`);
        if (!res.ok) return;
        const data = await res.json();
        setJob(data.job);

        if (
          data.job.status === "completed" ||
          data.job.status === "failed"
        ) {
          if (pollingRef.current) clearInterval(pollingRef.current);
          setLoading(false);
        }
      } catch {
        // Network error — keep polling
      }
    };

    poll();
    pollingRef.current = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [jobId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setJob(null);
    setJobId(null);
    setLoading(true);

    try {
      const res = await fetch("/api/generate-landing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Erro ao iniciar geração");
      }

      const data = await res.json();
      setJobId(data.jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro desconhecido");
      setLoading(false);
    }
  };

  const isTerminal = job?.status === "completed" || job?.status === "failed";

  return (
    <main className="min-h-screen flex flex-col items-center py-12 px-4">
      <div className="w-full max-w-2xl space-y-8">
        {/* Header */}
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Landing Gen</h1>
          <p className="text-sm text-zinc-400">
            Descreva a landing page e o Claude Code vai gerá-la automaticamente.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field
            label="Nome do projeto"
            placeholder="Ex: Clínica Sorria Mais"
            value={form.projectName}
            onChange={(v) => setForm({ ...form, projectName: v })}
            required
          />
          <Field
            label="Descrição da landing page"
            placeholder="Ex: Landing page moderna para clínica odontológica, com foco em implantes dentários..."
            value={form.description}
            onChange={(v) => setForm({ ...form, description: v })}
            multiline
            required
          />
          <Field
            label="Público-alvo"
            placeholder="Ex: Adultos entre 30–55 anos que buscam tratamentos estéticos dentários"
            value={form.targetAudience}
            onChange={(v) => setForm({ ...form, targetAudience: v })}
            required
          />
          <Field
            label="Objetivo principal"
            placeholder="Ex: Gerar leads qualificados para consulta de avaliação gratuita"
            value={form.objective}
            onChange={(v) => setForm({ ...form, objective: v })}
            required
          />
          <Field
            label="CTA principal"
            placeholder="Ex: Agende sua avaliação gratuita pelo WhatsApp"
            value={form.cta}
            onChange={(v) => setForm({ ...form, cta: v })}
            required
          />

          {error && (
            <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm transition-colors"
          >
            {loading ? "Gerando landing page..." : "Gerar landing page"}
          </button>
        </form>

        {/* Job status */}
        {job && (
          <div className="space-y-4 border border-zinc-800 rounded-xl p-5 bg-zinc-900/50">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-zinc-300">
                Job <span className="font-mono text-xs text-zinc-500">{job.id.slice(0, 8)}</span>
              </span>
              <StatusBadge status={job.status} />
            </div>

            {/* Logs */}
            <div>
              <p className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">Logs</p>
              <div className="bg-zinc-950 rounded-lg p-3 h-56 overflow-y-auto font-mono text-xs text-zinc-300 space-y-0.5 border border-zinc-800">
                {job.logs.length === 0 ? (
                  <p className="text-zinc-600 italic">Aguardando logs...</p>
                ) : (
                  job.logs.map((line, i) => (
                    <p key={i} className="leading-5 break-all whitespace-pre-wrap">
                      {line}
                    </p>
                  ))
                )}
                <div ref={logsEndRef} />
              </div>
            </div>

            {/* Result */}
            {isTerminal && (
              <div>
                <p className="text-xs text-zinc-500 mb-2 uppercase tracking-wider">
                  {job.status === "completed" ? "Resultado" : "Erro"}
                </p>
                <div
                  className={`rounded-lg p-3 text-sm border ${
                    job.status === "completed"
                      ? "bg-emerald-950/40 border-emerald-800/40 text-emerald-200"
                      : "bg-red-950/40 border-red-800/40 text-red-200"
                  }`}
                >
                  <p className="whitespace-pre-wrap">
                    {job.status === "completed"
                      ? job.result ?? "Concluído sem output de resultado."
                      : job.error ?? "Erro desconhecido."}
                  </p>
                </div>
                {job.status === "completed" && (
                  <p className="mt-2 text-xs text-zinc-500">
                    Arquivos gerados em{" "}
                    <code className="text-zinc-400">template/landing/</code> dentro do
                    projeto.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

// ─── Small reusable field component ────────────────────────────────────────────

interface FieldProps {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  required?: boolean;
}

function Field({ label, placeholder, value, onChange, multiline, required }: FieldProps) {
  const base =
    "w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/60 focus:border-indigo-500/60 transition-colors";

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-zinc-300">
        {label}
        {required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {multiline ? (
        <textarea
          className={`${base} resize-none h-24`}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
        />
      ) : (
        <input
          type="text"
          className={base}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required={required}
        />
      )}
    </div>
  );
}
