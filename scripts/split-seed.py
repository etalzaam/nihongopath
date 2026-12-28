#!/usr/bin/env python3
"""Memecah scripts/seed-data.json ke file modular di /data.

Selain memecah seed apa adanya, skrip ini melengkapi:
  * kana.json  -> menambah Dakuten & Yoon (seed hanya berisi Gojuon)
  * kanji/bunpou N4 & N3 -> placeholder array kosong (struktur valid)
  * exams -> melengkapi sesi JFT Paket 1 dan menambah sampel JFT Paket 2,
             JLPT N4 dan JLPT N3 agar semua paket bisa dijalankan simulator.

Jalankan ulang: python3 scripts/split-seed.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEED = json.loads((Path(__file__).parent / "seed-data.json").read_text(encoding="utf-8"))
DATA = ROOT / "data"


def dump(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote", path.relative_to(ROOT))


# ----------------------------------------------------------------- KANA
HIRA_DAKU = "が ぎ ぐ げ ご ざ じ ず ぜ ぞ だ ぢ づ で ど ば び ぶ べ ぼ ぱ ぴ ぷ ぺ ぽ".split()
KATA_DAKU = "ガ ギ グ ゲ ゴ ザ ジ ズ ゼ ゾ ダ ヂ ヅ デ ド バ ビ ブ ベ ボ パ ピ プ ペ ポ".split()
ROMAJI_DAKU = "ga gi gu ge go za ji zu ze zo da ji zu de do ba bi bu be bo pa pi pu pe po".split()
# ぢ / づ berbagi romaji dengan じ / ず -> beri id unik & romaji alternatif
DAKU_ID_OVERRIDE = {"ぢ": ("di", ["di"]), "づ": ("du", ["du"])}
DAKU_ALT = {"じ": ["zi"]}

HIRA_YOON_BASE = {"き": "ky", "し": "sh", "ち": "ch", "に": "ny", "ひ": "hy", "み": "my", "り": "ry", "ぎ": "gy", "じ": "j", "び": "by", "ぴ": "py"}
KATA_YOON_BASE = {"き": "キ", "し": "シ", "ち": "チ", "に": "ニ", "ひ": "ヒ", "み": "ミ", "り": "リ", "ぎ": "ギ", "じ": "ジ", "び": "ビ", "ぴ": "ピ"}
SMALL_H = {"a": "ゃ", "u": "ゅ", "o": "ょ"}
SMALL_K = {"a": "ャ", "u": "ュ", "o": "ョ"}
YOON_ALT = {"sha": ["sya"], "shu": ["syu"], "sho": ["syo"], "cha": ["tya"], "chu": ["tyu"], "cho": ["tyo"], "ja": ["jya", "zya"], "ju": ["jyu", "zyu"], "jo": ["jyo", "zyo"]}

kana = {"gojuon": [], "dakuten": [], "yoon": []}
for item in SEED["kana"]["gojuon"]:
    kana["gojuon"].append({"id": f"kana-{item['romaji']}", **item})

for h, k, r in zip(HIRA_DAKU, KATA_DAKU, ROMAJI_DAKU):
    kid, alt = DAKU_ID_OVERRIDE.get(h, (r, DAKU_ALT.get(h)))
    entry = {"id": f"kana-{kid}", "romaji": r, "h": h, "k": k}
    if alt:
        entry["alt"] = alt
    kana["dakuten"].append(entry)

for base_h, cons in HIRA_YOON_BASE.items():
    for v in "auo":
        romaji = (cons + v) if cons != "j" else ("j" + v)
        entry = {"id": f"kana-{romaji}", "romaji": romaji, "h": base_h + SMALL_H[v], "k": KATA_YOON_BASE[base_h] + SMALL_K[v]}
        if romaji in YOON_ALT:
            entry["alt"] = YOON_ALT[romaji]
        kana["yoon"].append(entry)

dump(DATA / "kana" / "kana.json", kana)

# ------------------------------------------------------- KANJI & BUNPOU
dump(DATA / "kanji" / "n5.json", SEED["kanji"]["n5"])
dump(DATA / "kanji" / "n4.json", [])  # placeholder valid: tambah entri kanji-n4-001 dst.
dump(DATA / "kanji" / "n3.json", [])
dump(DATA / "bunpou" / "n5.json", SEED["bunpou"]["n5"])
dump(DATA / "bunpou" / "n4.json", [])
dump(DATA / "bunpou" / "n3.json", [])

# ---------------------------------------------------------------- EXAMS


def q(q_id, qtype, instruction, prompt, options, answer, explanation, passage=None, audio_script=None):
    return {
        "q_id": q_id,
        "question_type": qtype,
        "instruction": instruction,
        "passage": passage,
        "image_url": None,
        "audio_url": f"/assets/audio/{q_id.replace('-', '_')}.mp3" if qtype == "audio_choice" else None,
        "audio_script": audio_script,
        "prompt": prompt,
        "options": options,
        "answer_index": answer,
        "explanation_id": explanation,
    }


def listening(q_id, script, prompt, options, answer, explanation, instruction="Dengarkan percakapan lalu pilih jawaban yang benar."):
    return q(q_id, "audio_choice", instruction, prompt, options, answer, explanation, audio_script=script)


def reading(q_id, passage, prompt, options, answer, explanation, instruction="Baca teks berikut lalu pilih jawaban yang tepat."):
    return q(q_id, "reading_passage", instruction, prompt, options, answer, explanation, passage=passage)


def mc(q_id, instruction, prompt, options, answer, explanation):
    return q(q_id, "multiple_choice", instruction, prompt, options, answer, explanation)


exams_seed = {e["exam_id"]: e for e in SEED["exams"]}

# --- JLPT N5 (seed apa adanya)
dump(DATA / "exams" / "jlpt_n5_1.json", exams_seed["jlpt-n5-sample"])

# --- JFT Paket 1: seed memiliki 2 sesi; lengkapi Choukai & Dokkai
jft1 = exams_seed["jft-basic-01"]
jft1["sections"].append({
    "section_id": "choukai", "name": "Choukai (Mendengarkan)", "time_minutes": 15,
    "questions": [
        listening("jft1-ck-01",
                  "女：すみません、この電車は新宿に行きますか。\n男：いいえ、新宿には行きません。次の電車に乗ってください。\n質問：この電車は新宿に行きますか。",
                  "この電車は新宿に行きますか。",
                  ["はい、行きます", "いいえ、行きません", "わかりません", "次の駅で降ります"], 1,
                  "Laki-laki menjawab 'いいえ、新宿には行きません' (tidak, kereta ini tidak ke Shinjuku) dan menyuruh naik kereta berikutnya."),
        listening("jft1-ck-02",
                  "男：すみません、会議は何時からですか。\n女：午後２時からです。\n男：場所は三階の会議室ですか。\n女：いいえ、二階の会議室です。\n質問：会議はどこでありますか。",
                  "会議はどこでありますか。",
                  ["一階の会議室", "二階の会議室", "三階の会議室", "食堂"], 1,
                  "Saat ditanya apakah di lantai 3, perempuan menjawab 'いいえ、二階の会議室です' (bukan, di ruang rapat lantai 2)."),
    ],
})
jft1["sections"].append({
    "section_id": "dokkai", "name": "Dokkai (Membaca)", "time_minutes": 15,
    "questions": [
        reading("jft1-dk-01",
                "【お知らせ】\n図書館は 月曜日が 休みです。\n火曜日から 金曜日は 午前９時から 午後７時まで 開いています。\n土曜日と 日曜日は 午後５時に 閉まります。",
                "水曜日の 図書館は 何時まで 開いていますか。",
                ["午後５時まで", "午後７時まで", "午前９時まで", "休みです"], 1,
                "Selasa–Jumat buka pukul 09.00 sampai 19.00 (午後７時), sehingga hari Rabu tutup pukul 19.00."),
        reading("jft1-dk-02",
                "田中さん\n\nあしたの 会議は 午後２時に 変わりました。前は 午後３時でした。\n場所は 同じ ３０１号室です。\n\n山田",
                "あしたの 会議は 何時に 始まりますか。",
                ["午後１時", "午後２時", "午後３時", "午後４時"], 1,
                "Rapat berubah dari pukul 3 menjadi 午後２時 (pukul 2 siang)."),
    ],
})
dump(DATA / "exams" / "jft_paket_1.json", jft1)

# --- JFT Paket 2 (sampel baru)
jft2 = {
    "exam_id": "jft-basic-02", "exam_type": "JFT_BASIC",
    "title": "Simulasi JFT-Basic Paket 2 (Sampel)",
    "total_time_minutes": 60, "passing_score": 200, "max_score": 250,
    "sections": [
        {"section_id": "moji_goi", "name": "Moji to Goi (Huruf & Kosakata)", "time_minutes": 15, "questions": [
            mc("jft2-mg-01", "Pilih cara baca yang tepat untuk kata yang digarisbawahi.",
               "<u>駅</u>で 友達に 会います。", ["えき", "みせ", "まち", "いえ"], 0,
               "駅 dibaca えき (stasiun)."),
            mc("jft2-mg-02", "Pilih kata yang paling tepat untuk mengisi (　　).",
               "(　　) で 本を 借りました。", ["図書館", "病院", "郵便局", "銀行"], 0,
               "Meminjam buku (本を借りる) dilakukan di 図書館 (perpustakaan)."),
        ]},
        {"section_id": "kaiwa_hyougen", "name": "Kaiwa to Hyougen (Percakapan & Ungkapan)", "time_minutes": 15, "questions": [
            q("jft2-kh-01", "audio_choice", "Pilih ungkapan yang paling tepat untuk mengisi (　　).",
              "A: 今日は ありがとうございました。\nB: (　　)。",
              ["どういたしまして", "いってきます", "ただいま", "いただきます"], 0,
              "Balasan standar untuk ucapan terima kasih adalah 'どういたしまして' (sama-sama).",
              audio_script="A: 今日は ありがとうございました。\nB: どういたしまして。"),
        ]},
        {"section_id": "choukai", "name": "Choukai (Mendengarkan)", "time_minutes": 15, "questions": [
            listening("jft2-ck-01",
                      "男：今日は何で会社に来ましたか。\n女：いつもは電車ですが、今日は雨なのでバスで来ました。\n質問：女の人は今日何で会社に来ましたか。",
                      "女の人は今日何で会社に来ましたか。",
                      ["電車", "バス", "車", "自転車"], 1,
                      "Biasanya naik kereta, tetapi hari ini hujan sehingga naik bus (バス)."),
        ]},
        {"section_id": "dokkai", "name": "Dokkai (Membaca)", "time_minutes": 15, "questions": [
            reading("jft2-dk-01",
                    "私は 毎朝 ６時に 起きます。７時に 朝ごはんを 食べて、８時に 家を 出ます。会社まで 電車で ３０分 かかります。",
                    "この 人は 何時に 家を 出ますか。",
                    ["６時", "７時", "８時", "９時"], 2,
                    "Tertulis 8時に家を出ます (keluar rumah pukul 8)."),
        ]},
    ],
}
dump(DATA / "exams" / "jft_paket_2.json", jft2)

# --- JLPT N4 (sampel)
n4 = {
    "exam_id": "jlpt-n4-sample", "exam_type": "JLPT_N4", "title": "Mini Sampel JLPT N4",
    "total_time_minutes": 125, "passing_score": 90, "max_score": 180,
    "sections": [
        {"section_id": "moji_goi", "name": "Moji-Goi (Huruf & Kosakata)", "time_minutes": 30, "questions": [
            mc("n4-mg-01", "Pilih cara baca yang tepat untuk kata yang digarisbawahi.",
               "いろいろな <u>経験</u>が あります。", ["けいけん", "きょうけん", "けいげん", "きょけん"], 0,
               "経験 dibaca けいけん (pengalaman)."),
        ]},
        {"section_id": "dokkai", "name": "Bunpou & Dokkai (Tata Bahasa & Membaca)", "time_minutes": 60, "questions": [
            reading("n4-dk-01",
                    "田中さんへ\n\n来週の金曜日に、会社のみんなで食事に行きます。場所は駅前のレストランです。６時に会社の前に集まってください。\n行けない人は、水曜日までに私に連絡してください。\n\n山本",
                    "行けない人は どうしなければなりませんか。",
                    ["金曜日に 山本さんに 連絡する", "水曜日までに 山本さんに 連絡する", "６時に 会社の前に 集まる", "レストランに 電話する"], 1,
                    "Yang tidak bisa hadir harus menghubungi Yamamoto paling lambat hari Rabu (水曜日までに)."),
        ]},
        {"section_id": "choukai", "name": "Choukai (Mendengarkan)", "time_minutes": 35, "questions": [
            listening("n4-ck-01",
                      "女：山田さん、会議の資料はもうコピーしましたか。\n男：いいえ、まだです。これからします。\n女：会議は１０時からですから、９時半までにお願いします。\n男：わかりました。\n質問：男の人は何時までに資料をコピーしますか。",
                      "男の人は何時までに資料をコピーしますか。",
                      ["９時", "９時半", "１０時", "１０時半"], 1,
                      "Perempuan meminta salinan selesai '９時半までに' (paling lambat pukul 9.30)."),
        ]},
    ],
}
dump(DATA / "exams" / "jlpt_n4_1.json", n4)

# --- JLPT N3 (sampel)
n3 = {
    "exam_id": "jlpt-n3-sample", "exam_type": "JLPT_N3", "title": "Mini Sampel JLPT N3",
    "total_time_minutes": 140, "passing_score": 95, "max_score": 180,
    "sections": [
        {"section_id": "moji_goi", "name": "Gengo Chishiki (Huruf, Kosakata & Tata Bahasa)", "time_minutes": 30, "questions": [
            mc("n3-mg-01", "Pilih cara baca yang tepat untuk kata yang digarisbawahi.",
               "彼は 会議に <u>遅刻</u>しました。", ["ちこく", "ちかく", "おそこく", "ちてい"], 0,
               "遅刻 dibaca ちこく (terlambat)."),
            mc("n3-mg-02", "Pilih jawaban yang paling tepat untuk mengisi (　　).",
               "あの 店は 安い (　　)、味も いいです。", ["うえに", "ために", "ように", "ことに"], 0,
               "〜うえに = 'selain ~, juga ~' → 安いうえに、味もいい (sudah murah, rasanya pun enak)."),
        ]},
        {"section_id": "dokkai", "name": "Dokkai (Membaca)", "time_minutes": 70, "questions": [
            reading("n3-dk-01",
                    "最近、電子書籍を読む人が増えている。スマートフォンやタブレットがあれば、いつでもどこでも本が読めるからだ。しかし、私は紙の本のほうが好きだ。ページをめくる感じや、紙のにおいが好きだからである。",
                    "筆者が紙の本のほうが好きな理由は何か。",
                    ["いつでもどこでも読めるから", "値段が安いから", "ページをめくる感じやにおいが好きだから", "スマートフォンを持っていないから"], 2,
                    "Penulis menyebut alasannya: suka sensasi membalik halaman dan aroma kertas."),
        ]},
        {"section_id": "choukai", "name": "Choukai (Mendengarkan)", "time_minutes": 40, "questions": [
            listening("n3-ck-01",
                      "男：来週の出張のことですが、新幹線の切符はもう取りましたか。\n女：いいえ、まだです。今日の午後に駅で買おうと思っています。\n男：それなら、インターネットで予約したほうが安いですよ。\n女：そうですか。じゃあ、そうします。\n質問：女の人はこれからどうしますか。",
                      "女の人はこれからどうしますか。",
                      ["駅で切符を買う", "インターネットで予約する", "出張をやめる", "男の人に切符を頼む"], 1,
                      "Setelah disarankan memesan lewat internet karena lebih murah, perempuan menjawab 'じゃあ、そうします'."),
        ]},
    ],
}
dump(DATA / "exams" / "jlpt_n3_1.json", n3)
