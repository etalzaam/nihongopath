"use client";

import * as React from "react";
import { PageShell } from "@/components/page-shell";
import { KanaChart } from "@/components/kana/kana-chart";
import { KanaQuiz } from "@/components/kana/kana-quiz";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadKanaStats } from "@/lib/storage/local";
import type { KanaStat } from "@/lib/storage/types";

export default function KanaPage() {
  const [stats, setStats] = React.useState<Record<string, KanaStat>>({});
  React.useEffect(() => setStats(loadKanaStats()), []);

  return (
    <PageShell title="Modul 0 · Fondasi Kana" subtitle="Hafalkan Hiragana & Katakana: klik huruf untuk mendengar suara, lalu uji dengan kuis baca cepat.">
      <Tabs defaultValue="chart">
        <TabsList>
          <TabsTrigger value="chart">Tabel Kana</TabsTrigger>
          <TabsTrigger value="quiz">Kuis Baca Cepat</TabsTrigger>
        </TabsList>
        <TabsContent value="chart">
          <KanaChart stats={stats} />
        </TabsContent>
        <TabsContent value="quiz">
          <KanaQuiz onStats={setStats} />
        </TabsContent>
      </Tabs>
    </PageShell>
  );
}
