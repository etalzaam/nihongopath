"use client";

import * as React from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { STAR_BLANK, STAR_MARK, type StarOrderDrill } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Susun kalimat penuh dari prompt_parts + urutan fragmen yang benar. */
export function buildFullSentence(d: StarOrderDrill, order: number[] = d.correct_order): string {
  let slot = 0;
  return d.prompt_parts
    .map((p) => (p === STAR_BLANK || p === STAR_MARK ? d.fragments[order[slot++]] : p))
    .join("");
}

/** Soal susun kalimat bintang (★) khas JLPT. */
export function StarOrderQuestion({ drill, onResult }: { drill: StarOrderDrill; onResult: (correct: boolean) => void }) {
  const slotCount = drill.fragments.length;
  // placed[slot] = index fragmen, atau null
  const [placed, setPlaced] = React.useState<(number | null)[]>(() => Array(slotCount).fill(null));
  const [checked, setChecked] = React.useState<null | { starCorrect: boolean; fullCorrect: boolean }>(null);

  const used = new Set(placed.filter((p): p is number => p !== null));
  const full = placed.every((p) => p !== null);

  const place = (fragIdx: number) => {
    if (checked) return;
    const slot = placed.findIndex((p) => p === null);
    if (slot === -1) return;
    setPlaced((cur) => cur.map((p, i) => (i === slot ? fragIdx : p)));
  };
  const clearSlot = (slot: number) => {
    if (checked) return;
    setPlaced((cur) => cur.map((p, i) => (i === slot ? null : p)));
  };
  const reset = () => {
    setPlaced(Array(slotCount).fill(null));
    setChecked(null);
  };

  const check = () => {
    if (!full) return;
    const star = drill.star_position_index;
    const starCorrect = placed[star] === drill.correct_order[star];
    const fullCorrect = placed.every((p, i) => p === drill.correct_order[i]);
    setChecked({ starCorrect, fullCorrect });
    onResult(starCorrect);
  };

  let slotCursor = -1;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Susun potongan frasa ke dalam 4 kotak sehingga kalimat benar. Pilih jawaban yang menempati kotak ★.</p>

      <div className="font-jp flex flex-wrap items-center gap-2 text-xl">
        {drill.prompt_parts.map((part, i) => {
          if (part !== STAR_BLANK && part !== STAR_MARK) return <span key={i}>{part}</span>;
          slotCursor++;
          const slot = slotCursor;
          const isStar = part === STAR_MARK;
          const frag = placed[slot];
          const correctHere = checked && placed[slot] === drill.correct_order[slot];
          return (
            <button
              key={i}
              type="button"
              onClick={() => clearSlot(slot)}
              aria-label={`Kotak ${slot + 1}${isStar ? " (bintang)" : ""}`}
              className={cn(
                "relative flex h-12 min-w-[5.5rem] items-center justify-center rounded-lg border-2 px-3 transition-colors cursor-pointer",
                frag === null ? "border-dashed border-border bg-muted/50" : "border-solid border-primary/50 bg-card",
                isStar && "border-warning",
                checked && isStar && (correctHere ? "border-success bg-success/10" : "border-destructive bg-destructive/10"),
              )}
            >
              {frag !== null ? drill.fragments[frag] : <span className="text-muted-foreground">{isStar ? "★" : slot + 1}</span>}
              {isStar && frag !== null && <span className="absolute -right-1.5 -top-2 text-sm text-warning">★</span>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        {drill.fragments.map((f, i) => (
          <Button key={i} type="button" variant="outline" disabled={used.has(i) || !!checked} onClick={() => place(i)} className="font-jp h-11 text-base">
            {f}
          </Button>
        ))}
      </div>

      {!checked ? (
        <div className="flex gap-2">
          <Button onClick={check} disabled={!full}>Periksa jawaban</Button>
          <Button variant="ghost" onClick={reset} disabled={used.size === 0}>
            <RotateCcw className="h-4 w-4" /> Ulangi
          </Button>
        </div>
      ) : (
        <div className={cn("space-y-2 rounded-lg p-4 text-sm", checked.starCorrect ? "bg-success/10" : "bg-destructive/10")}>
          <p className={cn("flex items-center gap-2 font-semibold", checked.starCorrect ? "text-success" : "text-destructive")}>
            {checked.starCorrect ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            {checked.starCorrect ? "Tepat! Potongan di posisi ★ benar." : "Belum tepat — potongan di posisi ★ salah."}
            {checked.starCorrect && !checked.fullCorrect && " (urutan kotak lain belum sempurna)"}
          </p>
          <p>
            Urutan lengkap: <span className="font-jp font-semibold">{buildFullSentence(drill)}</span>
          </p>
          <p className="text-muted-foreground">{drill.explanation_id}</p>
          <Button size="sm" variant="outline" onClick={reset}>
            <RotateCcw className="h-4 w-4" /> Coba lagi
          </Button>
        </div>
      )}
    </div>
  );
}
