import kanaJson from "../../data/kana/kana.json";
import kanjiN5 from "../../data/kanji/n5.json";
import kanjiN4 from "../../data/kanji/n4.json";
import kanjiN3 from "../../data/kanji/n3.json";
import bunpouN5 from "../../data/bunpou/n5.json";
import bunpouN4 from "../../data/bunpou/n4.json";
import bunpouN3 from "../../data/bunpou/n3.json";
import jftPaket1 from "../../data/exams/jft_paket_1.json";
import jftPaket2 from "../../data/exams/jft_paket_2.json";
import jftPaket3 from "../../data/exams/jft_paket_3.json";
import jlptN5 from "../../data/exams/jlpt_n5_1.json";
import jlptN5_2 from "../../data/exams/jlpt_n5_2.json";
import jlptN4 from "../../data/exams/jlpt_n4_1.json";
import jlptN4_2 from "../../data/exams/jlpt_n4_2.json";
import jlptN3 from "../../data/exams/jlpt_n3_1.json";
import jlptN3_2 from "../../data/exams/jlpt_n3_2.json";

import {
  BunpouFileSchema,
  ExamSchema,
  KanaFileSchema,
  KanjiFileSchema,
  type Bunpou,
  type Exam,
  type KanaFile,
  type KanaItem,
  type Kanji,
  type Level,
} from "./schemas";

/**
 * Semua JSON di /data divalidasi dengan Zod saat modul dimuat, sehingga
 * konten yang salah format langsung gagal dengan pesan yang jelas.
 */
export const kana: KanaFile = KanaFileSchema.parse(kanaJson);

export const kanjiByLevel: Record<Level, Kanji[]> = {
  N5: KanjiFileSchema.parse(kanjiN5),
  N4: KanjiFileSchema.parse(kanjiN4),
  N3: KanjiFileSchema.parse(kanjiN3),
};

export const bunpouByLevel: Record<Level, Bunpou[]> = {
  N5: BunpouFileSchema.parse(bunpouN5),
  N4: BunpouFileSchema.parse(bunpouN4),
  N3: BunpouFileSchema.parse(bunpouN3),
};

export const exams: Exam[] = [
  jftPaket1,
  jftPaket2,
  jftPaket3,
  jlptN5,
  jlptN5_2,
  jlptN4,
  jlptN4_2,
  jlptN3,
  jlptN3_2,
].map((e) => ExamSchema.parse(e));

export const LEVELS: Level[] = ["N5", "N4", "N3"];

export const allKanji: Kanji[] = LEVELS.flatMap((l) => kanjiByLevel[l]);
export const allBunpou: Bunpou[] = LEVELS.flatMap((l) => bunpouByLevel[l]);
export const allKana: KanaItem[] = [...kana.gojuon, ...kana.dakuten, ...kana.yoon];

export function getExam(examId: string): Exam | undefined {
  return exams.find((e) => e.exam_id === examId);
}

export function getKanjiById(id: string): Kanji | undefined {
  return allKanji.find((k) => k.id === id);
}

export function getKanaById(id: string): KanaItem | undefined {
  return allKana.find((k) => k.id === id);
}
