"use client";

import * as React from "react";
import { Headphones, Loader2, Play, Square } from "lucide-react";
import { speechSupported, speakScript, stopSpeaking } from "@/lib/speech";
import type { Question } from "@/lib/schemas";
import { Button } from "@/components/ui/button";

/**
 * Pemutar audio soal Choukai/Kaiwa.
 * - Mode ketat: hanya boleh diputar 1x (`playsAllowed = 1`).
 * - Mode latihan: bebas diulang.
 * - Jika file MP3 tidak ada/gagal dimuat -> fallback otomatis ke Web Speech API (membaca `audio_script`).
 */
export function AudioPlayer({
  question,
  plays,
  maxPlays,
  onPlayStart,
}: {
  question: Question;
  plays: number;
  maxPlays: number | null; // null = bebas
  onPlayStart: () => void;
}) {
  const [state, setState] = React.useState<"idle" | "loading" | "playing">("idle");
  const [source, setSource] = React.useState<"mp3" | "tts" | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const cancelledRef = React.useRef(false);

  const stop = React.useCallback(() => {
    cancelledRef.current = true;
    audioRef.current?.pause();
    audioRef.current = null;
    stopSpeaking();
    setState("idle");
  }, []);

  // Hentikan audio saat soal berganti / komponen dilepas.
  React.useEffect(() => {
    cancelledRef.current = false;
    return () => stop();
  }, [question.q_id, stop]);

  const exhausted = maxPlays !== null && plays >= maxPlays;

  const play = async () => {
    if (exhausted || state !== "idle") return;
    cancelledRef.current = false;
    onPlayStart();
    setState("loading");

    const fallbackToTts = async () => {
      if (!question.audio_script || !speechSupported()) {
        setState("idle");
        return;
      }
      setSource("tts");
      setState("playing");
      await speakScript(question.audio_script, 0.9, () => cancelledRef.current);
      if (!cancelledRef.current) setState("idle");
    };

    if (!question.audio_url) return fallbackToTts();

    try {
      const audio = new Audio(question.audio_url);
      audioRef.current = audio;
      audio.onended = () => {
        if (!cancelledRef.current) setState("idle");
      };
      await audio.play(); // menolak jika file 404 / format tidak didukung
      setSource("mp3");
      setState("playing");
    } catch {
      audioRef.current = null;
      await fallbackToTts();
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/50 p-4">
      <Headphones className="h-6 w-6 text-primary" />
      {state === "playing" ? (
        <Button variant="outline" onClick={stop} disabled={maxPlays !== null}>
          <Square className="h-4 w-4" /> Hentikan
        </Button>
      ) : (
        <Button onClick={play} disabled={exhausted || state === "loading"}>
          {state === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {exhausted ? "Audio sudah diputar" : plays > 0 ? "Putar ulang" : "Putar audio"}
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        {maxPlays === null ? "Mode latihan: audio boleh diputar berulang." : `Mode ujian ketat: audio hanya dapat diputar ${maxPlays}x (${Math.min(plays, maxPlays)}/${maxPlays}).`}
        {source === "tts" && " · Memakai suara bawaan browser (file MP3 belum tersedia)."}
      </p>
    </div>
  );
}
