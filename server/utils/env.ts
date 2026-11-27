import fs from "fs";
import path from "path";

/**
 * Parses and loads the .env file into process.env.
 * Can be called repeatedly to re-read updated environment variables at runtime.
 */
export function reloadEnv(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) {
    return {};
  }

  const content = fs.readFileSync(envPath, "utf-8");
  const lines = content.split("\n");
  const parsed: Record<string, string> = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();

      // Strip quotes if wrapped in "..." or '...'
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }

      process.env[key] = val;
      parsed[key] = val;
    }
  }

  return parsed;
}

export interface WorkerStatus {
  pid: number;
  startedAt: string;
  lastHeartbeatAt: string;
  mockAi: boolean;
  mode: "MOCK" | "LIVE";
  active: boolean;
  currentJobId?: string | null;
  lastCompletedJobId?: string | null;
}

const WORKER_STATUS_PATH = path.resolve(process.cwd(), "data", "worker_status.json");

/**
 * Writes or updates the worker process status in data/worker_status.json.
 */
export function writeWorkerStatus(status: Partial<WorkerStatus>) {
  try {
    const dataDir = path.resolve(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    let existing: Partial<WorkerStatus> = {};
    if (fs.existsSync(WORKER_STATUS_PATH)) {
      try {
        existing = JSON.parse(fs.readFileSync(WORKER_STATUS_PATH, "utf-8"));
      } catch {}
    }

    const updated: WorkerStatus = {
      pid: status.pid ?? existing.pid ?? process.pid,
      startedAt: status.startedAt ?? existing.startedAt ?? new Date().toISOString(),
      lastHeartbeatAt: new Date().toISOString(),
      mockAi: status.mockAi ?? (process.env.MOCK_AI === "true" || !process.env.GEMINI_API_KEY),
      mode:
        (status.mockAi ?? (process.env.MOCK_AI === "true" || !process.env.GEMINI_API_KEY))
          ? "MOCK"
          : "LIVE",
      active: status.active ?? true,
      currentJobId: status.currentJobId !== undefined ? status.currentJobId : existing.currentJobId,
      lastCompletedJobId:
        status.lastCompletedJobId !== undefined
          ? status.lastCompletedJobId
          : existing.lastCompletedJobId,
    };

    fs.writeFileSync(WORKER_STATUS_PATH, JSON.stringify(updated, null, 2));
  } catch (err) {
    console.error("[Env] Error writing worker status:", err);
  }
}

/**
 * Reads worker status and checks if worker is alive (heartbeat within 15 seconds).
 */
export function getWorkerStatus(): {
  status: WorkerStatus | null;
  isRunning: boolean;
  mode: "MOCK" | "LIVE" | "STOPPED";
} {
  try {
    if (!fs.existsSync(WORKER_STATUS_PATH)) {
      return { status: null, isRunning: false, mode: "STOPPED" };
    }

    const raw = fs.readFileSync(WORKER_STATUS_PATH, "utf-8");
    const status: WorkerStatus = JSON.parse(raw);

    const now = Date.now();
    const lastHeartbeat = new Date(status.lastHeartbeatAt).getTime();
    const isAlive = status.active && now - lastHeartbeat < 15000;

    return {
      status,
      isRunning: isAlive,
      mode: isAlive ? status.mode : "STOPPED",
    };
  } catch {
    return { status: null, isRunning: false, mode: "STOPPED" };
  }
}
