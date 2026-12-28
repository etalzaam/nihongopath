"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PartyPopper } from "lucide-react";
import { isDue } from "@/engine/srs";
import { getKanaById, getKanjiById } from "@/lib/data";
import { PageShell } from "@/components/page-shell";
import { ReviewSession, type ReviewItem } from "@/components/review-session";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useProgress } from "@/components/progress-provider";

export default function ReviewPage() {
  const router = useRouter();
  const { srs, ready } = useProgress();
  // Antrean dibekukan sekali saat halaman siap, agar tidak berubah selama sesi berlangsung.
  const [items, setItems] = React.useState<ReviewItem[] | null>(null);

  React.useEffect(() => {
    if (!ready || items) return;
    const now = new Date();
    const due = [...srs.values()]
      .filter((r) => (r.item_type === "kanji" || r.item_type === "kana") && isDue(r, now))
      .filter((r) => (r.item_type === "kanji" ? getKanjiById(r.item_id) : getKanaById(r.item_id)))
      .sort((a, b) => a.next_review_at.localeCompare(b.next_review_at))
      .map((r): ReviewItem => ({ type: r.item_type, id: r.item_id }));
    setItems(due);
  }, [ready, srs, items]);

  return (
    <PageShell waitForReady title="Review SRS Hari Ini" subtitle="Kartu Kana & Kanji yang jatuh tempo.">
      {items === null ? null : items.length === 0 ? (
        <Card className="mx-auto flex max-w-xl flex-col items-center gap-3 p-10 text-center">
          <PartyPopper className="h-12 w-12 text-primary" />
          <h2 className="text-xl font-bold">Tidak ada kartu jatuh tempo 🎉</h2>
          <p className="text-muted-foreground">Pelajari kartu baru di modul Kanji atau Kana, lalu kembali besok.</p>
          <div className="flex gap-2">
            <Button asChild>
              <Link href="/kanji">Belajar Kanji</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/kana">Latihan Kana</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <ReviewSession items={items} title="Review hari ini" onExit={() => router.push("/")} />
      )}
    </PageShell>
  );
}
