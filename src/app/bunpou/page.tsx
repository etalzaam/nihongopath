"use client";

import * as React from "react";
import { cardStatus } from "@/engine/srs";
import { bunpouByLevel, LEVELS } from "@/lib/data";
import type { Bunpou, Level } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { DrillRunner } from "@/components/bunpou/drill-runner";
import { PageShell } from "@/components/page-shell";
import { useProgress } from "@/components/progress-provider";
import { SpeakButton } from "@/components/speak-button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function BunpouPage() {
  const { getState } = useProgress();
  const [level, setLevel] = React.useState<Level>("N5");
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  const list = bunpouByLevel[level];
  const selected = list.find((b) => b.id === selectedId) ?? list[0];
  const now = new Date();

  return (
    <PageShell title="Modul 2 · Lab Bunpou" subtitle="Pelajari pola tata bahasa lalu uji lewat latihan isian rumpang dan susun kalimat ★.">
      <div className="mb-4 inline-flex rounded-lg bg-muted p-1">
        {LEVELS.map((l) => (
          <button
            key={l}
            onClick={() => {
              setLevel(l);
              setSelectedId(null);
            }}
            className={cn("rounded-md px-4 py-1.5 text-sm font-medium cursor-pointer", level === l ? "bg-background shadow" : "text-muted-foreground")}
          >
            {l} <span className="text-xs opacity-60">({bunpouByLevel[l].length})</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Pola {level} belum tersedia. Tambahkan entri ke <code>/data/bunpou/{level.toLowerCase()}.json</code>.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="space-y-1.5 lg:max-h-[75vh] lg:overflow-y-auto lg:pr-1">
            {list.map((b) => {
              const st = cardStatus(getState("bunpou", b.id), now);
              return (
                <button
                  key={b.id}
                  onClick={() => setSelectedId(b.id)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer",
                    selected?.id === b.id ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-muted",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-jp truncate font-medium">{b.pattern}</p>
                    <p className="truncate text-xs text-muted-foreground">{b.meaning_id}</p>
                  </div>
                  {st === "due" && <Badge variant="warning">Ulangi</Badge>}
                  {(st === "learning" || st === "mastered") && <Badge variant="success">✓</Badge>}
                </button>
              );
            })}
          </aside>
          {selected && <BunpouDetail key={selected.id} bunpou={selected} />}
        </div>
      )}
    </PageShell>
  );
}

function BunpouDetail({ bunpou }: { bunpou: Bunpou }) {
  const [furigana, setFurigana] = React.useState(true);
  return (
    <Card className="p-5">
      <div className="mb-4">
        <Badge variant="outline">{bunpou.level}</Badge>
        <h2 className="font-jp mt-2 text-2xl font-bold">{bunpou.pattern}</h2>
        <p className="text-muted-foreground">{bunpou.meaning_id}</p>
      </div>
      <Tabs defaultValue="materi">
        <TabsList>
          <TabsTrigger value="materi">Materi</TabsTrigger>
          <TabsTrigger value="latihan">Latihan ({bunpou.drills.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="materi" className="space-y-5">
          <section>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Rumus sambungan</h3>
            <p className="font-jp rounded-lg bg-muted px-4 py-3">{bunpou.connection}</p>
          </section>
          {bunpou.notes_id && (
            <section>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Catatan nuansa</h3>
              <p className="rounded-lg border-l-4 border-warning bg-warning/5 px-4 py-3 text-sm">{bunpou.notes_id}</p>
            </section>
          )}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contoh kalimat</h3>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={furigana} onChange={(e) => setFurigana(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
                Furigana {furigana ? "On" : "Off"}
              </label>
            </div>
            <ul className="space-y-3">
              {bunpou.examples.map((ex) => (
                <li key={ex.jp} className="flex items-start gap-2 rounded-lg border border-border p-3">
                  <div className="flex-1">
                    <p className="font-jp text-lg">{ex.jp}</p>
                    {furigana && <p className="font-jp text-sm text-primary">{ex.reading}</p>}
                    <p className="text-sm text-muted-foreground">{ex.meaning_id}</p>
                  </div>
                  <SpeakButton text={ex.jp} />
                </li>
              ))}
            </ul>
          </section>
        </TabsContent>

        <TabsContent value="latihan">
          <DrillRunner bunpou={bunpou} />
        </TabsContent>
      </Tabs>
    </Card>
  );
}
