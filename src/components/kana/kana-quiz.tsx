"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import { allKana, kana } from "@/lib/data";
import type { KanaItem } from "@/lib/schemas";
import { recordKanaResult } from "@/lib/storage/local";
import type { KanaStat } from "@/lib/storage/types";
import { speak } from "@/lib/speech";
import { cn, pct, shuffle } from "@/lib/utils";
import { useProgress } from "@/components/progress-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";

type Script = "h" | "k" | "mix";
type GroupKey = "gojuon" | "dakuten" | "yoon";
type Mode = "choice" | "typing";

interface Question {
  item: KanaItem;
  script: "h" | "k";
  options: string[];
}

interface Answer {
  item: KanaItem;
  script: "h" | "k";
  given: string;
  correct: boolean;
}

/** Hindari romaji ganda (ぢ/づ) di pool kuis. */
function dedupeByRomaji(items: KanaItem[]): KanaItem[] {
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(i.romaji) ? false : (seen.add(i.romaji), true)));
}

const norm = (s: string) => s.trim().toLowerCase();

export function isCorrectRomaji(item: KanaItem, input: string): boolean {
  const v = norm(input);
  return v === item.romaji || (item.alt ?? []).includes(v);
}

export function KanaQuiz({ onStats }: { onStats: (s: Record<string, KanaStat>) => void }) {
  const { gradeCard } = useProgress();
  const [script, setScript] = React.useState<Script>("h");
  const [groups, setGroups] = React.useState<GroupKey[]>(["gojuon"]);
  const [mode, setMode] = React.useState<Mode>("choice");
  const [count, setCount] = React.useState(10);

  const [questions, setQuestions] = React.useState<Question[] | null>(null);
  const [idx, setIdx] = React.useState(0);
  const [answers, setAnswers] = React.useState<Answer[]>([]);
  const [feedback, setFeedback] = React.useState<null | { correct: boolean; given: string }>(null);
  const [typed, setTyped] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const start = () => {
    const pool = dedupeByRomaji(groups.flatMap((g) => kana[g]));
    const picked = shuffle(pool).slice(0, Math.min(count, pool.length));
    const allRomaji = dedupeByRomaji(allKana).map((k) => k.romaji);
    const qs: Question[] = picked.map((item) => {
      const sc = script === "mix" ? (Math.random() < 0.5 ? "h" : "k") : script;
      // Distraktor dari kelompok yang sama bila memungkinkan.
      const distractPool = pool.map((p) => p.romaji).filter((r) => r !== item.romaji);
      const fallback = allRomaji.filter((r) => r !== item.romaji);
      const distractors = [...new Set([...shuffle(distractPool), ...shuffle(fallback)])].slice(0, 3); // utamakan kelompok yang sama
      return { item, script: sc, options: shuffle([item.romaji, ...distractors]) };
    });
    setQuestions(qs);
    setIdx(0);
    setAnswers([]);
    setFeedback(null);
    setTyped("");
  };

  const q = questions?.[idx];

  const submit = async (given: string) => {
    if (!q || feedback) return;
    const correct = isCorrectRomaji(q.item, given);
    setFeedback({ correct, given });
    setAnswers((a) => [...a, { item: q.item, script: q.script, given, correct }]);
    onStats(recordKanaResult(q.item.id, correct));
    void gradeCard("kana", q.item.id, correct ? 3 : 1);
    void speak(q.item.h, { rate: 0.8 });
  };

  const next = () => {
    setFeedback(null);
    setTyped("");
    setIdx((i) => i + 1);
  };

  React.useEffect(() => {
    if (mode === "typing" && !feedback) inputRef.current?.focus();
  }, [idx, feedback, mode, questions]);

  // Enter melanjutkan setelah menjawab
  React.useEffect(() => {
    if (!feedback) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [feedback]);

  /* ---------------- Pengaturan ---------------- */
  if (!questions) {
    const toggle = (g: GroupKey) => setGroups((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));
    const Opt = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
      <button onClick={onClick} className={cn("rounded-md border px-3 py-1.5 text-sm cursor-pointer", active ? "border-primary bg-primary/10 font-semibold text-primary" : "border-border hover:bg-muted")}>
        {children}
      </button>
    );
    return (
      <Card className="max-w-xl space-y-5 p-6">
        <div>
          <p className="mb-2 text-sm font-semibold">Huruf</p>
          <div className="flex flex-wrap gap-2">
            <Opt active={script === "h"} onClick={() => setScript("h")}>Hiragana</Opt>
            <Opt active={script === "k"} onClick={() => setScript("k")}>Katakana</Opt>
            <Opt active={script === "mix"} onClick={() => setScript("mix")}>Campur</Opt>
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Kelompok</p>
          <div className="flex flex-wrap gap-2">
            <Opt active={groups.includes("gojuon")} onClick={() => toggle("gojuon")}>Gojuon</Opt>
            <Opt active={groups.includes("dakuten")} onClick={() => toggle("dakuten")}>Dakuten</Opt>
            <Opt active={groups.includes("yoon")} onClick={() => toggle("yoon")}>Yoon</Opt>
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Mode jawaban</p>
          <div className="flex flex-wrap gap-2">
            <Opt active={mode === "choice"} onClick={() => setMode("choice")}>Pilihan ganda</Opt>
            <Opt active={mode === "typing"} onClick={() => setMode("typing")}>Ketik romaji</Opt>
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold">Jumlah soal</p>
          <div className="flex flex-wrap gap-2">
            {[10, 20, 46].map((n) => (
              <Opt key={n} active={count === n} onClick={() => setCount(n)}>{n}</Opt>
            ))}
          </div>
        </div>
        <Button size="lg" disabled={groups.length === 0} onClick={start}>Mulai kuis</Button>
      </Card>
    );
  }

  /* ---------------- Hasil ---------------- */
  if (!q) {
    const correct = answers.filter((a) => a.correct).length;
    const wrong = answers.filter((a) => !a.correct);
    return (
      <Card className="max-w-xl space-y-4 p-6">
        <h2 className="text-xl font-bold">Hasil kuis</h2>
        <p className="text-4xl font-bold text-primary">{pct(correct, answers.length)}%</p>
        <p className="text-sm text-muted-foreground">{correct} benar dari {answers.length} soal.</p>
        {wrong.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-semibold">Perlu diulang:</p>
            <div className="flex flex-wrap gap-2">
              {wrong.map((w, i) => (
                <span key={i} className="font-jp rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-1.5 text-center">
                  <span className="block text-2xl">{w.script === "h" ? w.item.h : w.item.k}</span>
                  <span className="block text-xs">{w.item.romaji}</span>
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <Button onClick={start}>Ulangi</Button>
          <Button variant="outline" onClick={() => setQuestions(null)}>Ubah pengaturan</Button>
        </div>
      </Card>
    );
  }

  /* ---------------- Soal ---------------- */
  return (
    <div className="max-w-xl space-y-4">
      <div className="flex items-center gap-3">
        <Progress value={(idx / questions.length) * 100} />
        <span className="text-sm tabular-nums text-muted-foreground">{idx + 1}/{questions.length}</span>
      </div>
      <Card className="flex flex-col items-center gap-6 p-8">
        <div className="font-jp text-9xl leading-none">{q.script === "h" ? q.item.h : q.item.k}</div>

        {mode === "choice" ? (
          <div className="grid w-full grid-cols-2 gap-3">
            {q.options.map((o) => {
              const isAnswer = o === q.item.romaji;
              const isGiven = feedback?.given === o;
              return (
                <button
                  key={o}
                  disabled={!!feedback}
                  onClick={() => submit(o)}
                  className={cn(
                    "rounded-lg border border-border py-3 text-lg font-semibold transition-colors cursor-pointer",
                    !feedback && "hover:border-primary hover:bg-primary/5",
                    feedback && isAnswer && "border-success bg-success/15 text-success",
                    feedback && isGiven && !isAnswer && "border-destructive bg-destructive/15 text-destructive",
                  )}
                >
                  {o}
                </button>
              );
            })}
          </div>
        ) : (
          <form
            className="flex w-full gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!feedback && typed.trim()) void submit(typed);
            }}
          >
            <Input ref={inputRef} value={typed} onChange={(e) => setTyped(e.target.value)} disabled={!!feedback} placeholder="Ketik romaji…" autoComplete="off" autoCapitalize="off" className="text-center text-lg" />
            <Button type="submit" disabled={!!feedback || !typed.trim()}>Jawab</Button>
          </form>
        )}

        {feedback && (
          <div className={cn("flex w-full items-center justify-between rounded-lg p-3 text-sm", feedback.correct ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive")}>
            <span className="flex items-center gap-2 font-semibold">
              {feedback.correct ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
              {feedback.correct ? "Benar!" : <>Salah — jawaban: <b>{q.item.romaji}</b></>}
            </span>
            <Button size="sm" onClick={next}>{idx + 1 === questions.length ? "Lihat hasil" : "Lanjut ↵"}</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
