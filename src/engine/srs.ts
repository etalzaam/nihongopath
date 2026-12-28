/**
 * Implementasi algoritma SM-2 (SuperMemo 2) untuk Spaced Repetition.
 *
 * Penilaian UI (1-4) dipetakan ke kualitas SM-2 (0-5):
 *   1 Lagi  -> q=1 (gagal; ulang dari awal)
 *   2 Sulit -> q=3
 *   3 Baik  -> q=4
 *   4 Mudah -> q=5
 *
 * Semua fungsi murni dan menerima `now` agar mudah diuji.
 */

export type Grade = 1 | 2 | 3 | 4;

export const GRADE_LABELS: Record<Grade, string> = {
  1: "Lagi",
  2: "Sulit",
  3: "Baik",
  4: "Mudah",
};

export interface SrsState {
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  /** ISO 8601 */
  next_review_at: string;
}

export const DEFAULT_EASE = 2.5;
export const MIN_EASE = 1.3;
/** Kartu yang gagal muncul lagi setelah sekian menit (dalam sesi yang sama). */
export const LAPSE_RELAUNCH_MINUTES = 10;
/** Interval (hari) minimum agar kartu dianggap "Dikuasai". */
export const MASTERED_INTERVAL_DAYS = 21;

const GRADE_TO_QUALITY: Record<Grade, number> = { 1: 1, 2: 3, 3: 4, 4: 5 };
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function newCardState(now: Date = new Date()): SrsState {
  return {
    ease_factor: DEFAULT_EASE,
    interval_days: 0,
    repetitions: 0,
    next_review_at: now.toISOString(),
  };
}

export function updateEase(ease: number, quality: number): number {
  const next = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  return Math.max(MIN_EASE, Math.round(next * 1000) / 1000);
}

/** Hitung state kartu berikutnya setelah dinilai. */
export function review(state: SrsState | null, grade: Grade, now: Date = new Date()): SrsState {
  const prev = state ?? newCardState(now);
  const quality = GRADE_TO_QUALITY[grade];

  // Gagal: reset repetisi, ulang sebentar lagi (interval 0 hari).
  if (quality < 3) {
    return {
      ease_factor: updateEase(prev.ease_factor, quality),
      interval_days: 0,
      repetitions: 0,
      next_review_at: new Date(now.getTime() + LAPSE_RELAUNCH_MINUTES * MINUTE_MS).toISOString(),
    };
  }

  const ease = updateEase(prev.ease_factor, quality);
  let interval: number;
  if (prev.repetitions === 0) interval = 1;
  else if (prev.repetitions === 1) interval = 6;
  else interval = Math.max(prev.interval_days + 1, Math.round(prev.interval_days * ease));

  return {
    ease_factor: ease,
    interval_days: interval,
    repetitions: prev.repetitions + 1,
    next_review_at: new Date(now.getTime() + interval * DAY_MS).toISOString(),
  };
}

/** Selang (ms) sampai review berikutnya untuk grade tertentu. */
export function previewDelayMs(state: SrsState | null, grade: Grade, now: Date = new Date()): number {
  const next = review(state, grade, now);
  return new Date(next.next_review_at).getTime() - now.getTime();
}

export function formatDelay(ms: number): string {
  const minutes = Math.round(ms / MINUTE_MS);
  if (minutes < 60) return `${Math.max(1, minutes)} mnt`;
  const days = Math.round(ms / DAY_MS);
  if (days < 1) return `${Math.round(ms / (60 * MINUTE_MS))} jam`;
  if (days < 30) return `${days} hari`;
  if (days < 365) return `${Math.round(days / 30)} bln`;
  return `${Math.round((days / 365) * 10) / 10} thn`;
}

/** Preview label interval untuk keempat tombol penilaian. */
export function previewIntervals(state: SrsState | null, now: Date = new Date()): Record<Grade, string> {
  const grades: Grade[] = [1, 2, 3, 4];
  const out = {} as Record<Grade, string>;
  for (const g of grades) out[g] = formatDelay(previewDelayMs(state, g, now));
  return out;
}

export type CardStatus = "new" | "due" | "learning" | "mastered";

export function isDue(state: SrsState | null, now: Date = new Date()): boolean {
  if (!state) return false;
  return new Date(state.next_review_at).getTime() <= now.getTime();
}

export function cardStatus(state: SrsState | null, now: Date = new Date()): CardStatus {
  if (!state) return "new";
  if (isDue(state, now)) return "due";
  if (state.interval_days >= MASTERED_INTERVAL_DAYS) return "mastered";
  return "learning";
}
