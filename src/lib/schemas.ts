import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Kana                                                                */
/* ------------------------------------------------------------------ */

export const KanaItemSchema = z.object({
  id: z.string().min(1),
  romaji: z.string().min(1),
  h: z.string().min(1),
  k: z.string().min(1),
  /** Alternatif romaji yang juga diterima pada kuis (mis. ぢ = "di"). */
  alt: z.array(z.string()).optional(),
});
export type KanaItem = z.infer<typeof KanaItemSchema>;

export const KanaFileSchema = z
  .object({
    gojuon: z.array(KanaItemSchema),
    dakuten: z.array(KanaItemSchema),
    yoon: z.array(KanaItemSchema),
  })
  .superRefine((val, ctx) => {
    const seen = new Set<string>();
    for (const item of [...val.gojuon, ...val.dakuten, ...val.yoon]) {
      if (seen.has(item.id)) {
        ctx.addIssue({ code: "custom", message: `Duplicate kana id: ${item.id}` });
      }
      seen.add(item.id);
    }
  });
export type KanaFile = z.infer<typeof KanaFileSchema>;

/* ------------------------------------------------------------------ */
/* Kanji + Hyougen                                                     */
/* ------------------------------------------------------------------ */

export const LevelSchema = z.enum(["N5", "N4", "N3"]);
export type Level = z.infer<typeof LevelSchema>;

export const HyougenSchema = z.object({
  jp: z.string().min(1),
  reading: z.string().min(1),
  meaning_id: z.string().min(1),
  example_jp: z.string().min(1),
  example_reading: z.string().min(1),
  example_id: z.string().min(1),
});
export type Hyougen = z.infer<typeof HyougenSchema>;

export const KanjiSchema = z.object({
  id: z.string().regex(/^kanji-n[345]-\d{3,}$/),
  level: LevelSchema,
  kanji: z.string().min(1),
  meaning_id: z.string().min(1),
  onyomi: z.array(z.string()),
  kunyomi: z.array(z.string()),
  stroke_count: z.number().int().positive(),
  hyougen: z.array(HyougenSchema).min(1),
});
export type Kanji = z.infer<typeof KanjiSchema>;

export const KanjiFileSchema = z.array(KanjiSchema).superRefine((val, ctx) => {
  const seen = new Set<string>();
  for (const k of val) {
    if (seen.has(k.id)) ctx.addIssue({ code: "custom", message: `Duplicate kanji id: ${k.id}` });
    seen.add(k.id);
  }
});

/* ------------------------------------------------------------------ */
/* Bunpou + Drills                                                     */
/* ------------------------------------------------------------------ */

export const FillBlankDrillSchema = z
  .object({
    type: z.literal("fill_blank"),
    prompt: z.string().min(1),
    options: z.array(z.string().min(1)).min(2),
    answer_index: z.number().int().min(0),
    explanation_id: z.string().min(1),
  })
  .refine((d) => d.answer_index < d.options.length, {
    message: "answer_index di luar jangkauan options",
  });
export type FillBlankDrill = z.infer<typeof FillBlankDrillSchema>;

export const STAR_BLANK = "___";
export const STAR_MARK = "★";

export const StarOrderDrillSchema = z
  .object({
    type: z.literal("star_order"),
    prompt_parts: z.array(z.string().min(1)).min(2),
    fragments: z.array(z.string().min(1)).min(2),
    /** correct_order[slot] = index fragment yang benar untuk slot tsb. */
    correct_order: z.array(z.number().int().min(0)),
    /** Index slot (0-based) yang bertanda ★. */
    star_position_index: z.number().int().min(0),
    explanation_id: z.string().min(1),
  })
  .superRefine((d, ctx) => {
    const slots = d.prompt_parts.filter((p) => p === STAR_BLANK || p === STAR_MARK).length;
    if (slots !== d.fragments.length) {
      ctx.addIssue({ code: "custom", message: `Jumlah slot (${slots}) harus sama dengan jumlah fragments (${d.fragments.length})` });
    }
    if (d.correct_order.length !== d.fragments.length) {
      ctx.addIssue({ code: "custom", message: "correct_order harus sepanjang fragments" });
    }
    const sorted = [...d.correct_order].sort((a, b) => a - b);
    if (!sorted.every((v, i) => v === i)) {
      ctx.addIssue({ code: "custom", message: "correct_order harus permutasi 0..n-1" });
    }
    if (d.star_position_index >= d.fragments.length) {
      ctx.addIssue({ code: "custom", message: "star_position_index di luar jangkauan" });
    } else {
      const starSlots = d.prompt_parts.filter((p) => p === STAR_BLANK || p === STAR_MARK);
      if (starSlots[d.star_position_index] !== STAR_MARK) {
        ctx.addIssue({ code: "custom", message: "star_position_index tidak menunjuk ke slot ★ di prompt_parts" });
      }
    }
  });
