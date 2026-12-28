"use client";

import Link from "next/link";
import { Clock, FileQuestion, Trophy } from "lucide-react";
import { EXAM_RULES } from "@/engine/examScorer";
import { exams } from "@/lib/data";
import type { ExamType } from "@/lib/schemas";
import { PageShell } from "@/components/page-shell";
import { useProgress } from "@/components/progress-provider";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const GROUPS: { type: ExamType; title: string; blurb: string }[] = [
  { type: "JFT_BASIC", title: "JFT-Basic", blurb: "4 sesi · 60 menit · lulus ≥ 200/250" },
  { type: "JLPT_N5", title: "JLPT N5", blurb: "Lulus ≥ 80/180 (Gengo+Dokkai ≥ 38/120, Choukai ≥ 19/60)" },
  { type: "JLPT_N4", title: "JLPT N4", blurb: "Lulus ≥ 90/180 (Gengo+Dokkai ≥ 38/120, Choukai ≥ 19/60)" },
  { type: "JLPT_N3", title: "JLPT N3", blurb: "Lulus ≥ 95/180 (tiap bagian ≥ 19/60)" },
];

export default function ExamsPage() {
  const { attempts } = useProgress();

  return (
    <PageShell title="Modul 3 · Simulator Ujian CBT" subtitle="Pilih paket ujian, lalu tentukan Mode Ujian Ketat atau Mode Latihan sebelum mulai.">
      <div className="space-y-8">
        {GROUPS.map((g) => {
          const list = exams.filter((e) => e.exam_type === g.type);
          if (list.length === 0) return null;
          return (
            <section key={g.type}>
              <div className="mb-3">
                <h2 className="text-lg font-semibold">{g.title}</h2>
                <p className="text-sm text-muted-foreground">{g.blurb}</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {list.map((e) => {
                  const qCount = e.sections.reduce((a, s) => a + s.questions.length, 0);
                  const mine = attempts.filter((a) => a.exam_id === e.exam_id);
                  const best = mine.reduce<number | null>((m, a) => (m === null || a.total_score > m ? a.total_score : m), null);
                  const everPassed = mine.some((a) => a.passed);
                  return (
                    <Card key={e.exam_id}>
                      <CardHeader>
                        <CardTitle className="flex items-start justify-between gap-2">
                          {e.title}
                          {everPassed && <Badge variant="success">Pernah lulus</Badge>}
                        </CardTitle>
                        <CardDescription>
                          {e.sections.map((s) => s.name.split(" (")[0]).join(" · ")}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <Clock className="h-4 w-4" /> {e.total_time_minutes} menit
                          </span>
                          <span className="flex items-center gap-1.5">
                            <FileQuestion className="h-4 w-4" /> {qCount} soal (sampel)
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Trophy className="h-4 w-4" /> Lulus {EXAM_RULES[e.exam_type].passing_score}/{EXAM_RULES[e.exam_type].max_score}
                            {best !== null && <> · terbaik {best}</>}
                          </span>
                        </div>
                        <Link href={`/exams/${e.exam_id}`} className={buttonVariants()}>
                          Pilih paket ini
                        </Link>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </PageShell>
  );
}
