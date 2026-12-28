import type { ExamType, SrsItemType } from "@/lib/schemas";
import type { SrsState } from "@/engine/srs";

export interface SrsRecord extends SrsState {
  item_type: SrsItemType;
  item_id: string;
  updated_at: string;
}

export interface ExamAttempt {
  id: string;
  exam_id: string;
  exam_type: ExamType;
  section_scores: Record<string, number>;
  total_score: number;
  max_score: number;
  passed: boolean;
  duration_seconds: number;
  completed_at: string;
}

export type NewExamAttempt = Omit<ExamAttempt, "id" | "completed_at">;

export interface KanaStat {
  correct: number;
  wrong: number;
}

/** Abstraksi penyimpanan progres: localStorage (fallback) atau Supabase. */
export interface ProgressRepo {
  readonly mode: "local" | "supabase";
  listSrs(): Promise<SrsRecord[]>;
  upsertSrs(rec: SrsRecord): Promise<void>;
  listAttempts(limit?: number): Promise<ExamAttempt[]>;
  addAttempt(a: NewExamAttempt): Promise<ExamAttempt>;
  /** Tanggal aktivitas (YYYY-MM-DD, lokal) untuk streak. */
  listActivityDates(): Promise<string[]>;
  logActivity(date?: Date): Promise<void>;
}

export const srsKey = (type: SrsItemType, id: string) => `${type}:${id}`;
