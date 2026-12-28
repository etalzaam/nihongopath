"use client";

import * as React from "react";
import { CheckCircle2, Eye, EyeOff, RotateCcw } from "lucide-react";
import { GRADE_LABELS, previewIntervals, type Grade } from "@/engine/srs";
import { getKanaById, getKanjiById } from "@/lib/data";
import type { SrsItemType } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { useProgress } from "@/components/progress-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SpeakButton } from "@/components/speak-button";

export interface ReviewItem {
  type: SrsItemType;
  id: string;
}

const GRADE_STYLE: Record<Grade, string> = {
  1: "bg-destructive hover:bg-destructive/90",
  2: "bg-warning hover:bg-warning/90",
  3: "bg-success hover:bg-success/90",
  4: "bg-secondary hover:bg-secondary/90",
};

function CardFace({ item, flipped, contextMode }: { item: ReviewItem; flipped: boolean; contextMode: boolean }) {
  if (item.type === "kana") {
    const k = getKanaById(item.id);
    if (!k) return null;
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="font-jp flex items-baseline gap-8 text-7xl font-medium">
          <span>{k.h}</span>
          <span className="text-muted-foreground">{k.k}</span>
        </div>
        {flipped ? (
          <div className="flex items-center gap-2 text-4xl font-bold text-primary">
            {k.romaji}
            <SpeakButton text={k.h} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Bagaimana cara membacanya?</p>
        )}
      </div>
    );
  }

  const kj = getKanjiById(item.id);
  if (!kj) return null;

  if (!flipped) {
    const ctx = contextMode ? kj.hyougen.find((h) => h.example_jp.includes(kj.kanji)) : undefined;
    if (ctx) {
      return (
        <div className="flex min-h-[320px] flex-col items-center justify-center gap-4 p-6 text-center">
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">Konteks hyougen · {kj.level}</span>
          <p className="font-jp text-3xl leading-relaxed">{ctx.example_jp.replaceAll(kj.kanji, "［　］")}</p>
          <p className="text-sm text-muted-foreground">“{ctx.example_id}”</p>
          <p className="text-sm text-muted-foreground">Kanji apa yang cocok? Ingat artinya, lalu balik kartu.</p>
        </div>
      );
    }
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 p-6 text-center">
        <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">{kj.level}</span>
        <div className="font-jp text-[9rem] leading-none">{kj.kanji}</div>
        <p className="text-sm text-muted-foreground">Apa arti & cara baca kanji ini?</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-[320px] flex-col gap-4 p-5">
      <div className="flex items-start gap-4">
        <div className="font-jp text-6xl leading-none">{kj.kanji}</div>
        <div className="flex-1">
          <p className="text-xl font-bold">{kj.meaning_id}</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Onyomi</dt>
            <dd className="font-jp">{kj.onyomi.join("、") || "—"}</dd>
            <dt className="text-muted-foreground">Kunyomi</dt>
            <dd className="font-jp">{kj.kunyomi.join("、") || "—"}</dd>
            <dt className="text-muted-foreground">Coretan</dt>
            <dd>{kj.stroke_count}</dd>
          </dl>
        </div>
      </div>
      <div className="space-y-3 border-t border-border pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Hyougen</p>
        {kj.hyougen.map((h) => (
          <div key={h.jp} className="rounded-lg bg-muted/60 p-3 text-sm">
            <div className="flex items-center gap-2">
              <ruby className="font-jp text-lg font-medium">
                {h.jp}
                <rt className="text-[10px] font-normal text-muted-foreground">{h.reading}</rt>
              </ruby>
              <span className="text-muted-foreground">— {h.meaning_id}</span>
              <SpeakButton text={h.reading.replace(/\s/g, "")} className="ml-auto" label="Putar hyougen" />
            </div>
            <div className="mt-2 flex items-start gap-2">
              <div className="flex-1">
                <p className="font-jp">{h.example_jp}</p>
                <p className="font-jp text-xs text-muted-foreground">{h.example_reading}</p>
                <p className="text-xs italic text-muted-foreground">{h.example_id}</p>
              </div>
              <SpeakButton text={h.example_jp} label="Putar kalimat contoh" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Sesi flashcard SRS (dipakai /review & /kanji).
 * Kartu yang dinilai "Lagi" dimasukkan kembali ke akhir antrean sesi.
 */
export function ReviewSession({ items, onExit, title }: { items: ReviewItem[]; onExit: () => void; title?: string }) {
  const { getState, gradeCard } = useProgress();
  const [queue, setQueue] = React.useState<ReviewItem[]>(items);
  const [flipped, setFlipped] = React.useState(false);
  const [contextMode, setContextMode] = React.useState(false);
  const [stats, setStats] = React.useState({ reviewed: 0, again: 0 });
  const [busy, setBusy] = React.useState(false);
  const total = items.length;

  const current = queue[0];
  const cardState = current ? getState(current.type, current.id) : null;
  const preview = React.useMemo(() => previewIntervals(cardState), [cardState]);
  const remainingUnique = new Set(queue.map((q) => `${q.type}:${q.id}`)).size;

  const grade = React.useCallback(
    async (g: Grade) => {
      if (!current || busy) return;
      setBusy(true);
      try {
        await gradeCard(current.type, current.id, g);
        setStats((s) => ({ reviewed: s.reviewed + 1, again: s.again + (g === 1 ? 1 : 0) }));
        setQueue((q) => (g === 1 ? [...q.slice(1), current] : q.slice(1)));
        setFlipped(false);
      } finally {
        setBusy(false);
      }
    },
    [current, busy, gradeCard],
  );

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        void grade(Number(e.key) as Grade);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flipped, grade]);

  if (!current) {
    return (
      <Card className="mx-auto flex max-w-xl flex-col items-center gap-4 p-10 text-center">
        <CheckCircle2 className="h-14 w-14 text-success" />
        <h2 className="text-2xl font-bold">Sesi selesai!</h2>
        <p className="text-muted-foreground">
          {stats.reviewed} penilaian dibuat dari {total} kartu{stats.again > 0 ? `, ${stats.again}× menekan “Lagi”` : ""}.
        </p>
        <Button onClick={onExit}>Kembali</Button>
      </Card>
    );
  }

  const doneUnique = total - remainingUnique;
  const hasContext = current.type === "kanji" && !!getKanjiById(current.id)?.hyougen.some((h) => h.example_jp.includes(getKanjiById(current.id)!.kanji));

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{title ?? "Sesi belajar"}</p>
          <Progress value={(doneUnique / total) * 100} className="mt-1.5" />
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">
          {doneUnique}/{total}
        </span>
        <Button variant="ghost" size="sm" onClick={onExit}>
          Keluar
        </Button>
      </div>

      {current.type === "kanji" && (
        <div className="flex justify-end">
          <Button variant={contextMode ? "secondary" : "outline"} size="sm" disabled={!hasContext && !contextMode} onClick={() => setContextMode((v) => !v)}>
            {contextMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            Konteks hyougen rumpang
          </Button>
        </div>
      )}

      <Card className="cursor-pointer overflow-hidden" onClick={() => setFlipped((f) => !f)}>
        <CardFace item={current} flipped={flipped} contextMode={contextMode} />
      </Card>

      {flipped ? (
        <div className="grid grid-cols-4 gap-2">
          {([1, 2, 3, 4] as Grade[]).map((g) => (
            <button
              key={g}
              disabled={busy}
              onClick={() => grade(g)}
              className={cn("flex flex-col items-center rounded-lg px-2 py-2.5 text-white transition-colors disabled:opacity-60 cursor-pointer", GRADE_STYLE[g])}
            >
              <span className="text-sm font-bold">
                {GRADE_LABELS[g]} <span className="font-normal opacity-70">({g})</span>
              </span>
              <span className="text-xs opacity-90">{preview[g]}</span>
            </button>
          ))}
        </div>
      ) : (
        <Button className="w-full" size="lg" onClick={() => setFlipped(true)}>
          <RotateCcw className="h-4 w-4" /> Tampilkan jawaban <span className="text-xs opacity-70">(Spasi)</span>
        </Button>
      )}
    </div>
  );
}
