"use client";

import * as React from "react";
import Link from "next/link";
import { use } from "react";
import { AlertTriangle, Dumbbell, ShieldCheck } from "lucide-react";
import { EXAM_RULES } from "@/engine/examScorer";
import { getExam } from "@/lib/data";
import { useExamStore, type ExamMode } from "@/lib/exam-store";
import { cn } from "@/lib/utils";
import { ExamResult } from "@/components/exam/exam-result";
import { ExamRunner } from "@/components/exam/exam-runner";
import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function ExamPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = use(params);
  const exam = getExam(examId);
  const store = useExamStore();
  const [hydrated, setHydrated] = React.useState(false);
  const [mode, setMode] = React.useState<ExamMode>("strict");

  React.useEffect(() => {
    let active = true;
    (async () => {
      try {
        await useExamStore.persist.rehydrate();
      } catch {
        // Abaikan error storage (mis. iframe sandboxed)
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!exam) {
    return (
      <PageShell title="Paket tidak ditemukan">
        <Button asChild>
          <Link href="/exams">Kembali ke daftar ujian</Link>
        </Button>
      </PageShell>
    );
  }

  const sameExam = store.examId === exam.exam_id;
  if (hydrated && sameExam && store.phase === "running") return <ExamRunner exam={exam} />;
  if (hydrated && sameExam && store.phase === "finished") return <ExamResult exam={exam} onRetry={() => store.reset()} />;

  // ---------- Layar pemilihan mode ----------
  const rule = EXAM_RULES[exam.exam_type];
  const otherRunning = hydrated && store.phase === "running" && store.examId && store.examId !== exam.exam_id;
  const qCount = exam.sections.reduce((a, s) => a + s.questions.length, 0);

  const Mode = ({ value, icon: Icon, title, points }: { value: ExamMode; icon: typeof ShieldCheck; title: string; points: string[] }) => (
    <button
      onClick={() => setMode(value)}
      className={cn("rounded-xl border-2 p-5 text-left transition-colors cursor-pointer", mode === value ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/40")}
    >
      <div className="mb-2 flex items-center gap-2 text-lg font-semibold">
        <Icon className={cn("h-5 w-5", mode === value ? "text-primary" : "text-muted-foreground")} /> {title}
      </div>
      <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </button>
  );

  return (
    <PageShell title={exam.title} subtitle={`${exam.total_time_minutes} menit · ${qCount} soal · lulus ${rule.passing_score}/${rule.max_score}`}>
      <div className="max-w-3xl space-y-6">
        <Card className="p-5">
          <p className="mb-3 text-sm font-semibold">Susunan sesi</p>
          <ul className="divide-y divide-border text-sm">
            {exam.sections.map((s, i) => (
              <li key={s.section_id} className="flex items-center justify-between py-2">
                <span>
                  {i + 1}. {s.name}
                </span>
                <span className="text-muted-foreground">
                  {s.questions.length} soal · {s.time_minutes} menit
                </span>
              </li>
            ))}
          </ul>
        </Card>

        <div>
          <p className="mb-3 text-sm font-semibold">Pilih mode</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Mode
              value="strict"
              icon={ShieldCheck}
              title="Mode Ujian Ketat"
              points={["Timer per sesi, otomatis pindah/submit saat waktu habis", "Sesi berurutan, tidak bisa kembali", "Audio hanya bisa diputar 1x", "Pembahasan hanya setelah selesai"]}
            />
            <Mode
              value="practice"
              icon={Dumbbell}
              title="Mode Latihan"
              points={["Tanpa batas waktu (timer hanya penghitung)", "Bebas pindah soal & sesi", "Audio bisa diputar berulang", "Benar/salah + pembahasan langsung"]}
            />
          </div>
        </div>

        {otherRunning && (
          <div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Ada ujian lain yang sedang berjalan. Memulai paket ini akan menggantikannya.
          </div>
        )}

        <div className="flex gap-2">
          <Button size="lg" onClick={() => store.start(exam, mode)}>
            Mulai ujian
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/exams">Batal</Link>
          </Button>
        </div>
      </div>
    </PageShell>
  );
}