export type StarOrderDrill = z.infer<typeof StarOrderDrillSchema>;

export const DrillSchema = z.union([FillBlankDrillSchema, StarOrderDrillSchema]);
export type Drill = z.infer<typeof DrillSchema>;

export const BunpouExampleSchema = z.object({
  jp: z.string().min(1),
  reading: z.string().min(1),
  meaning_id: z.string().min(1),
});

export const BunpouSchema = z.object({
  id: z.string().regex(/^bunpou-n[345]-\d{3,}$/),
  level: LevelSchema,
  pattern: z.string().min(1),
  meaning_id: z.string().min(1),
  connection: z.string().min(1),
  notes_id: z.string(),
  examples: z.array(BunpouExampleSchema).min(1),
  drills: z.array(DrillSchema),
});
export type Bunpou = z.infer<typeof BunpouSchema>;

export const BunpouFileSchema = z.array(BunpouSchema).superRefine((val, ctx) => {
  const seen = new Set<string>();
  for (const b of val) {
    if (seen.has(b.id)) ctx.addIssue({ code: "custom", message: `Duplicate bunpou id: ${b.id}` });
    seen.add(b.id);
  }
});

/* ------------------------------------------------------------------ */
/* Exam CBT                                                            */
/* ------------------------------------------------------------------ */

export const ExamTypeSchema = z.enum(["JFT_BASIC", "JLPT_N5", "JLPT_N4", "JLPT_N3"]);
export type ExamType = z.infer<typeof ExamTypeSchema>;

export const QuestionTypeSchema = z.enum(["multiple_choice", "reading_passage", "audio_choice"]);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const QuestionSchema = z
  .object({
    q_id: z.string().min(1),
    question_type: QuestionTypeSchema,
    instruction: z.string(),
    passage: z.string().nullable(),
    image_url: z.string().nullable(),
    audio_url: z.string().nullable(),
    audio_script: z.string().nullable(),
    prompt: z.string().min(1),
    options: z.array(z.string().min(1)).min(2),
    answer_index: z.number().int().min(0),
    explanation_id: z.string().min(1),
  })
  .superRefine((q, ctx) => {
    if (q.answer_index >= q.options.length) {
      ctx.addIssue({ code: "custom", message: `${q.q_id}: answer_index di luar jangkauan` });
    }
    if (q.question_type === "reading_passage" && !q.passage) {
      ctx.addIssue({ code: "custom", message: `${q.q_id}: reading_passage wajib punya passage` });
    }
    if (q.question_type === "audio_choice" && !q.audio_script) {
      ctx.addIssue({ code: "custom", message: `${q.q_id}: audio_choice wajib punya audio_script (untuk fallback TTS)` });
    }
  });
export type Question = z.infer<typeof QuestionSchema>;

export const SectionSchema = z.object({
  section_id: z.string().min(1),
  name: z.string().min(1),
  time_minutes: z.number().positive(),
  questions: z.array(QuestionSchema).min(1),
});
export type Section = z.infer<typeof SectionSchema>;

export const ExamSchema = z
  .object({
    exam_id: z.string().min(1),
    exam_type: ExamTypeSchema,
    title: z.string().min(1),
    total_time_minutes: z.number().positive(),
    passing_score: z.number().positive(),
    max_score: z.number().positive(),
    sections: z.array(SectionSchema).min(1),
  })
  .superRefine((e, ctx) => {
    const sum = e.sections.reduce((a, s) => a + s.time_minutes, 0);
    if (sum !== e.total_time_minutes) {
      ctx.addIssue({ code: "custom", message: `${e.exam_id}: total waktu sesi (${sum}) != total_time_minutes (${e.total_time_minutes})` });
    }
    const ids = new Set<string>();
    for (const s of e.sections) {
      for (const q of s.questions) {
        if (ids.has(q.q_id)) ctx.addIssue({ code: "custom", message: `${e.exam_id}: duplicate q_id ${q.q_id}` });
        ids.add(q.q_id);
      }
    }
  });
export type Exam = z.infer<typeof ExamSchema>;

/* ------------------------------------------------------------------ */
/* Progress (client/DB)                                                */
/* ------------------------------------------------------------------ */

export const SrsItemTypeSchema = z.enum(["kana", "kanji", "bunpou"]);
export type SrsItemType = z.infer<typeof SrsItemTypeSchema>;
