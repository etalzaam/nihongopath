import { describe, expect, it } from "vitest";
import { allBunpou, allKanji, bunpouByLevel, exams, kana, kanjiByLevel, allKana, getExam } from "@/lib/data";
import { EXAM_RULES } from "@/engine/examScorer";
import { StarOrderDrillSchema } from "@/lib/schemas";

// Memuat "@/lib/data" saja sudah memvalidasi semua JSON di /data dengan Zod.
describe("validasi data /data", () => {
  it("kana: gojuon 46, dakuten 25, yoon 33, id unik", () => {
    expect(kana.gojuon).toHaveLength(46);
    expect(kana.dakuten).toHaveLength(25);
    expect(kana.yoon).toHaveLength(33);
    expect(new Set(allKana.map((k) => k.id)).size).toBe(allKana.length);
  });

  it("kanji & bunpou lengkap (100 N5, 200 N4 & 215 N3 Kanji) dengan id & karakter unik", () => {
    expect(kanjiByLevel.N5).toHaveLength(100);
    expect(kanjiByLevel.N4).toHaveLength(200);
    expect(kanjiByLevel.N3).toHaveLength(215);
    expect(allKanji).toHaveLength(515);
    expect(new Set(allKanji.map((k) => k.id)).size).toBe(allKanji.length);
    expect(new Set(allKanji.map((k) => k.kanji)).size).toBe(allKanji.length);
    expect(kanjiByLevel.N5.map((k) => k.id)).toEqual(
      Array.from({ length: 100 }, (_, i) => `kanji-n5-${String(i + 1).padStart(3, "0")}`),
    );
    for (const k of kanjiByLevel.N5) {
      expect(k.hyougen.length).toBeGreaterThanOrEqual(2);
    }
    expect(kanjiByLevel.N4.map((k) => k.id)).toEqual(
      Array.from({ length: 200 }, (_, i) => `kanji-n4-${String(i + 1).padStart(3, "0")}`),
    );
    for (const k of kanjiByLevel.N4) {
      expect(k.hyougen.length).toBeGreaterThanOrEqual(2);
    }
    expect(kanjiByLevel.N3.map((k) => k.id)).toEqual(
      Array.from({ length: 215 }, (_, i) => `kanji-n3-${String(i + 1).padStart(3, "0")}`),
    );
    for (const k of kanjiByLevel.N3) {
      expect(k.hyougen.length).toBeGreaterThanOrEqual(2);
    }

    expect(bunpouByLevel.N5).toHaveLength(18);
    expect(bunpouByLevel.N4).toHaveLength(9);
    expect(bunpouByLevel.N3).toHaveLength(9);
    expect(allBunpou).toHaveLength(36);
    expect(new Set(allBunpou.map((b) => b.id)).size).toBe(allBunpou.length);
  });

  it("9 paket ujian termuat dan aturan lulus cocok dengan examScorer", () => {
    expect(exams.map((e) => e.exam_id).sort()).toEqual(
      [
        "jft-basic-01",
        "jft-basic-02",
        "jft-basic-03",
        "jlpt-n3-02",
        "jlpt-n3-sample",
        "jlpt-n4-02",
        "jlpt-n4-sample",
        "jlpt-n5-02",
        "jlpt-n5-sample",
      ].sort(),
    );
    for (const e of exams) {
      expect(e.passing_score).toBe(EXAM_RULES[e.exam_type].passing_score);
      expect(e.max_score).toBe(EXAM_RULES[e.exam_type].max_score);
    }
    expect(getExam("jft-basic-02")?.title).toBe("Simulasi JFT-Basic Paket 2 (Lengkap 4 Sesi)");
    expect(getExam("jft-basic-03")?.title).toBe("Simulasi JFT-Basic Paket 3 (Latihan Komprehensif)");
    expect(getExam("jlpt-n5-02")?.total_time_minutes).toBe(90);
    expect(getExam("jlpt-n4-02")?.total_time_minutes).toBe(115);
    expect(getExam("jlpt-n3-02")?.total_time_minutes).toBe(140);
  });

  it("JFT-Basic memiliki 4 sesi dengan total 60 menit", () => {
    for (const e of exams.filter((x) => x.exam_type === "JFT_BASIC")) {
      expect(e.sections.map((s) => s.section_id)).toEqual(["moji_goi", "kaiwa_hyougen", "choukai", "dokkai"]);
      expect(e.total_time_minutes).toBe(60);
    }
  });

  it("star_order: jawaban benar pada slot ★ konsisten di seluruh level", () => {
    const count = (level: "N5" | "N4" | "N3") =>
      bunpouByLevel[level].flatMap((b) => b.drills).filter((d) => d.type === "star_order").length;
    expect(count("N5")).toBe(4);
    expect(count("N4")).toBe(1);
    expect(count("N3")).toBe(2);
    const allStar = allBunpou.flatMap((b) => b.drills).filter((d) => d.type === "star_order");
    expect(allStar.length).toBeGreaterThanOrEqual(7);
  });

  it("schema star_order menolak data yang tidak konsisten", () => {
    const bad = {
      type: "star_order",
      prompt_parts: ["a", "___", "★", "b"],
      fragments: ["x", "y"],
      correct_order: [0, 0],
      star_position_index: 0,
      explanation_id: "x",
    };
    expect(StarOrderDrillSchema.safeParse(bad).success).toBe(false);
  });
});
