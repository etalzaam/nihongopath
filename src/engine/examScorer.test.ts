import { describe, expect, it } from "vitest";
import { scoreExam, tallyAnswers, type SectionTally } from "./examScorer";

const t = (section_id: string, correct: number, total: number): SectionTally => ({ section_id, correct, total });

describe("JFT-Basic", () => {
  it("semua benar -> 250, lulus", () => {
    const r = scoreExam("JFT_BASIC", [t("moji_goi", 10, 10), t("kaiwa_hyougen", 10, 10), t("choukai", 10, 10), t("dokkai", 10, 10)]);
    expect(r.total_score).toBe(250);
    expect(r.passed).toBe(true);
  });

  it("tepat 80% (200/250) -> lulus", () => {
    const r = scoreExam("JFT_BASIC", [t("moji_goi", 8, 10), t("kaiwa_hyougen", 8, 10), t("choukai", 8, 10), t("dokkai", 8, 10)]);
    expect(r.total_score).toBe(200);
    expect(r.passed).toBe(true);
  });

  it("79% (di bawah 200) -> tidak lulus", () => {
    const r = scoreExam("JFT_BASIC", [t("moji_goi", 79, 100), t("kaiwa_hyougen", 79, 100), t("choukai", 79, 100), t("dokkai", 79, 100)]);
    expect(r.total_score).toBe(198);
    expect(r.passed).toBe(false);
    expect(r.failure_reasons[0]).toMatch(/200\/250/);
  });

  it("section_scores memakai key section_id & berjumlah ~ total", () => {
    const r = scoreExam("JFT_BASIC", [t("moji_goi", 5, 10), t("kaiwa_hyougen", 10, 10), t("choukai", 0, 10), t("dokkai", 10, 10)]);
    expect(r.section_scores).toEqual({ moji_goi: 31.3, kaiwa_hyougen: 62.5, choukai: 0, dokkai: 62.5 });
  });
});

describe("JLPT N5 & N4", () => {
  it("N5: lulus saat total >= 80 dan semua batas minimum terpenuhi", () => {
    // gengo+dokkai 50% = 60, choukai 50% = 30 -> 90
    const r = scoreExam("JLPT_N5", [t("moji_goi", 5, 10), t("dokkai", 5, 10), t("choukai", 5, 10)]);
    expect(r.total_score).toBe(90);
    expect(r.passed).toBe(true);
  });

  it("EDGE: total tinggi tetapi Choukai di bawah 19 -> tidak lulus", () => {
    // gengo+dokkai 100% = 120, choukai 0 -> total 120 (>= 80)
    const r = scoreExam("JLPT_N5", [t("moji_goi", 10, 10), t("dokkai", 10, 10), t("choukai", 0, 10)]);
    expect(r.total_score).toBe(120);
    expect(r.total_passed).toBe(true);
    expect(r.passed).toBe(false);
    expect(r.groups.find((g) => g.key === "choukai")!.passed).toBe(false);
    expect(r.failure_reasons.join(" ")).toMatch(/Choukai/);
  });

  it("EDGE: Gengo+Dokkai di bawah 38 meski Choukai sempurna -> tidak lulus", () => {
    // gengo+dokkai 30% = 36 (< 38), choukai 100% = 60 -> total 96 (>= 90)
    const r = scoreExam("JLPT_N4", [t("moji_goi", 30, 100), t("dokkai", 0, 100), t("choukai", 10, 10)]);
    expect(r.groups[0].score).toBe(18);
    const r2 = scoreExam("JLPT_N4", [t("moji_goi", 3, 10), t("dokkai", 3, 10), t("choukai", 10, 10)]);
    expect(r2.groups[0].score).toBe(36);
    expect(r2.total_score).toBe(96);
    expect(r2.total_passed).toBe(true);
    expect(r2.passed).toBe(false);
  });

  it("batas minimum tepat (38 dan 19) dianggap lulus", () => {
    // 38/120 = 31.666..%, 19/60 = 31.666..%
    const r = scoreExam("JLPT_N5", [t("moji_goi", 38, 120), t("choukai", 19, 60)]);
    expect(r.groups.every((g) => g.passed)).toBe(true);
    expect(r.total_score).toBe(57);
    expect(r.passed).toBe(false); // total 57 < 80
  });

  it("N4: passing total 90 (bukan 80)", () => {
    // gengo+dokkai 60% = 72, choukai 30% = 18 -> choukai < 19 gagal; ganti: 65% = 78, 25 -> 
    const r = scoreExam("JLPT_N4", [t("moji_goi", 65, 100), t("choukai", 35, 100)]); // 78 + 21 = 99
    expect(r.total_score).toBe(99);
    expect(r.passed).toBe(true);
    const r2 = scoreExam("JLPT_N4", [t("moji_goi", 50, 100), t("choukai", 50, 100)]); // 60 + 30 = 90
    expect(r2.total_score).toBe(90);
    expect(r2.passed).toBe(true);
    const r3 = scoreExam("JLPT_N4", [t("moji_goi", 49, 100), t("choukai", 50, 100)]); // 58.8+30 = 88.8 -> 89
    expect(r3.total_score).toBe(89);
    expect(r3.passed).toBe(false);
  });

  it("section digabung memakai proporsi jumlah soal & dialokasikan ke section_scores", () => {
    const r = scoreExam("JLPT_N5", [t("moji_goi", 10, 10), t("dokkai", 0, 30), t("choukai", 10, 10)]);
    // pooled 10/40 = 25% -> 30 poin; alokasi: moji_goi 7.5, dokkai 22.5
    expect(r.groups[0].score).toBe(30);
    expect(r.section_scores.moji_goi).toBe(7.5);
    expect(r.section_scores.dokkai).toBe(22.5);
  });
});

