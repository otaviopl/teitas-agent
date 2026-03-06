/**
 * Claude Code CLI executor.
 *
 * Runs: claude -p "<prompt>" --output-format stream-json --verbose
 * inside an isolated copy of template/landing using child_process.spawn.
 *
 * Uses spawn (not exec/shell) to avoid shell-injection vulnerabilities.
 */

import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { appendLog, setError, setResult, updateStatus } from "@/lib/jobs";

export const TEMPLATE_DIR = path.join(process.cwd(), "template", "landing");
export const JOBS_DIR = path.join(process.cwd(), "template", "jobs");

// Timeout after which the Claude process is killed (ms)
const PROCESS_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

interface RunOptions {
  jobId: string;
  prompt: string;
}

/**
 * Creates an isolated copy of the template for a given job.
 * Prevents concurrent jobs from clobbering each other's files.
 */
function createJobWorkdir(jobId: string): string {
  const workdir = path.join(JOBS_DIR, jobId);
  fs.mkdirSync(workdir, { recursive: true });
  fs.cpSync(TEMPLATE_DIR, workdir, { recursive: true, force: true });
  return workdir;
}

/**
 * Executes Claude Code CLI non-interactively and streams logs to the job store.
 * Returns a promise that resolves when the process exits (or times out).
 */
export async function runClaudeCode({ jobId, prompt }: RunOptions): Promise<void> {
  return new Promise((resolve) => {
    updateStatus(jobId, "running");

    // --- Setup workdir ---
    let cwd: string;
    try {
      cwd = createJobWorkdir(jobId);
      appendLog(jobId, `[setup] Workdir criado: ${cwd}`);
    } catch (err) {
      const msg = `Falha ao criar workdir: ${(err as Error).message}`;
      appendLog(jobId, `[error] ${msg}`);
      setError(jobId, msg);
      updateStatus(jobId, "failed");
      return resolve();
    }

    // --- Log prompt summary ---
    appendLog(jobId, `[setup] Prompt enviado ao Claude (${prompt.length} chars):`);
    appendLog(jobId, `[setup] ${prompt.slice(0, 300)}${prompt.length > 300 ? "..." : ""}`);

    const args = [
      "-p", prompt,
      "--output-format", "stream-json",
      "--verbose",
      "--dangerously-skip-permissions",
    ];

    appendLog(jobId, `[spawn] claude ${args.filter((a) => a !== prompt).join(" ")} -p <prompt>`);

    const proc = spawn("claude", args, {
      cwd,
      env: process.env,
      // Do NOT use shell:true — prevents shell injection
    });

    appendLog(jobId, `[spawn] PID: ${proc.pid ?? "desconhecido"}`);

    // --- Timeout guard ---
    const timeoutHandle = setTimeout(() => {
      appendLog(jobId, `[timeout] Processo excedeu ${PROCESS_TIMEOUT_MS / 1000}s — matando...`);
      proc.kill("SIGTERM");
      setTimeout(() => proc.kill("SIGKILL"), 5000);
      setError(jobId, `Timeout: processo excedeu ${PROCESS_TIMEOUT_MS / 1000}s`);
      updateStatus(jobId, "failed");
      resolve();
    }, PROCESS_TIMEOUT_MS);

    // Accumulate the final result text from Claude's output
    let resultBuffer = "";
    let lineBuffer = "";

    proc.stdout.on("data", (chunk: Buffer) => {
      // Buffer chunks into complete lines (stream-json is newline-delimited)
      lineBuffer += chunk.toString();
      const lines = lineBuffer.split("\n");
      lineBuffer = lines.pop() ?? ""; // keep incomplete last line

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(trimmed);
        } catch {
          // Not JSON — Claude printed plain text (e.g. startup errors)
          appendLog(jobId, `[stdout] ${trimmed}`);
          continue;
        }

        const type = parsed.type as string;
        appendLog(jobId, `[event] type=${type}`);

        if (type === "system" && parsed.subtype === "init") {
          appendLog(jobId, `[init] Claude iniciado — model: ${parsed.model ?? "?"}, tools: ${(parsed.tools as string[] | undefined)?.length ?? 0}`);
        }

        if (type === "assistant") {
          const content = (parsed.message as Record<string, unknown>)?.content;
          if (Array.isArray(content)) {
            for (const block of content as Record<string, unknown>[]) {
              if (block.type === "text") {
                appendLog(jobId, `[assistant] ${(block.text as string).slice(0, 200)}`);
              } else if (block.type === "tool_use") {
                const input = JSON.stringify(block.input).slice(0, 150);
                appendLog(jobId, `[tool_use] ${block.name}(${input})`);
              }
            }
          }
        }

        if (type === "tool_result") {
          const content = parsed.content;
          const preview = typeof content === "string"
            ? content.slice(0, 150)
            : JSON.stringify(content).slice(0, 150);
          appendLog(jobId, `[tool_result] ${preview}`);
        }

        if (type === "result") {
          // Log the raw result object so we can debug field names if needed
          appendLog(jobId, `[result:raw] ${JSON.stringify(parsed).slice(0, 400)}`);
          resultBuffer =
            (parsed.result as string) ??
            (parsed.content as string) ??
            (parsed.text as string) ??
            "";
          if (resultBuffer) {
            appendLog(jobId, `[result] ${resultBuffer.slice(0, 300)}`);
          } else {
            appendLog(jobId, `[result] Campo result vazio — veja [result:raw] acima`);
          }
        }

        if (type === "error") {
          appendLog(jobId, `[error:event] ${JSON.stringify(parsed).slice(0, 300)}`);
        }
      }
    });

    proc.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString().trim();
      if (text) appendLog(jobId, `[stderr] ${text}`);
    });

    proc.on("error", (err) => {
      clearTimeout(timeoutHandle);
      const msg = `Falha ao iniciar processo Claude: ${err.message}. 'claude' está instalado e no PATH?`;
      appendLog(jobId, `[error] ${msg}`);
      setError(jobId, msg);
      updateStatus(jobId, "failed");
      resolve();
    });

    proc.on("close", (code, signal) => {
      clearTimeout(timeoutHandle);
      appendLog(jobId, `[close] Processo encerrado — code=${code}, signal=${signal}`);

      if (code === 0) {
        setResult(jobId, resultBuffer || "Landing page gerada com sucesso.");
        updateStatus(jobId, "completed");
        appendLog(jobId, `[done] Arquivos disponíveis em: ${cwd}`);
      } else if (signal) {
        // Already handled by timeout or manual kill
        if (!resultBuffer) {
          setError(jobId, `Processo encerrado via sinal ${signal}`);
          updateStatus(jobId, "failed");
        }
      } else {
        const msg = `Claude Code saiu com código ${code}.`;
        setError(jobId, msg);
        updateStatus(jobId, "failed");
        appendLog(jobId, `[error] ${msg}`);
      }
      resolve();
    });
  });
}
