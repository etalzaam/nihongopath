"use client";

import * as React from "react";
import { Play } from "lucide-react";
import { cardStatus, type CardStatus } from "@/engine/srs";
import { kanjiByLevel, LEVELS } from "@/lib/data";
import type { Kanji, Level } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { PageShell } from "@/components/page-shell";
import { useProgress } from "@/components/progress-provider";
import { ReviewSession, type ReviewItem } from "@/components/review-session";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type StatusFilter = "all" | CardStatus;

const STATUS_LABEL: Record<StatusFilter, string> = {
  all: "Semua",
  new: "Baru",
  due: "Jatuh tempo",
  learning: "Dipelajari",
  mastered: "Dikuasai",
};

const STATUS_TILE: Record<CardStatus, string> = {
  new: "border-border",
  due: "border-warning bg-warning/10",
  learning: "border-secondary/40 bg-secondary/5",
  mastered: "border-success bg-success/10",
};

const SESSION_CAP = 20;

export default function KanjiPage() {
  const { getState } = useProgress();
  const [level, setLevel] = React.useState<Level>("N5");
  const [status, setStatus] = React.useState<StatusFilter>("all");
  const [session, setSession] = React.useState<{ items: ReviewItem[]; title: string } | null>(null);
  const now = new Date();

  React.useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("level");
    if (param === "N5" || param === "N4" || param === "N3") {
      setLevel(param);
    }
  }, []);

  const cards = kanjiByLevel[level].map((k) => ({ k, st: cardStatus(getState("kanji", k.id), now) }));
  const filtered = cards.filter((c) => status === "all" || c.st === status);
  const counts = cards.reduce(
    (a, c) => ({ ...a, [c.st]: a[c.st] + 1 }),
    { new: 0, due: 0, learning: 0, mastered: 0 } as Record<CardStatus, number>,
  );

  const startSession = () => {
    // Prioritaskan yang jatuh tempo, lalu kartu baru; sisanya hanya jika filter eksplisit.
    const rank: Record<CardStatus, number> = { due: 0, new: 1, learning: 2, mastered: 3 };
    const ordered = [...filtered].sort((a, b) => rank[a.st] - rank[b.st]);
    const picked = (status === "all" ? ordered.filter((c) => c.st === "due" || c.st === "new") : ordered).slice(0, SESSION_CAP);
    if (picked.length === 0) return;
    setSession({ items: picked.map((c) => ({ type: "kanji", id: c.k.id })), title: `Kanji ${level}` });
  };

  if (session) {
    return (
      <PageShell>
        <ReviewSession items={session.items} title={session.title} onExit={() => setSession(null)} />
      </PageShell>
    );
  }

  const startable = (status === "all" ? counts.due + counts.new : filtered.length) > 0;

  return (
    <PageShell
      title="Modul 1 · Kanji Flashcard + Hyougen"
      subtitle="Belajar kanji dengan Spaced Repetition (SM-2). Klik kartu untuk membalik, nilai dengan Lagi / Sulit / Baik / Mudah."
      actions={
        <Button onClick={startSession} disabled={!startable}>
          <Play className="h-4 w-4" /> Mulai sesi{startable ? ` (maks ${SESSION_CAP})` : ""}
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="inline-flex rounded-lg bg-muted p-1">
          {LEVELS.map((l) => (
            <button
              key={l}
              onClick={() => setLevel(l)}
              className={cn("rounded-md px-4 py-1.5 text-sm font-medium cursor-pointer", level === l ? "bg-background shadow" : "text-muted-foreground")}
            >
              {l} <span className="text-xs opacity-60">({kanjiByLevel[l].length})</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(STATUS_LABEL) as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={cn("rounded-full border px-3 py-1 text-xs font-medium cursor-pointer", status === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted")}
            >
              {STATUS_LABEL[s]}
              {s !== "all" && <span className="ml-1 opacity-70">{counts[s]}</span>}
            </button>
          ))}
        </div>
      </div>

      {kanjiByLevel[level].length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-muted-foreground">
          Materi kanji {level} belum tersedia. Tambahkan entri ke <code>/data/kanji/{level.toLowerCase()}.json</code> (struktur sama dengan n5.json) lalu muat ulang.
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Tidak ada kartu dengan status “{STATUS_LABEL[status]}”.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {filtered.map(({ k, st }) => (
            <KanjiTile key={k.id} kanji={k} status={st} onOpen={() => setSession({ items: [{ type: "kanji", id: k.id }], title: `Kanji ${k.kanji}` })} />
          ))}
        </div>
      )}
    </PageShell>
  );
}

function KanjiTile({ kanji, status, onOpen }: { kanji: Kanji; status: CardStatus; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className={cn("flex flex-col items-center gap-1 rounded-xl border-2 bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow cursor-pointer", STATUS_TILE[status])}>
      <span className="font-jp text-5xl leading-none">{kanji.kanji}</span>
      <span className="mt-1 text-sm font-medium">{kanji.meaning_id}</span>
      <Badge variant={status === "mastered" ? "success" : status === "due" ? "warning" : "secondary"}>{STATUS_LABEL[status]}</Badge>
    </button>
  );
}
