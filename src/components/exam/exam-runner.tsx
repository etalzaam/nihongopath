"use client";

import * as React from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Flag, Send, Timer } from "lucide-react";
import type { Exam } from "@/lib/schemas";
import { examDurationSeconds, useExamStore } from "@/lib/exam-store";
import { cn, formatDuration } from "@/lib/utils";
import { useProgress } from "@/components/progress-provider";
import { Button } from "@/components/ui/button";
import { QuestionView } from "./question-view";

function useNow(intervalMs = 250) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function ConfirmDialog({ title, children, confirmLabel, onConfirm, onCancel }: { title: string; children: React.ReactNode; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md space-y-4 rounded-xl bg-card p-6 shadow-xl">
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <AlertTriangle className="h-5 w-5 text-warning" /> {title}
        </h3>
        <div className="space-y-2 text-sm text-muted-foreground">{children}</div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>Kembali</Button>
          <Button onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}

export function ExamRunner({ exam }: { exam: Exam }) {
  const { saveAttempt } = useProgress();
  const s = useExamStore();
  const now = useNow();
  const [confirm, setConfirm] = React.useState<null | "section" | "submit">(null);
  const finishingRef = React.useRef(false);

  const section = exam.sections[s.sectionIdx];
  const question = section.questions[s.qIdx];
  const strict = s.mode === "strict";
  const isLastSection = s.sectionIdx === exam.sections.length - 1;

  const unansweredInSection = section.questions.filter((q) => s.answers[q.q_id] === undefined).length;
  const unansweredTotal = exam.sections.flatMap((x) => x.questions).filter((q) => s.answers[q.q_id] === undefined).length;

  const persistResult = React.useCallback(async () => {
    const st = useExamStore.getState();
    if (st.phase !== "finished" || !st.result || st.saved) return;
    st.markSaved();
    await saveAttempt({
      exam_id: exam.exam_id,
      exam_type: exam.exam_type,
      section_scores: st.result.section_scores,
      total_score: st.result.total_score,
      max_score: st.result.max_score,
      passed: st.result.passed,
      duration_seconds: examDurationSeconds(st),
    });
  }, [exam.exam_id, exam.exam_type, saveAttempt]);

  const advance = React.useCallback(
    async (reason: "timeout" | "manual") => {
      if (finishingRef.current) return;
      const done = useExamStore.getState().nextSection(reason);
      if (done) {
        finishingRef.current = true;
        await persistResult();
      }
      setConfirm(null);
    },
    [persistResult],
  );

  const submitNow = React.useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    useExamStore.getState().submit();
    await persistResult();
    setConfirm(null);
  }, [persistResult]);

  // Countdown per sesi (mode ketat): habis -> pindah sesi / submit otomatis.
  const remainingMs = strict && s.sectionDeadline ? Math.max(0, s.sectionDeadline - now) : null;
  React.useEffect(() => {
    if (remainingMs === 0) void advance("timeout");
  }, [remainingMs, advance]);

  // Hindari menutup tab tanpa sengaja
  React.useEffect(() => {
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const elapsed = Math.floor((now - s.startedAt) / 1000);
  const lowTime = remainingMs !== null && remainingMs <= 60_000;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{exam.title}</p>
            <p className="truncate text-xs text-muted-foreground">
              Sesi {s.sectionIdx + 1}/{exam.sections.length} · {section.name} · {strict ? "Mode Ujian Ketat" : "Mode Latihan"}
            </p>
          </div>
          <div
            className={cn("flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xl font-bold tabular-nums", lowTime ? "animate-pulse border-destructive bg-destructive/10 text-destructive" : "border-border bg-muted")}
            title={strict ? "Sisa waktu sesi" : "Waktu berjalan"}
          >
            <Timer className="h-5 w-5" />
            {remainingMs !== null ? formatDuration(Math.ceil(remainingMs / 1000)) : formatDuration(elapsed)}
          </div>
          {!strict && (
            <Button variant="outline" size="sm" onClick={() => setConfirm("submit")}>
              <Send className="h-4 w-4" /> Selesai & nilai
            </Button>
          )}
        </div>
      </header>

      {s.notice && (
        <div className="mx-auto mt-3 max-w-7xl px-4">
          <div className="flex items-center gap-2 rounded-lg border border-warning/40 bg-warning/10 px-4 py-2 text-sm text-warning">
            <AlertTriangle className="h-4 w-4" /> {s.notice}
          </div>
        </div>
      )}

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1fr_280px]">
        {/* Area soal */}
        <section className="min-w-0">
          <QuestionView
            key={question.q_id}
            question={question}
            number={s.qIdx + 1}
            selected={s.answers[question.q_id]}
            onSelect={(i) => s.answer(question.q_id, i)}
            instantFeedback={!strict}
            audioPlays={s.audioPlays[question.q_id] ?? 0}
            maxAudioPlays={strict ? 1 : null}
            onAudioPlay={() => s.recordAudioPlay(question.q_id)}
          />

          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <Button variant="outline" disabled={s.qIdx === 0} onClick={() => s.setQuestion(s.qIdx - 1)}>
              <ChevronLeft className="h-4 w-4" /> Sebelumnya
            </Button>
            <Button variant={s.flags[question.q_id] ? "warning" : "outline"} onClick={() => s.toggleFlag(question.q_id)}>
              <Flag className="h-4 w-4" /> {s.flags[question.q_id] ? "Ragu-ragu ✓" : "Tandai ragu-ragu"}
            </Button>
            {s.answers[question.q_id] !== undefined && strict && (
              <Button variant="ghost" size="sm" onClick={() => s.clearAnswer(question.q_id)}>
                Hapus jawaban
              </Button>
            )}
            <div className="ml-auto flex gap-2">
              {s.qIdx < section.questions.length - 1 && (
                <Button onClick={() => s.setQuestion(s.qIdx + 1)}>
                  Berikutnya <ChevronRight className="h-4 w-4" />
                </Button>
              )}
              {strict && s.qIdx === section.questions.length - 1 && (
                <Button variant={isLastSection ? "success" : "default"} onClick={() => setConfirm(isLastSection ? "submit" : "section")}>
                  {isLastSection ? (
                    <>
                      <Send className="h-4 w-4" /> Kumpulkan ujian
                    </>
                  ) : (
                    <>Selesai sesi, lanjut <ChevronRight className="h-4 w-4" /></>
                  )}
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Panel navigasi soal */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-3 text-sm font-semibold">Navigasi soal — {section.name.split(" (")[0]}</p>
            <div className="grid grid-cols-5 gap-2">
              {section.questions.map((q, i) => {
                const answered = s.answers[q.q_id] !== undefined;
                const flagged = s.flags[q.q_id];
                const current = i === s.qIdx;
                return (
                  <button
                    key={q.q_id}
                    onClick={() => s.setQuestion(i)}
                    aria-label={`Soal ${i + 1}${flagged ? " (ragu-ragu)" : answered ? " (dijawab)" : " (belum dijawab)"}`}
                    className={cn(
                      "relative flex h-10 items-center justify-center rounded-md border-2 text-sm font-semibold transition-colors cursor-pointer",
                      flagged ? "border-warning bg-warning text-white" : answered ? "border-secondary bg-secondary text-white" : "border-border bg-card text-foreground hover:bg-muted",
                      current && "ring-2 ring-secondary ring-offset-2",
                    )}
                  >
                    {i + 1}
                    {flagged && <Flag className="absolute -right-1 -top-1 h-3 w-3 fill-white text-warning" />}
                  </button>
                );
              })}
            </div>
            <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border-2 border-border" /> Belum dijawab</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-secondary" /> Sudah dijawab</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-warning" /> Ditandai ragu-ragu</li>
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              {section.questions.length - unansweredInSection}/{section.questions.length} terjawab di sesi ini.
            </p>
          </div>

          {/* Daftar sesi */}
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="mb-2 text-sm font-semibold">Sesi</p>
            <ul className="space-y-1">
              {exam.sections.map((sec, i) => {
                const active = i === s.sectionIdx;
                const locked = strict && !active;
                return (
                  <li key={sec.section_id}>
                    <button
                      disabled={locked}
                      onClick={() => s.goTo(i, 0)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm cursor-pointer disabled:cursor-not-allowed",
                        active ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted disabled:opacity-60 disabled:hover:bg-transparent",
                      )}
                    >
                      <span className="truncate">{sec.name.split(" (")[0]}</span>
                      <span className="text-xs">{sec.time_minutes}′</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {strict && <p className="mt-2 text-xs text-muted-foreground">Mode ketat: sesi berjalan berurutan dan tidak bisa kembali.</p>}
          </div>
        </aside>
      </div>

      {confirm === "section" && (
        <ConfirmDialog title="Akhiri sesi ini?" confirmLabel="Ya, lanjut sesi berikutnya" onConfirm={() => void advance("manual")} onCancel={() => setConfirm(null)}>
          <p>Setelah pindah, kamu tidak bisa kembali ke sesi “{section.name.split(" (")[0]}”.</p>
          {unansweredInSection > 0 && <p className="font-semibold text-destructive">{unansweredInSection} soal belum dijawab.</p>}
        </ConfirmDialog>
      )}
      {confirm === "submit" && (
        <ConfirmDialog title="Kumpulkan ujian?" confirmLabel="Ya, kumpulkan" onConfirm={() => void submitNow()} onCancel={() => setConfirm(null)}>
          <p>Jawaban akan dinilai dan tidak bisa diubah lagi.</p>
          {unansweredTotal > 0 && <p className="font-semibold text-destructive">{unansweredTotal} soal belum dijawab (dihitung salah).</p>}
        </ConfirmDialog>
      )}
    </div>
  );
}
