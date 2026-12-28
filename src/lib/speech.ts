/** Utilitas TTS (Web Speech API, ja-JP) dan parser audio_script ujian. */

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pickJapaneseVoice(gender?: "female" | "male"): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("ja"));
  if (!voices.length) return undefined;
  if (gender) {
    const hint = gender === "female" ? /(female|nanami|kyoko|haruka|ayumi|o-ren)/i : /(male|keita|otoya|ichiro|hattori)/i;
    const m = voices.find((v) => hint.test(v.name) && !(gender === "male" && /female/i.test(v.name)));
    if (m) return m;
  }
  return voices[0];
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}

/** Ucapkan teks Jepang. Mengembalikan Promise yang selesai saat ucapan berakhir. */
export function speak(text: string, opts: { rate?: number; gender?: "female" | "male"; pitch?: number } = {}): Promise<void> {
  return new Promise((resolve) => {
    if (!speechSupported()) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    u.rate = opts.rate ?? 0.9;
    u.pitch = opts.pitch ?? 1;
    const voice = pickJapaneseVoice(opts.gender);
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

export interface ScriptLine {
  speaker: "female" | "male" | "narrator";
  text: string;
}

const SPEAKER_PREFIX: [RegExp, ScriptLine["speaker"]][] = [
  [/^(女|A|後輩)\s*[：:]\s*/, "female"],
  [/^(男|B|先輩)\s*[：:]\s*/, "male"],
];

/**
 * Pecah audio_script menjadi baris per pembicara.
 * `女：`/`A:` -> suara perempuan, `男：`/`B:` -> laki-laki, lainnya narator.
 * Tanda blank "(　　)" dihapus karena tidak dibacakan.
 */
export function parseAudioScript(script: string): ScriptLine[] {
  return script
    .split(/\n+/)
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((raw) => {
      let speaker: ScriptLine["speaker"] = "narrator";
      let text = raw;
      for (const [re, who] of SPEAKER_PREFIX) {
        if (re.test(raw)) {
          speaker = who;
          text = raw.replace(re, "");
          break;
        }
      }
      text = text.replace(/[（(]\s*[　 ]*\s*[）)]/g, "").trim();
      return { speaker, text };
    })
    .filter((l) => l.text.replace(/[\s。、．，.!?！？「」]/g, "").length > 0);
}

/** Bacakan seluruh script (fallback saat MP3 belum tersedia). */
export async function speakScript(script: string, rate = 0.9, shouldStop?: () => boolean): Promise<void> {
  for (const line of parseAudioScript(script)) {
    if (shouldStop?.()) return;
    await speak(line.text, {
      rate,
      gender: line.speaker === "male" ? "male" : "female",
      pitch: line.speaker === "male" ? 0.8 : 1.05,
    });
  }
}
