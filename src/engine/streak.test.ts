import { describe, expect, it } from "vitest";
import { computeStreak, toDateKey } from "./streak";

const today = new Date(2026, 0, 10, 12, 0, 0);

describe("computeStreak", () => {
  it("0 jika tidak ada aktivitas", () => {
    expect(computeStreak([], today)).toBe(0);
  });
  it("menghitung hari beruntun berakhir hari ini", () => {
    expect(computeStreak(["2026-01-10", "2026-01-09", "2026-01-08", "2026-01-05"], today)).toBe(3);
  });
  it("streak tetap hidup jika terakhir belajar kemarin", () => {
    expect(computeStreak(["2026-01-09", "2026-01-08"], today)).toBe(2);
  });
  it("putus jika terakhir belajar 2 hari lalu", () => {
    expect(computeStreak(["2026-01-08"], today)).toBe(0);
  });
  it("lintas bulan", () => {
    expect(computeStreak(["2026-01-01", "2025-12-31", "2025-12-30"], new Date(2026, 0, 1))).toBe(3);
  });
  it("toDateKey", () => {
    expect(toDateKey(new Date(2026, 2, 5))).toBe("2026-03-05");
  });
});
