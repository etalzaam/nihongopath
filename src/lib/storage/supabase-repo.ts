import type { SupabaseClient } from "@supabase/supabase-js";
import { toDateKey } from "@/engine/streak";
import type { ExamAttempt, NewExamAttempt, ProgressRepo, SrsRecord } from "./types";

const ATTEMPT_COLUMNS = "id,exam_id,exam_type,section_scores,total_score,max_score,passed,duration_seconds,completed_at";

/** Repo berbasis Supabase (Postgres + RLS). `userId` = auth.uid() sesi aktif. */
export class SupabaseRepo implements ProgressRepo {
  readonly mode = "supabase" as const;

  constructor(
    private readonly db: SupabaseClient,
    private readonly userId: string,
  ) {}

  async listSrs(): Promise<SrsRecord[]> {
    const { data, error } = await this.db
      .from("user_srs_progress")
      .select("item_type,item_id,ease_factor,interval_days,repetitions,next_review_at,updated_at")
      .eq("user_id", this.userId);
    if (error) throw error;
    return (data ?? []) as SrsRecord[];
  }

  async upsertSrs(rec: SrsRecord): Promise<void> {
    const { error } = await this.db.from("user_srs_progress").upsert(
      { ...rec, user_id: this.userId },
      { onConflict: "user_id,item_type,item_id" },
    );
    if (error) throw error;
  }

  async upsertSrsMany(records: SrsRecord[]): Promise<void> {
    if (records.length === 0) return;
    const rows = records.map((rec) => ({ ...rec, user_id: this.userId }));
    const { error } = await this.db
      .from("user_srs_progress")
      .upsert(rows, { onConflict: "user_id,item_type,item_id" });
    if (error) throw error;
  }

  async listAttempts(limit = 50): Promise<ExamAttempt[]> {
    const { data, error } = await this.db
      .from("exam_attempts")
      .select(ATTEMPT_COLUMNS)
      .eq("user_id", this.userId)
      .order("completed_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as ExamAttempt[];
  }

  async addAttempt(a: NewExamAttempt): Promise<ExamAttempt> {
    const { data, error } = await this.db
      .from("exam_attempts")
      .insert({ ...a, user_id: this.userId })
      .select(ATTEMPT_COLUMNS)
      .single();
    if (error) throw error;
    return data as ExamAttempt;
  }

  /** Migrasi riwayat lokal sambil mempertahankan timestamp `completed_at` asli. */
  async insertAttempts(attempts: ExamAttempt[]): Promise<void> {
    if (attempts.length === 0) return;
    const rows = attempts.map((a) => ({
      user_id: this.userId,
      exam_id: a.exam_id,
      exam_type: a.exam_type,
      section_scores: a.section_scores,
      total_score: a.total_score,
      max_score: a.max_score,
      passed: a.passed,
      duration_seconds: a.duration_seconds,
      completed_at: a.completed_at,
    }));
    const { error } = await this.db.from("exam_attempts").insert(rows);
    if (error) throw error;
  }

  async syncProfile(params: {
    daily_streak: number;
    last_study_date: string | null;
    display_name?: string | null;
  }): Promise<void> {
    const payload: Record<string, unknown> = {
      user_id: this.userId,
      daily_streak: params.daily_streak,
      last_study_date: params.last_study_date,
      updated_at: new Date().toISOString(),
    };
    if (params.display_name) {
      payload.display_name = params.display_name;
    }
    const { error } = await this.db.from("user_profiles").upsert(payload, { onConflict: "user_id" });
    if (error) throw error;
  }

  /** Aktivitas diturunkan dari timestamp SRS & ujian (tidak butuh tabel tambahan). */
  async listActivityDates(): Promise<string[]> {
    const [srs, att] = await Promise.all([
      this.db.from("user_srs_progress").select("updated_at").eq("user_id", this.userId).order("updated_at", { ascending: false }).limit(500),
      this.db.from("exam_attempts").select("completed_at").eq("user_id", this.userId).order("completed_at", { ascending: false }).limit(200),
    ]);
    const dates = new Set<string>();
    for (const r of srs.data ?? []) if (r.updated_at) dates.add(toDateKey(new Date(r.updated_at)));
    for (const r of att.data ?? []) if (r.completed_at) dates.add(toDateKey(new Date(r.completed_at)));
    return [...dates];
  }

  async logActivity(): Promise<void> {
    // Tidak perlu: aktivitas terekam lewat updated_at / completed_at.
  }
}
