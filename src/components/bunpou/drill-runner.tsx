"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, PartyPopper } from "lucide-react";
import type { Bunpou } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useProgress } from "@/components/progress-provider";
import { FillBlankQuestion } from "./fill-blank";
import { StarOrderQuestion } from "./star-order";

/** Menjalankan semua drill sebuah pola, lalu mencatat hasilnya ke SRS (item_type = 'bunpou'). */
export function DrillRunner({ bunpou }: { bunpou: Bunpou }) {
  const { gradeCard } = useProgress();
  const [idx, setIdx] = React.useState(0);
  const [results, setResults] = React.useState<Record<number, boolean>>({});
  const [attempt, setAttempt] = React.useState(0); // untuk reset state anak saat mengulang
  const reportedRef = React.useRef(false);

  const drills = bunpou.drills;
  const answered = Object.keys(results).length;
  const finished = answered === drills.length && drills.length > 0;

  React.useEffect(() => {
    if (finished && !reportedRef.current) {
      reportedRef.current = true;
      const allCorrect = Object.values(results).every(Boolean);
      void gradeCard("bunpou", bunpou.id, allCorrect ? 3 : 1);
    }
  }, [finished, results, gradeCard, bunpou.id]);

  if (drills.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada latihan untuk pola ini.</p>;
  }

  const drill = drills[idx];
  const onResult = (correct: boolean) => setResults((r) => ({ ...r, [idx]: correct }));
  const restart = () => {
    setResults({});
    setIdx(0);
    setAttempt((a) => a + 1);
    reportedRef.current = false;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Soal {idx + 1} dari {drills.length} · <span className="font-medium">{drill.type === "star_order" ? "Susun kalimat ★" : "Isian rumpang"}</span>
        </span>
        <span>
          Benar: {Object.values(results).filter(Boolean).length}/{answered}
        </span>
      </div>

      <Card className="p-5" key={`${attempt}-${idx}`}>
        {drill.type === "fill_blank" ? <FillBlankQuestion drill={drill} onResult={onResult} /> : <StarOrderQuestion drill={drill} onResult={onResult} />}
      </Card>

      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" disabled={idx === 0} onClick={() => setIdx((i) => i - 1)}>
          <ChevronLeft className="h-4 w-4" /> Sebelumnya
        </Button>
        <Button size="sm" disabled={idx === drills.length - 1 || results[idx] === undefined} onClick={() => setIdx((i) => i + 1)}>
          Berikutnya <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {finished && (
        <Card className="flex items-center gap-3 border-success/40 bg-success/5 p-4">
          <PartyPopper className="h-6 w-6 text-success" />
          <div className="flex-1 text-sm">
            <p className="font-semibold">
              Latihan selesai: {Object.values(results).filter(Boolean).length}/{drills.length} benar.
            </p>
            <p className="text-muted-foreground">Hasil tercatat di jadwal SRS pola ini.</p>
          </div>
          <Button size="sm" variant="outline" onClick={restart}>Ulangi</Button>
        </Card>
      )}
    </div>
  );
}
