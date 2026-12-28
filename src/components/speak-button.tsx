"use client";

import { Volume2 } from "lucide-react";
import { speak } from "@/lib/speech";
import { cn } from "@/lib/utils";

export function SpeakButton({ text, className, label = "Putar suara" }: { text: string; className?: string; label?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        void speak(text);
      }}
      className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary cursor-pointer", className)}
    >
      <Volume2 className="h-4 w-4" />
    </button>
  );
}
