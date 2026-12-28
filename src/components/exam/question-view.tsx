"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import type { Question } from "@/lib/schemas";
import { cn } from "@/lib/utils";
import { RichText } from "@/components/rich-text";
import { AudioPlayer } from "./audio-player";

export interface QuestionViewProps {
  question: Question;
  number: number;
  selected: number | undefined;
  onSelect: (idx: number) => void;
  /** Mode latihan: tampilkan benar/salah + pembahasan seketika. */
  instantFeedback: boolean;
  audioPlays: number;
  maxAudioPlays: number | null;
  onAudioPlay: () => void;
}

function Options({ q, selected, onSelect, instantFeedback }: Pick<QuestionViewProps, "selected" | "onSelect" | "instantFeedback"> & { q: Question }) {
  const revealed = instantFeedback && selected !== undefined;
  return (
    <div className="space-y-2.5">
      {q.options.map((opt, i) => {
        const isSel = selected === i;
        return (
          <button
            key={i}
            onClick={() => onSelect(i)}
            className={cn(
              "font-jp flex w-full items-center gap-3 rounded-lg border-2 px-4 py-3 text-left text-lg transition-colors cursor-pointer",
              !revealed && (isSel ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"),
              revealed && i === q.answer_index && "border-success bg-success/10",
              revealed && isSel && i !== q.answer_index && "border-destructive bg-destructive/10",
              revealed && !isSel && i !== q.answer_index && "border-border bg-card opacity-70",
            )}
          >
            <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-sans text-sm font-semibold", isSel ? "bg-primary text-white" : "bg-muted")}>{i + 1}</span>
            <span className="flex-1">{opt}</span>
            {revealed && i === q.answer_index && <Check className="h-5 w-5 text-success" />}
            {revealed && isSel && i !== q.answer_index && <X className="h-5 w-5 text-destructive" />}
          </button>
        );
      })}
    </div>
  );
}

export function QuestionView(props: QuestionViewProps) {
  const { question: q, number, selected, instantFeedback } = props;

  const body = (
    <div className="space-y-5">
      <div>
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Soal {number}</p>
        {q.instruction && <p className="mb-3 text-sm text-muted-foreground">{q.instruction}</p>}
        {q.question_type === "audio_choice" && (
          <div className="mb-4">
            <AudioPlayer question={q} plays={props.audioPlays} maxPlays={props.maxAudioPlays} onPlayStart={props.onAudioPlay} />
          </div>
        )}
        <p className="font-jp whitespace-pre-wrap text-xl leading-relaxed">
          <RichText text={q.prompt} />
        </p>
        {q.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={q.image_url} alt="Gambar soal" className="mt-3 max-h-64 rounded-lg border border-border" />
        )}
      </div>
      <Options q={q} selected={selected} onSelect={props.onSelect} instantFeedback={instantFeedback} />
      {instantFeedback && selected !== undefined && (
        <div className="rounded-lg border border-border bg-muted/50 p-4 text-sm">
          <p className="mb-1 font-semibold">Pembahasan</p>
          <p className="text-muted-foreground">{q.explanation_id}</p>
          {q.audio_script && (
            <details className="mt-2">
              <summary className="cursor-pointer text-primary">Lihat transkrip audio</summary>
              <p className="font-jp mt-1 whitespace-pre-wrap">{q.audio_script}</p>
            </details>
          )}
        </div>
      )}
    </div>
  );

  if (q.question_type === "reading_passage" && q.passage) {
    // Split-screen: teks bacaan di kiri, soal di kanan (layar desktop).
    return (
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="max-h-[70vh] overflow-y-auto rounded-xl border border-border bg-card p-5 lg:sticky lg:top-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Teks bacaan</p>
          <p className="font-jp whitespace-pre-wrap text-lg leading-loose">{q.passage}</p>
        </div>
        <div>{body}</div>
      </div>
    );
  }
  return <div className="max-w-3xl">{body}</div>;
}
