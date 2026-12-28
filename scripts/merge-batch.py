#!/usr/bin/env python3
"""Merge materi Batch 2 dari lampiran markdown ke folder /data secara idempoten.

- Append kanji.n5 & bunpou.n5 tanpa menimpa data lama (deduplikasi berdasarkan id).
- Merge/isi kanji.n4, kanji.n3, bunpou.n4, bunpou.n3 (deduplikasi berdasarkan id).
- Simpan 3 paket ujian (jft-basic-02, jlpt-n4-sample, jlpt-n3-sample) tanpa
  menyentuh jft_paket_1.json maupun jlpt_n5_1.json.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
BATCH_MD = Path(
    "/home/antigravity/upload/2e7bb4d1-b444-4149-81bc-8354d359b7c7/batch_2_materi_n5_n4_n3_simulasi_jft_jlpt.md"
)

EXAM_TARGET = {
    "jft-basic-02": DATA / "exams" / "jft_paket_2.json",
    "jlpt-n4-sample": DATA / "exams" / "jlpt_n4_1.json",
    "jlpt-n3-sample": DATA / "exams" / "jlpt_n3_1.json",
}


def load_json(path: Path, default):
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def dump_json(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def merge_by_id(existing: list[dict], incoming: list[dict]) -> tuple[list[dict], int]:
    merged = list(existing)
    seen = {item["id"] for item in merged}
    added = 0
    for item in incoming:
        if item["id"] not in seen:
            merged.append(item)
            seen.add(item["id"])
            added += 1
    return merged, added


def main() -> None:
    text = BATCH_MD.read_text(encoding="utf-8")
    blocks = re.findall(r"```json\n(.*?)```", text, re.S)
    if not blocks:
        raise SystemExit("Blok JSON tidak ditemukan di file Batch 2.")
    batch = json.loads(blocks[0])

    for kind in ("kanji", "bunpou"):
        for level in ("n5", "n4", "n3"):
            target = DATA / kind / f"{level}.json"
            existing = load_json(target, [])
            incoming = batch.get(kind, {}).get(level, [])
            merged, added = merge_by_id(existing, incoming)
            dump_json(target, merged)
            print(f"{target.relative_to(ROOT)}: {len(existing)} -> {len(merged)} (+{added})")

    for exam in batch.get("exams", []):
        exam_id = exam["exam_id"]
        if exam_id not in EXAM_TARGET:
            print(f"SKIP exam tidak dikenal di mapping: {exam_id}")
            continue
        target = EXAM_TARGET[exam_id]
        dump_json(target, exam)
        q_count = sum(len(s["questions"]) for s in exam["sections"])
        print(f"{target.relative_to(ROOT)}: updated ({len(exam['sections'])} sesi, {q_count} soal)")


if __name__ == "__main__":
    main()
