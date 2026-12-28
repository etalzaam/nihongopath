"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardList, Flame, Layers, XCircle } from "lucide-react";
import { cardStatus, isDue } from "@/engine/srs";
import { allKana, bunpouByLevel, exams, kanjiByLevel } from "@/lib/data";
import type { ExamType } from "@/lib/schemas";
import { pct } from "@/lib/utils";
import { PageShell } from "@/components/page-shell";
import { useProgress } from "@/components/progress-provider";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

interface Stage {
  key: string;
  label: string;
  desc: string;
  items: { type: "kana" | "kanji" | "bunpou"; id: string }[];
  examTypes: ExamType[];
  href: string;
}

const STAGES: Stage[] = [
  {
    key: "kana",
    label: "Kana",
    desc: "Hiragana & Katakana",
    items: allKana.map((k) => ({ type: "kana" as const, id: k.id })),
    examTypes: [],
    href: "/kana",
  },
  {
    key: "n5",
    label: "N5",
    desc: "Kanji & Bunpou dasar",
    items: [
      ...kanjiByLevel.N5.map((k) => ({ type: "kanji" as const, id: k.id })),
      ...bunpouByLevel.N5.map((b) => ({ type: "bunpou" as const, id: b.id })),
    ],
    examTypes: ["JLPT_N5"],
    href: "/kanji?level=N5",
  },
  {
    key: "n4",
    label: "N4 / JFT",
    desc: "Persiapan JFT-Basic & N4",
    items: [
      ...kanjiByLevel.N4.map((k) => ({ type: "kanji" as const, id: k.id })),
      ...bunpouByLevel.N4.map((b) => ({ type: "bunpou" as const, id: b.id })),
    ],
    examTypes: ["JFT_BASIC", "JLPT_N4"],
    href: "/kanji?level=N4",
  },
  {
    key: "n3",
    label: "N3",
    desc: "Menuju JLPT N3",
    items: [
      ...kanjiByLevel.N3.map((k) => ({ type: "kanji" as const, id: k.id })),
      ...bunpouByLevel.N3.map((b) => ({ type: "bunpou" as const, id: b.id })),
    ],
    examTypes: ["JLPT_N3"],
    href: "/kanji?level=N3",
  },
];

export default function Dashboard() {
  const { srs, attempts, streak, getState } = useProgress();
  const now = new Date();

  const dueCards = [...srs.values()].filter((r) => (r.item_type === "kanji" || r.item_type === "kana") && isDue(r, now));
  const examTitle = (id: string) => exams.find((e) => e.exam_id === id)?.title ?? id;

  return (
    <PageShell title="Dashboard" subtitle="Roadmap belajar dari nol sampai JLPT N3.">
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary" /> Kartu jatuh tempo hari ini
            </CardTitle>
            <CardDescription>Review rutin menjaga hafalan Kana & Kanji tetap kuat.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-5xl font-bold tabular-nums">{dueCards.length}</span>
              <span className="ml-2 text-muted-foreground">kartu</span>
            </div>
            {dueCards.length === 0 ? (
              <Button size="lg" disabled>
                Mulai review SRS <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Link href="/review" className={buttonVariants({ size: "lg" })}>
                Mulai review SRS <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-warning" /> Daily streak
            </CardTitle>
            <CardDescription>Hari beruntun belajar</CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-5xl font-bold tabular-nums">{streak}</span>
            <span className="ml-2 text-muted-foreground">hari</span>
          </CardContent>
        </Card>
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold">Roadmap penguasaan</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((st, idx) => {
          const stageExams = exams.filter((e) => st.examTypes.includes(e.exam_type));
          const passedExams = stageExams.filter((e) => attempts.some((a) => a.exam_id === e.exam_id && a.passed)).length;
          const itemTotal = st.items.length;
          const total = itemTotal + stageExams.length;
          const studied = st.items.filter((i) => getState(i.type, i.id)).length;
          const done = studied + passedExams;
          const mastered = st.items.filter((i) => cardStatus(getState(i.type, i.id), now) === "mastered").length;
          return (
            <Card key={st.key}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs text-primary">{idx + 1}</span>
                    {st.label}
                  </CardTitle>
                  <span className="text-sm font-semibold tabular-nums">{pct(done, total)}%</span>
                </div>
                <CardDescription>{st.desc}</CardDescription>
              </CardHeader>
              <CardContent>
                <Progress value={pct(done, total)} />
                <p className="mt-2 text-xs text-muted-foreground">
                  {total === 0 ? (
                    "Materi belum tersedia — tambahkan JSON di /data."
                  ) : (
                    <>
                      {studied}/{itemTotal} dipelajari · {mastered} dikuasai
                    </>
                  )}
                </p>
                {stageExams.length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {passedExams}/{stageExams.length} paket ujian lulus
                  </p>
                )}
                {total > 0 && (
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                    {itemTotal > 0 && (
                      <Link href={st.href} className="inline-block text-xs font-medium text-primary hover:underline">
                        Lanjut belajar →
                      </Link>
                    )}
                    {stageExams.length > 0 && (
                      <Link href="/exams" className="inline-block text-xs font-medium text-secondary hover:underline">
                        Simulasi →
                      </Link>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mb-3 mt-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Riwayat 5 simulasi ujian terakhir</h2>
        <Link href="/exams" className={buttonVariants({ variant: "outline", size: "sm" })}>
          <ClipboardList className="h-4 w-4" /> Pilih ujian
        </Link>
      </div>
      <Card>
        {attempts.length === 0 ? (
          <CardContent className="p-8 text-center text-sm text-muted-foreground">Belum ada simulasi ujian. Coba paket pertama di menu Ujian CBT.</CardContent>
        ) : (
          <ul className="divide-y divide-border">
            {attempts.slice(0, 5).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                {a.passed ? <CheckCircle2 className="h-5 w-5 text-success" /> : <XCircle className="h-5 w-5 text-destructive" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{examTitle(a.exam_id)}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(a.completed_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} · {Math.round(a.duration_seconds / 60)} menit
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">{a.total_score}</span>
                <Badge variant={a.passed ? "success" : "destructive"}>{a.passed ? "LULUS" : "BELUM LULUS"}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </PageShell>
  );
}
