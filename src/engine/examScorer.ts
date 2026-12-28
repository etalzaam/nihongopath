/**
 * Perhitungan skor & status lulus simulasi JFT-Basic dan JLPT N5/N4/N3.
 *
 * Catatan: ujian asli memakai skor skala (equating/IRT). Simulator ini memakai
 * estimasi proporsional: skor bagian = (jawaban benar / jumlah soal) x skor
 * maksimum bagian tersebut. Soal yang tidak dijawab dihitung salah.
 *
 * Aturan lulus (sesuai PRD):
 *  - JFT-Basic : total >= 200 dari 250 (4 sesi, bobot sama @62.5).
 *  - JLPT N5   : total >= 80/180; (Gengo Chishiki + Dokkai) >= 38/120 DAN Choukai >= 19/60.
 *  - JLPT N4   : total >= 90/180; (Gengo Chishiki + Dokkai) >= 38/120 DAN Choukai >= 19/60.
 *  - JLPT N3   : total >= 95/180; Gengo Chishiki >= 19/60, Dokkai >= 19/60, Choukai >= 19/60.
 */
import type { ExamType } from "@/lib/schemas";

export interface SectionTally {
  section_id: string;
  correct: number;
  total: number;
}

export interface GroupRule {
  key: string;
  label: string;
  /** section_id yang dipoolkan ke dalam kelompok penilaian ini. */
  sections: string[];
  max: number;
  /** Batas minimum kelompok (null = tidak ada). */
  min: number | null;
}

export interface ExamRule {
  exam_type: ExamType;
  label: string;
  max_score: number;
  passing_score: number;
  groups: GroupRule[];
}

export const EXAM_RULES: Record<ExamType, ExamRule> = {
  JFT_BASIC: {
    exam_type: "JFT_BASIC",
    label: "JFT-Basic",
    max_score: 250,
    passing_score: 200,
    groups: [
      { key: "moji_goi", label: "Moji-Goi", sections: ["moji_goi"], max: 62.5, min: null },
      { key: "kaiwa_hyougen", label: "Kaiwa-Hyougen", sections: ["kaiwa_hyougen"], max: 62.5, min: null },
      { key: "choukai", label: "Choukai", sections: ["choukai"], max: 62.5, min: null },
      { key: "dokkai", label: "Dokkai", sections: ["dokkai"], max: 62.5, min: null },
    ],
  },
  JLPT_N5: {
    exam_type: "JLPT_N5",
    label: "JLPT N5",
    max_score: 180,
    passing_score: 80,
    groups: [
      { key: "gengo_dokkai", label: "Gengo Chishiki + Dokkai", sections: ["moji_goi", "dokkai"], max: 120, min: 38 },
      { key: "choukai", label: "Choukai", sections: ["choukai"], max: 60, min: 19 },
    ],
  },
  JLPT_N4: {
    exam_type: "JLPT_N4",
    label: "JLPT N4",
    max_score: 180,
    passing_score: 90,
    groups: [
      { key: "gengo_dokkai", label: "Gengo Chishiki + Dokkai", sections: ["moji_goi", "dokkai"], max: 120, min: 38 },
      { key: "choukai", label: "Choukai", sections: ["choukai"], max: 60, min: 19 },
    ],
  },
  JLPT_N3: {
    exam_type: "JLPT_N3",
    label: "JLPT N3",
    max_score: 180,
    passing_score: 95,
    groups: [
      { key: "gengo_chishiki", label: "Gengo Chishiki", sections: ["moji_goi"], max: 60, min: 19 },
      { key: "dokkai", label: "Dokkai", sections: ["dokkai"], max: 60, min: 19 },
      { key: "choukai", label: "Choukai", sections: ["choukai"], max: 60, min: 19 },
    ],
  },
};

export interface GroupResult {
  key: string;
  label: string;
  score: number;
  max: number;
  min: number | null;
  passed: boolean;
  correct: number;
  total: number;
}

export interface ScoreResult {
  exam_type: ExamType;
  /** Skor per section_id (format kolom `section_scores` di DB). */
  section_scores: Record<string, number>;
  groups: GroupResult[];
  total_score: number;
  max_score: number;
  passing_score: number;
  total_passed: boolean;
  passed: boolean;
  /** Alasan tidak lulus (kosong jika lulus). */
  failure_reasons: string[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function scoreExam(examType: ExamType, tallies: SectionTally[]): ScoreResult {
  const rule = EXAM_RULES[examType];
  const known = new Set(rule.groups.flatMap((g) => g.sections));
  for (const t of tallies) {
    if (!known.has(t.section_id)) {
      throw new Error(`Section "${t.section_id}" tidak dikenali untuk ujian ${examType}`);
    }
  }

  const section_scores: Record<string, number> = {};
  const groups: GroupResult[] = [];
  let totalRaw = 0;

  for (const g of rule.groups) {
    const members = tallies.filter((t) => g.sections.includes(t.section_id));
    const correct = members.reduce((a, t) => a + t.correct, 0);
    const total = members.reduce((a, t) => a + t.total, 0);
    const rawScore = total > 0 ? (correct / total) * g.max : 0;
    totalRaw += rawScore;

    // Alokasikan skor kelompok ke tiap section secara proporsional jumlah soal.
    for (const m of members) {
      section_scores[m.section_id] = total > 0 ? round1((m.total / total) * rawScore) : 0;
    }

    const score = round1(rawScore);
    groups.push({
      key: g.key,
      label: g.label,
      score,
      max: g.max,
      min: g.min,
      passed: g.min === null ? true : rawScore >= g.min,
      correct,
      total,
    });
  }

  const total_score = Math.round(totalRaw);
  const total_passed = total_score >= rule.passing_score;
  const failure_reasons: string[] = [];
  if (!total_passed) {
    failure_reasons.push(`Skor total ${total_score} di bawah batas lulus ${rule.passing_score}/${rule.max_score}.`);
  }
  for (const g of groups) {
    if (!g.passed) {
      failure_reasons.push(`${g.label}: ${g.score} di bawah batas minimum ${g.min}/${g.max}.`);
    }
  }

  return {
    exam_type: examType,
    section_scores,
    groups,
    total_score,
    max_score: rule.max_score,
    passing_score: rule.passing_score,
    total_passed,
    passed: failure_reasons.length === 0,
    failure_reasons,
  };
}

/** Hitung jumlah benar per section dari peta jawaban (q_id -> index). */
export function tallyAnswers(
  sections: { section_id: string; questions: { q_id: string; answer_index: number }[] }[],
  answers: Record<string, number | undefined>,
): SectionTally[] {
  return sections.map((s) => ({
    section_id: s.section_id,
    total: s.questions.length,
    correct: s.questions.filter((q) => answers[q.q_id] === q.answer_index).length,
  }));
}
