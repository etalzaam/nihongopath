import { toDateKey } from "@/engine/streak";
import { getExam } from "@/lib/data";
import type { ExamAttempt, KanaStat, NewExamAttempt, ProgressRepo, SrsRecord } from "./types";

const K = {
  srs: "jp.srs.v1",
  attempts: "jp.attempts.v1",
  activity: "jp.activity.v1",
  kanaStats: "jp.kanaStats.v1",
};

const memoryStore = new Map<string, string>();

function read<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  if (typeof window !== "undefined") {
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      raw = memoryStore.get(key) ?? null;
    }
  } else {
    return fallback;
  }
  if (raw === null && memoryStore.has(key)) {
    raw = memoryStore.get(key) ?? null;
  }
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  let serialized: string;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return;
  }
  memoryStore.set(key, serialized);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    // Abaikan error storage (mis. iframe sandboxed / kuota penuh); data tetap ada di memoryStore.
  }
}

function uid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export class LocalRepo implements ProgressRepo {
  readonly mode = "local" as const;

  async listSrs(): Promise<SrsRecord[]> {
    return read<SrsRecord[]>(K.srs, []);
  }

  async upsertSrs(rec: SrsRecord): Promise<void> {
    const all = read<SrsRecord[]>(K.srs, []);
    const idx = all.findIndex((r) => r.item_type === rec.item_type && r.item_id === rec.item_id);
    if (idx >= 0) all[idx] = rec;
    else all.push(rec);
    write(K.srs, all);
  }

  async listAttempts(limit = 50): Promise<ExamAttempt[]> {
    const all = read<Partial<ExamAttempt>[]>(K.attempts, []);
    return all
      .filter((a): a is Partial<ExamAttempt> & { id: string; exam_id: string; completed_at: string } =>
        Boolean(a && a.id && a.exam_id && a.completed_at),
      )
      .map((a): ExamAttempt => {
        const exam = getExam(a.exam_id);
        return {
          id: a.id,
          exam_id: a.exam_id,
          exam_type: a.exam_type ?? exam?.exam_type ?? "JFT_BASIC",
          section_scores: a.section_scores ?? {},
          total_score: a.total_score ?? 0,
          max_score: a.max_score ?? exam?.max_score ?? 250,
          passed: Boolean(a.passed),
          duration_seconds: a.duration_seconds ?? 0,
          completed_at: a.completed_at,
        };
      })
      .sort((a, b) => b.completed_at.localeCompare(a.completed_at))
      .slice(0, limit);
  }

  async addAttempt(a: NewExamAttempt): Promise<ExamAttempt> {
    const all = read<ExamAttempt[]>(K.attempts, []);
    const full: ExamAttempt = { ...a, id: uid(), completed_at: new Date().toISOString() };
    all.push(full);
    write(K.attempts, all);
    return full;
  }

  async listActivityDates(): Promise<string[]> {
    return read<string[]>(K.activity, []);
  }

  async logActivity(date: Date = new Date()): Promise<void> {
    const key = toDateKey(date);
    const all = read<string[]>(K.activity, []);
    if (!all.includes(key)) {
      all.push(key);
      write(K.activity, all);
    }
  }
}

/* Statistik akurasi per huruf kana — selalu tersimpan di perangkat. */
export function loadKanaStats(): Record<string, KanaStat> {
  return read<Record<string, KanaStat>>(K.kanaStats, {});
}

export function recordKanaResult(id: string, correct: boolean): Record<string, KanaStat> {
  const stats = loadKanaStats();
  const cur = stats[id] ?? { correct: 0, wrong: 0 };
  if (correct) cur.correct++;
  else cur.wrong++;
  stats[id] = cur;
  write(K.kanaStats, stats);
  return stats;
}
