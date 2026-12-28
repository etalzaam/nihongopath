import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadKanaStats, LocalRepo, recordKanaResult } from "@/lib/storage/local";

const originalWindow = globalThis.window;

describe("LocalRepo & kana stats resilience (blocked localStorage)", () => {
  beforeEach(() => {
    const blockedStorage = {
      getItem() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
      setItem() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
      removeItem() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    };
    Object.defineProperty(globalThis, "window", {
      value: { localStorage: blockedStorage },
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      Object.defineProperty(globalThis, "window", {
        value: originalWindow,
        configurable: true,
        writable: true,
      });
    }
  });

  it("LocalRepo tetap bisa baca/tulis lewat memory fallback tanpa melempar error", async () => {
    const repo = new LocalRepo();

    await expect(
      repo.upsertSrs({
        item_type: "kanji",
        item_id: "kanji-n5-001",
        ease_factor: 2.5,
        interval_days: 1,
        repetitions: 1,
        next_review_at: "2026-12-28T00:00:00.000Z",
        updated_at: "2026-12-27T00:00:00.000Z",
      }),
    ).resolves.toBeUndefined();

    const srs = await repo.listSrs();
    expect(srs.some((r) => r.item_id === "kanji-n5-001")).toBe(true);

    const attempt = await repo.addAttempt({
      exam_id: "jft-basic-01",
      exam_type: "JFT_BASIC",
      section_scores: { moji_goi: 50 },
      total_score: 200,
      max_score: 250,
      passed: true,
      duration_seconds: 1200,
    });
    const attempts = await repo.listAttempts(10);
    expect(attempts.some((a) => a.id === attempt.id)).toBe(true);

    await expect(repo.logActivity(new Date(2026, 11, 27))).resolves.toBeUndefined();
    const dates = await repo.listActivityDates();
    expect(dates).toContain("2026-12-27");
  });

  it("loadKanaStats & recordKanaResult tetap berfungsi saat localStorage diblokir", () => {
    expect(() => loadKanaStats()).not.toThrow();
    const updated = recordKanaResult("kana-a", true);
    expect(updated["kana-a"].correct).toBeGreaterThanOrEqual(1);
    const reloaded = loadKanaStats();
    expect(reloaded["kana-a"].correct).toBe(updated["kana-a"].correct);
  });
});
