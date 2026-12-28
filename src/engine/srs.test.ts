import { describe, expect, it } from "vitest";
import {
  cardStatus,
  formatDelay,
  isDue,
  MASTERED_INTERVAL_DAYS,
  MIN_EASE,
  newCardState,
  previewIntervals,
  review,
  type Grade,
  type SrsState,
} from "./srs";

const NOW = new Date("2026-01-10T08:00:00.000Z");
const DAY = 24 * 60 * 60 * 1000;
const daysUntil = (s: SrsState) => (new Date(s.next_review_at).getTime() - NOW.getTime()) / DAY;

describe("SM-2 review", () => {
  it("kartu baru dinilai Baik -> interval 1 hari, repetisi 1, EF tetap 2.5", () => {
    const s = review(null, 3, NOW);
    expect(s.repetitions).toBe(1);
    expect(s.interval_days).toBe(1);
    expect(s.ease_factor).toBe(2.5);
    expect(daysUntil(s)).toBe(1);
  });

  it("urutan interval: 1 -> 6 -> round(6 * EF)", () => {
    const s1 = review(null, 3, NOW);
    const s2 = review(s1, 3, NOW);
    expect(s2.interval_days).toBe(6);
    expect(s2.repetitions).toBe(2);
    const s3 = review(s2, 3, NOW);
    expect(s3.interval_days).toBe(15); // 6 * 2.5
    expect(s3.repetitions).toBe(3);
  });

  it("Mudah menaikkan EF (+0.1), Sulit menurunkan EF (-0.14)", () => {
    expect(review(null, 4, NOW).ease_factor).toBe(2.6);
    expect(review(null, 2, NOW).ease_factor).toBe(2.36);
  });

  it("Lagi mereset repetisi & interval, kartu muncul lagi dalam 10 menit", () => {
    const mature: SrsState = { ease_factor: 2.5, interval_days: 30, repetitions: 5, next_review_at: NOW.toISOString() };
    const s = review(mature, 1, NOW);
    expect(s.repetitions).toBe(0);
    expect(s.interval_days).toBe(0);
    expect(new Date(s.next_review_at).getTime() - NOW.getTime()).toBe(10 * 60 * 1000);
    expect(s.ease_factor).toBeLessThan(2.5);
  });

  it("EF tidak pernah di bawah 1.3", () => {
    let s: SrsState | null = null;
    for (let i = 0; i < 20; i++) s = review(s, 1, NOW);
    expect(s!.ease_factor).toBe(MIN_EASE);
  });

  it("interval selalu bertambah pada jawaban sukses berturut-turut", () => {
    let s: SrsState | null = null;
    let last = 0;
    for (let i = 0; i < 8; i++) {
      s = review(s, 2, NOW); // Sulit: EF turun tapi tetap lulus
      expect(s.interval_days).toBeGreaterThan(last);
      last = s.interval_days;
    }
  });

  it("Mudah menghasilkan interval >= Baik >= Sulit", () => {
    const base: SrsState = { ease_factor: 2.5, interval_days: 6, repetitions: 2, next_review_at: NOW.toISOString() };
    const g = (x: Grade) => review(base, x, NOW).interval_days;
    expect(g(4)).toBeGreaterThanOrEqual(g(3));
    expect(g(3)).toBeGreaterThanOrEqual(g(2));
    expect(g(2)).toBeGreaterThan(g(1));
  });
});

describe("preview & status", () => {
  it("previewIntervals untuk kartu baru", () => {
    expect(previewIntervals(null, NOW)).toEqual({ 1: "10 mnt", 2: "1 hari", 3: "1 hari", 4: "1 hari" });
  });

  it("formatDelay", () => {
    expect(formatDelay(10 * 60 * 1000)).toBe("10 mnt");
    expect(formatDelay(6 * DAY)).toBe("6 hari");
    expect(formatDelay(60 * DAY)).toBe("2 bln");
  });

  it("cardStatus: new, due, learning, mastered", () => {
    expect(cardStatus(null, NOW)).toBe("new");
    const due: SrsState = { ...newCardState(NOW), next_review_at: new Date(NOW.getTime() - 1000).toISOString() };
    expect(isDue(due, NOW)).toBe(true);
    expect(cardStatus(due, NOW)).toBe("due");
    const future = new Date(NOW.getTime() + DAY).toISOString();
    expect(cardStatus({ ...due, next_review_at: future, interval_days: 6 }, NOW)).toBe("learning");
    expect(cardStatus({ ...due, next_review_at: future, interval_days: MASTERED_INTERVAL_DAYS }, NOW)).toBe("mastered");
  });
});
