#!/usr/bin/env python3
"""Generate file audio MP3 untuk soal ujian dari field `audio_script`.

Membaca semua soal ber-`audio_script` di /data/exams/*.json lalu menyimpan MP3
ke /public/assets/audio/<q_id dengan '-' -> '_'>.mp3 (sesuai `audio_url` di JSON).

Suara (edge-tts):
  * ja-JP-NanamiNeural  -> perempuan (女 / A:) & narator
  * ja-JP-KeitaNeural   -> laki-laki (男 / B:)

Pemakaian:
  pip install edge-tts
  python3 scripts/generate-audio.py                 # buat yang belum ada
  python3 scripts/generate-audio.py --force         # timpa semua
  python3 scripts/generate-audio.py --only n5-ck-01 jft1-kh-01
  python3 scripts/generate-audio.py --dry-run       # hanya tampilkan rencana
"""
from __future__ import annotations

import argparse
import asyncio
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXAM_DIR = ROOT / "data" / "exams"
OUT_DIR = ROOT / "public" / "assets" / "audio"

VOICE_FEMALE = "ja-JP-NanamiNeural"
VOICE_MALE = "ja-JP-KeitaNeural"

SPEAKER_PATTERNS = [
    (re.compile(r"^(女|A|後輩)\s*[：:]\s*"), VOICE_FEMALE),
    (re.compile(r"^(男|B|先輩)\s*[：:]\s*"), VOICE_MALE),
]
EMPTY_BLANK = re.compile(r"[（(]\s*[　 ]*\s*[）)]")


def parse_script(script: str) -> list[tuple[str, str]]:
    """Pecah script menjadi [(voice, teks)] per baris."""
    segments: list[tuple[str, str]] = []
    for raw in script.splitlines():
        line = raw.strip()
        if not line:
            continue
        voice = VOICE_FEMALE  # narator default
        for pattern, v in SPEAKER_PATTERNS:
            if pattern.match(line):
                voice = v
                line = pattern.sub("", line)
                break
        line = EMPTY_BLANK.sub("", line).strip()  # blank "(　　)" tidak dibacakan
        if re.sub(r"[\s。、．，.!?！？「」]", "", line):  # lewati baris yang hanya tanda baca
            segments.append((voice, line))
    return segments


def collect_questions() -> list[dict]:
    items = []
    for path in sorted(EXAM_DIR.glob("*.json")):
        exam = json.loads(path.read_text(encoding="utf-8"))
        for section in exam["sections"]:
            for q in section["questions"]:
                if q.get("audio_script"):
                    items.append({"exam": exam["exam_id"], "q_id": q["q_id"], "script": q["audio_script"], "audio_url": q.get("audio_url")})
    return items


def target_path(item: dict) -> Path:
    # Pakai nama dari audio_url bila ada; jika tidak, turunkan dari q_id.
    if item["audio_url"]:
        return OUT_DIR / Path(item["audio_url"]).name
    return OUT_DIR / f"{item['q_id'].replace('-', '_')}.mp3"


async def synth(text: str, voice: str, rate: str) -> bytes:
    import edge_tts  # impor lambat agar --dry-run tidak butuh paket

    chunks = bytearray()
    communicate = edge_tts.Communicate(text, voice, rate=rate)
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            chunks.extend(chunk["data"])
    return bytes(chunks)


async def build(item: dict, rate: str) -> bytes:
    audio = bytearray()
    for voice, text in parse_script(item["script"]):
        audio.extend(await synth(text, voice, rate))
    return bytes(audio)


async def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--force", action="store_true", help="timpa file yang sudah ada")
    ap.add_argument("--only", nargs="*", help="hanya q_id tertentu")
    ap.add_argument("--rate", default="-10%", help='kecepatan bicara edge-tts, mis. "-10%%" (default)')
    ap.add_argument("--dry-run", action="store_true", help="tampilkan rencana tanpa memanggil edge-tts")
    args = ap.parse_args()

    items = collect_questions()
    if args.only:
        items = [i for i in items if i["q_id"] in set(args.only)]
    if not items:
        print("Tidak ada soal dengan audio_script yang cocok.")
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ok = skipped = failed = 0
    for item in items:
        out = target_path(item)
        segments = parse_script(item["script"])
        if out.exists() and not args.force:
            print(f"SKIP  {out.name} (sudah ada)")
            skipped += 1
            continue
        if args.dry_run:
            print(f"PLAN  {out.name}: {len(segments)} segmen ({item['exam']}/{item['q_id']})")
            continue
        try:
            data = await build(item, args.rate)
            if not data:
                raise RuntimeError("audio kosong")
            out.write_bytes(data)
            print(f"OK    {out.name} ({len(data) // 1024} KB, {len(segments)} segmen)")
            ok += 1
        except Exception as exc:  # noqa: BLE001 - tampilkan error per file lalu lanjut
            print(f"FAIL  {out.name}: {exc}", file=sys.stderr)
            failed += 1

    if not args.dry_run:
        print(f"\nSelesai: {ok} dibuat, {skipped} dilewati, {failed} gagal.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
