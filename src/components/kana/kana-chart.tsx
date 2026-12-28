"use client";

import * as React from "react";
import { kana } from "@/lib/data";
import type { KanaItem } from "@/lib/schemas";
import type { KanaStat } from "@/lib/storage/types";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";

type Script = "h" | "k";
type Cell = KanaItem | null;

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

/** Susun gojuon ke baris 5 kolom (a-i-u-e-o), termasuk celah pada baris ya & wa. */
function gojuonRows(items: KanaItem[]): Cell[][] {
  const byId = new Map(items.map((i) => [i.romaji, i]));
  const g = (r: string) => byId.get(r) ?? null;
  const main = chunk(items.slice(0, 35), 5);
  return [
    ...main,
    [g("ya"), null, g("yu"), null, g("yo")],
    items.slice(38, 43),
    [g("wa"), null, null, null, g("wo")],
    [g("n"), null, null, null, null],
  ];
}

function accuracyTone(s?: KanaStat): string {
  if (!s || s.correct + s.wrong === 0) return "";
  const acc = s.correct / (s.correct + s.wrong);
  if (acc >= 0.85) return "border-success/60 bg-success/10";
  if (acc >= 0.5) return "border-warning/60 bg-warning/10";
  return "border-destructive/60 bg-destructive/10";
}

function Section({ title, rows, script, cols, stats }: { title: string; rows: Cell[][]; script: Script; cols: number; stats: Record<string, KanaStat> }) {
  return (
    <section className="mb-8">
      <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <div className={cn("grid max-w-3xl gap-2", cols === 5 ? "grid-cols-5" : "grid-cols-3")}>
        {rows.flat().map((cell, i) =>
          cell ? (
            <button
              key={cell.id}
              onClick={() => void speak(cell.h, { rate: 0.8 })}
              title={`Putar suara "${cell.romaji}"`}
              className={cn(
                "group flex flex-col items-center rounded-lg border border-border bg-card py-2.5 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow cursor-pointer",
                accuracyTone(stats[cell.id]),
              )}
            >
              <span className="font-jp text-3xl leading-tight">{script === "h" ? cell.h : cell.k}</span>
              <span className="text-xs text-muted-foreground group-hover:text-primary">{cell.romaji}</span>
            </button>
          ) : (
            <div key={`blank-${i}`} />
          ),
        )}
      </div>
    </section>
  );
}

export function KanaChart({ stats }: { stats: Record<string, KanaStat> }) {
  const [script, setScript] = React.useState<Script>("h");
  const dakutenRows = chunk(kana.dakuten, 5);
  const yoonRows = chunk(kana.yoon, 3);

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <div className="inline-flex rounded-lg bg-muted p-1">
          {(["h", "k"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setScript(s)}
              className={cn("rounded-md px-4 py-1.5 text-sm font-medium cursor-pointer", script === s ? "bg-background shadow" : "text-muted-foreground")}
            >
              {s === "h" ? "ひらがな Hiragana" : "カタカナ Katakana"}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Warna kotak = akurasi kuismu (hijau ≥85%, kuning ≥50%, merah &lt;50%).</p>
      </div>
      <Card className="p-5">
        <Section title="Gojuon (清音)" rows={gojuonRows(kana.gojuon)} script={script} cols={5} stats={stats} />
        <Section title="Dakuten & Handakuten (濁音・半濁音)" rows={dakutenRows} script={script} cols={5} stats={stats} />
        <Section title="Yoon (拗音)" rows={yoonRows} script={script} cols={3} stats={stats} />
      </Card>
    </div>
  );
}
