import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { scoreExam, tallyAnswers, type ScoreResult } from "@/engine/examScorer";
import { getExam } from "@/lib/data";
import type { Exam } from "@/lib/schemas";

export type ExamMode = "strict" | "practice";
export type ExamPhase = "idle" | "running" | "finished";

export interface ExamState {
  examId: string | null;
  mode: ExamMode;
  phase: ExamPhase;
  sectionIdx: number;
  qIdx: number;
  answers: Record<string, number>;
  flags: Record<string, boolean>;
  /** Jumlah pemutaran audio per soal (untuk aturan 1x putar pada mode ketat). */
  audioPlays: Record<string, number>;
  startedAt: number;
  finishedAt: number | null;
  /** Epoch ms batas waktu sesi saat ini (hanya mode ketat). */
  sectionDeadline: number | null;
  result: ScoreResult | null;
  saved: boolean;
  /** Pesan singkat (mis. waktu sesi habis). */
  notice: string | null;

  start(exam: Exam, mode: ExamMode): void;
  answer(qId: string, optionIdx: number): void;
  clearAnswer(qId: string): void;
  toggleFlag(qId: string): void;
  goTo(sectionIdx: number, qIdx: number): void;
  setQuestion(qIdx: number): void;
  recordAudioPlay(qId: string): void;
  /** Pindah ke sesi berikutnya; jika sesi terakhir -> submit. Mengembalikan true bila ujian selesai. */
  nextSection(reason?: "timeout" | "manual"): boolean;
  submit(): ScoreResult | null;
  markSaved(): void;
  reset(): void;
}

const initial = {
  examId: null,
  mode: "strict" as ExamMode,
  phase: "idle" as ExamPhase,
  sectionIdx: 0,
  qIdx: 0,
  answers: {},
  flags: {},
  audioPlays: {},
  startedAt: 0,
  finishedAt: null,
  sectionDeadline: null,
  result: null,
  saved: false,
  notice: null,
};

const deadlineFor = (exam: Exam, sectionIdx: number, mode: ExamMode): number | null =>
  mode === "strict" ? Date.now() + exam.sections[sectionIdx].time_minutes * 60_000 : null;

const memoryFallback = new Map<string, string>();

const safeStorage: StateStorage = {
  getItem(name) {
    if (typeof window === "undefined") return null;
    try {
      const v = window.localStorage.getItem(name);
      return v ?? memoryFallback.get(name) ?? null;
    } catch {
      return memoryFallback.get(name) ?? null;
    }
  },
  setItem(name, value) {
    memoryFallback.set(name, value);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Abaikan error storage (mis. iframe sandboxed / kuota penuh)
    }
  },
  removeItem(name) {
    memoryFallback.delete(name);
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      // Abaikan error storage
    }
  },
};

export const useExamStore = create<ExamState>()(
  persist(
    (set, get) => ({
      ...initial,

      start(exam, mode) {
        set({
          ...initial,
          examId: exam.exam_id,
          mode,
          phase: "running",
          startedAt: Date.now(),
          sectionDeadline: deadlineFor(exam, 0, mode),
        });
      },

      answer(qId, optionIdx) {
        if (get().phase !== "running") return;
        set((s) => ({ answers: { ...s.answers, [qId]: optionIdx } }));
      },

      clearAnswer(qId) {
        set((s) => {
          const next = { ...s.answers };
          delete next[qId];
          return { answers: next };
        });
      },

      toggleFlag(qId) {
        set((s) => ({ flags: { ...s.flags, [qId]: !s.flags[qId] } }));
      },

      goTo(sectionIdx, qIdx) {
        const { mode, phase } = get();
        if (phase !== "running") return;
        // Mode ketat: tidak boleh pindah ke sesi lain secara bebas.
        if (mode === "strict" && sectionIdx !== get().sectionIdx) return;
        set({ sectionIdx, qIdx, notice: null });
      },

      setQuestion(qIdx) {
        set({ qIdx, notice: null });
      },

      recordAudioPlay(qId) {
        set((s) => ({ audioPlays: { ...s.audioPlays, [qId]: (s.audioPlays[qId] ?? 0) + 1 } }));
      },

      nextSection(reason = "manual") {
        const s = get();
        const exam = s.examId ? getExam(s.examId) : undefined;
        if (!exam || s.phase !== "running") return false;
        if (s.sectionIdx + 1 >= exam.sections.length) {
          get().submit();
          return true;
        }
        const idx = s.sectionIdx + 1;
        set({
          sectionIdx: idx,
          qIdx: 0,
          sectionDeadline: deadlineFor(exam, idx, s.mode),
          notice: reason === "timeout" ? `Waktu sesi “${exam.sections[s.sectionIdx].name}” habis. Lanjut ke sesi berikutnya.` : null,
        });
        return false;
      },

      submit() {
        const s = get();
        const exam = s.examId ? getExam(s.examId) : undefined;
        if (!exam || s.phase !== "running") return s.result;
        const result = scoreExam(exam.exam_type, tallyAnswers(exam.sections, s.answers));
        set({ phase: "finished", result, finishedAt: Date.now(), sectionDeadline: null, notice: null });
        return result;
      },

      markSaved() {
        set({ saved: true });
      },

      reset() {
        set({ ...initial });
      },
    }),
    {
      name: "jp.examSession.v1",
      storage: createJSONStorage(() => safeStorage),
      skipHydration: true,
      partialize: (s) => ({
        examId: s.examId,
        mode: s.mode,
        phase: s.phase,
        sectionIdx: s.sectionIdx,
        qIdx: s.qIdx,
        answers: s.answers,
        flags: s.flags,
        audioPlays: s.audioPlays,
        startedAt: s.startedAt,
        finishedAt: s.finishedAt,
        sectionDeadline: s.sectionDeadline,
        result: s.result,
        saved: s.saved,
      }),
    },
  ),
);

/** Detik durasi ujian (mulai -> selesai/sekarang). */
export function examDurationSeconds(s: Pick<ExamState, "startedAt" | "finishedAt">): number {
  return Math.max(0, Math.round(((s.finishedAt ?? Date.now()) - s.startedAt) / 1000));
}