describe("JLPT N3", () => {
  it("lulus: total >= 95 dan tiap bagian >= 19", () => {
    const r = scoreExam("JLPT_N3", [t("moji_goi", 6, 10), t("dokkai", 6, 10), t("choukai", 6, 10)]); // 36*3=108
    expect(r.total_score).toBe(108);
    expect(r.passed).toBe(true);
  });

  it("EDGE: total 120 tetapi satu bagian < 19 -> tidak lulus", () => {
    const r = scoreExam("JLPT_N3", [t("moji_goi", 10, 10), t("dokkai", 10, 10), t("choukai", 0, 10)]);
    expect(r.total_score).toBe(120);
    expect(r.passed).toBe(false);
    const r2 = scoreExam("JLPT_N3", [t("moji_goi", 0, 10), t("dokkai", 10, 10), t("choukai", 10, 10)]);
    expect(r2.passed).toBe(false);
    expect(r2.failure_reasons.some((x) => x.includes("Gengo Chishiki"))).toBe(true);
  });

  it("total 94 tidak lulus meski semua bagian di atas minimum", () => {
    // 31.33.. per bagian -> 94
    const r = scoreExam("JLPT_N3", [t("moji_goi", 47, 90), t("dokkai", 47, 90), t("choukai", 47, 90)]);
    expect(r.total_score).toBe(94);
    expect(r.groups.every((g) => g.passed)).toBe(true);
    expect(r.passed).toBe(false);
  });
});

describe("util", () => {
  it("section tak dikenal melempar error", () => {
    expect(() => scoreExam("JLPT_N3", [t("kaiwa_hyougen", 1, 1)])).toThrow();
  });

  it("tanpa soal = skor 0 (tanpa NaN)", () => {
    const r = scoreExam("JLPT_N5", []);
    expect(r.total_score).toBe(0);
    expect(r.passed).toBe(false);
  });

  it("tallyAnswers: soal tak dijawab dihitung salah", () => {
    const tally = tallyAnswers(
      [{ section_id: "moji_goi", questions: [{ q_id: "a", answer_index: 1 }, { q_id: "b", answer_index: 0 }, { q_id: "c", answer_index: 2 }] }],
      { a: 1, b: 3 },
    );
    expect(tally).toEqual([{ section_id: "moji_goi", total: 3, correct: 1 }]);
  });
});
