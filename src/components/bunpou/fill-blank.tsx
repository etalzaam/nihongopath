"use client";

import * as React from "react";
import { Check, X } from "lucide-react";
import type { FillBlankDrill } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export function FillBlankQuestion({ drill, onResult }: { drill: FillBlankDrill; onResult: (correct: boolean) => void }) {
  const [picked, setPicked] = React.useState<number | null>(null);
  const answered = picked !== null;
  const correct = picked === drill.answer_index;

  return (
    <div className="space-y-4">
      <p className="font-jp whitespace-pre-wrap text-xl leading-relaxed">{drill.prompt}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {drill.options.map((o, i) => (
          <button
            key={i}
            disabled={answered}
            onClick={() => {
              setPicked(i);
              onResult(i === drill.answer_index);
            }}
            className={cn(
              "font-jp flex items-center gap-3 rounded-lg border border-border px-4 py-3 text-left text-lg transition-colors cursor-pointer",
              !answered && "hover:border-primary hover:bg-primary/5",
              answered && i === drill.answer_index && "border-success bg-success/10",
              answered && i === picked && i !== drill.answer_index && "border-destructive bg-destructive/10",
            )}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted font-sans text-xs">{i + 1}</span>
            {o}
          </button>
        ))}
      </div>
      {answered && (
        <div className={cn("rounded-lg p-4 text-sm", correct ? "bg-success/10" : "bg-destructive/10")}>
          <p className={cn("mb-1 flex items-center gap-2 font-semibold", correct ? "text-success" : "text-destructive")}>
            {correct ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            {correct ? "Benar!" : <>Salah. Jawaban: <span className="font-jp">{drill.options[drill.answer_index]}</span></>}
          </p>
          <p className="text-muted-foreground">{drill.explanation_id}</p>
        </div>
      )}
    </div>
  );
}
