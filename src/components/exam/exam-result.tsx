"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Info, RotateCcw, XCircle } from "lucide-react";
import { tallyAnswers } from "@/engine/examScorer";
import type { Exam } from "@/lib/schemas";
import { examDurationSeconds, useExamStore } from "@/lib/exam-store";
import { cn, formatDuration, pct } from "@/lib/utils";
import { RichText } from "@/components/rich-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SpeakButton } from "@/components/speak-button";

export function ExamResult({ exam, onRetry }: { exam: Exam; onRetry: () => void }) {
  const { result, answers, mode, startedAt, finishedAt } = useExamStore();
  const [onlyWrong, setOnlyWrong] = React.useState(false);
  if (!result) return null;

  const tallies = tallyAnswers(exam.sections, answers);
  const duration = examDurationSeconds({ startedAt, finishedAt });

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      {/* Status */}
      <Card className={cn("border-2", result.passed ? "border-success/50 bg-success/5" : "border-destructive/50 bg-destructive/5")}>
        <CardContent className="flex flex-wrap items-center gap-5 p-6">
          {result.passed ? <CheckCircle2 className="h-14 w-14 text-success" /> : <XCircle className="h-14 w-14 text-destructive" />}
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">{exam.title} · {mode === "strict" ? "Mode Ketat" : "Mode Latihan"}</p>
            <h1 className={cn("text-3xl font-extrabold tracking-tight", result.passed ? "text-success" : "text-destructive")}>
              {result.passed ? "LULUS" : "BELUM LULUS"}
            </h1>
            <p className="text-sm text-muted-foreground">Durasi {formatDuration(duration)}</p>
          </div>
          <div className="text-right">
            <p className="text-5xl font-bold tabular-nums">{result.total_score}</p>
            <p className="text-sm text-muted-foreground">dari {result.max_score} · batas lulus {result.passing_score}</p>
          </div>
        </CardContent>
      </Card>

      {result.failure_reasons.length > 0 && (
        <Card className="border-destructive/30">
          <CardContent className="space-y-1 p-4 text-sm">
            <p className="font-semibold text-destructive">Penyebab belum lulus:</p>
            <ul className="list-inside list-disc text-muted-foreground">
              {result.failure_reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Rincian skor */}
      <Card>
        <CardHeader>
          <CardTitle>Rincian skor per sesi</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {result.groups.map((g) => (
            <div key={g.key}>
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-medium">
                  {g.label}{" "}
                  <span className="text-muted-foreground">({g.correct}/{g.total} benar)</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-semibold tabular-nums">{g.score} / {g.max}</span>
                  {g.min !== null && <Badge variant={g.passed ? "success" : "destructive"}>min {g.min}</Badge>}
                </span>
              </div>
              <div className="relative h-3 overflow-hidden rounded-full bg-muted">
                <div className={cn("h-full", g.passed ? "bg-success" : "bg-destructive")} style={{ width: `${pct(g.score, g.max)}%` }} />
                {g.min !== null && <div className="absolute inset-y-0 w-0.5 bg-foreground/60" style={{ left: `${pct(g.min, g.max)}%` }} title={`Batas minimum ${g.min}`} />}
              </div>
            </div>
          ))}
          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Skor adalah estimasi proporsional (benar ÷ jumlah soal × skor maksimum). Ujian resmi memakai skor skala, sehingga hasil asli bisa berbeda.
          </p>
        </CardContent>
      </Card>

      {/* Pembahasan */}
      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Pembahasan soal</h2>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Hanya yang salah / kosong
          </label>
        </div>
        <div className="space-y-6">
          {exam.sections.map((sec, si) => (
            <section key={sec.section_id}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                {sec.name} <Badge variant="secondary">{tallies[si].correct}/{tallies[si].total}</Badge>
              </h3>
              <div className="space-y-3">
                {sec.questions.map((q, qi) => {
                  const given = answers[q.q_id];
                  const correct = given === q.answer_index;
                  if (onlyWrong && correct) return null;
                  return (
                    <Card key={q.q_id} className={cn("border-l-4", correct ? "border-l-success" : "border-l-destructive")}>
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start gap-2">
                          {correct ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-muted-foreground">Soal {qi + 1} · {q.instruction}</p>
                            {q.passage && <p className="font-jp mt-2 whitespace-pre-wrap rounded-md bg-muted/60 p-3 text-sm leading-relaxed">{q.passage}</p>}
                            <p className="font-jp mt-2 whitespace-pre-wrap text-lg"><RichText text={q.prompt} /></p>
                          </div>
                        </div>
                        <ul className="grid gap-1.5 sm:grid-cols-2">
                          {q.options.map((o, i) => (
                            <li
                              key={i}
                              className={cn(
                                "font-jp flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm",
                                i === q.answer_index && "border-success bg-success/10",
                                i === given && i !== q.answer_index && "border-destructive bg-destructive/10",
                                i !== q.answer_index && i !== given && "border-border",
                              )}
                            >
                              <span className="font-sans text-xs text-muted-foreground">{i + 1}</span>
                              {o}
                              {i === q.answer_index && <Badge variant="success" className="ml-auto">Kunci</Badge>}
                              {i === given && i !== q.answer_index && <Badge variant="destructive" className="ml-auto">Jawabanmu</Badge>}
                            </li>
                          ))}
                        </ul>
                        {given === undefined && <p className="text-xs font-semibold text-destructive">Tidak dijawab.</p>}
                        <p className="rounded-md bg-muted/60 p-3 text-sm">
                          <span className="font-semibold">Pembahasan: </span>
                          {q.explanation_id}
                        </p>
                        {q.audio_script && (
                          <details className="text-sm">
                            <summary className="cursor-pointer text-primary">Transkrip audio</summary>
                            <div className="mt-1 flex items-start gap-2">
                              <p className="font-jp flex-1 whitespace-pre-wrap">{q.audio_script}</p>
                              <SpeakButton text={q.audio_script.replace(/^(女|男|A|B)\s*[：:]\s*/gm, "")} />
                            </div>
                          </details>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 pb-8">
        <Button onClick={onRetry}>
          <RotateCcw className="h-4 w-4" /> Ulangi paket ini
        </Button>
        <Button asChild variant="outline">
          <Link href="/exams">Pilih paket lain</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/">Ke dashboard</Link>
        </Button>
      </div>
    </div>
  );
}
