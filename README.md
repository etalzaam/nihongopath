# NihongoPath — Belajar Bahasa Jepang (0 → JLPT N3) + Simulator CBT

Aplikasi web berbahasa Indonesia: Kana, Kanji + Hyougen dengan SRS (SM-2), Lab Bunpou (termasuk soal susun kalimat ★), dan simulator ujian CBT JFT-Basic & JLPT N5/N4/N3.

**Stack:** Next.js 15 (App Router) · TypeScript strict · Tailwind CSS v4 + komponen gaya shadcn/ui · Lucide · Zod · Zustand · Vitest · Supabase (opsional).

## Menjalankan

```bash
npm install
npm run dev            # http://localhost:3000
npm test               # unit test engine SRS, scorer ujian, validasi data
npm run build          # build produksi (typecheck + lint)
npm run validate-data  # validasi semua JSON di /data dengan Zod
```

Tanpa konfigurasi apa pun aplikasi berjalan dalam **mode lokal** (progres disimpan di `localStorage`).

### Mode Supabase (opsional)

1. Buat proyek Supabase, jalankan [`supabase/schema.sql`](supabase/schema.sql) di SQL Editor (tabel `user_profiles`, `user_srs_progress`, `exam_attempts`, plus RLS idempoten).
2. Aktifkan Auth email/password.
3. Salin `.env.example` → `.env.local` dan isi `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

Tanpa env Supabase atau sebelum login, aplikasi tetap berjalan mulus di **Mode Lokal (`localStorage`)** tanpa error. Setelah user masuk/daftar lewat halaman **`/auth`** (tombol **Masuk** di navbar), progres SRS dan riwayat ujian lokal otomatis disinkronkan ke Supabase dan navbar menampilkan badge **"Tersinkronisasi (Cloud)"**.
Statistik akurasi per huruf kana tetap disimpan lokal di perangkat.

## Struktur

| Path | Isi |
|---|---|
| `data/kana/kana.json` | Gojuon (46), Dakuten (25), Yoon (33) |
| `data/kanji/{n5,n4,n3}.json` | Kanji + hyougen (`N5=100, N4=200, N3=350`; total 650) |
| `data/bunpou/{n5,n4,n3}.json` | Pola tata bahasa + drill `fill_blank` / `star_order` (`N5=18, N4=9, N3=9`; total 36) |
| `data/exams/*.json` | 9 paket ujian: `jft_paket_{1,2,3}`, `jlpt_n5_{1,2}`, `jlpt_n4_{1,2}`, `jlpt_n3_{1,2}` |
| `src/lib/schemas.ts` | Zod schema semua konten (divalidasi saat aplikasi dimuat) |
| `src/lib/supabase/` | Helper config, browser client (`client.ts`), dan server client (`server.ts`) berbasis `@supabase/ssr` |
| `src/lib/storage/sync.ts` | Merge & sinkronisasi otomatis `localStorage` ↔ Supabase |
| `src/engine/srs.ts` | SM-2: `ease_factor`, `interval_days`, `repetitions`, `next_review_at` |
| `src/engine/examScorer.ts` | Skor & aturan lulus JFT-Basic / JLPT |
| `src/lib/exam-store.ts` | Zustand store sesi ujian (persisten dengan fallback memori) |
| `supabase/schema.sql` | Migrasi `user_profiles`, `user_srs_progress`, `exam_attempts` + RLS |
| `scripts/generate-audio.py` | TTS `edge-tts` → `public/assets/audio/*.mp3` (15 file audio) |
| `scripts/split-seed.py` | Memecah `scripts/seed-data.json` ke `/data` |
| `scripts/merge-batch.py` / `merge-batch-3.py` | Merge idempoten materi Batch 2 & Batch 3 ke `/data` |

## Menambah materi

Cukup tambah entri JSON di `/data` (id harus unik dan mengikuti pola `kanji-n4-001`, `bunpou-n3-001`, dst.), lalu jalankan `npm run validate-data`. Tidak perlu mengubah kode UI.

## Audio ujian

```bash
pip install edge-tts
npm run generate-audio                  # buat MP3 yang belum ada
python3 scripts/generate-audio.py --force --only n5-ck-01
```

Soal `audio_choice` memutar `audio_url`; jika file tidak ada, otomatis fallback ke Web Speech API (`ja-JP`) membaca `audio_script`.
Pada Mode Ujian Ketat audio hanya bisa diputar 1×.

## Aturan penilaian (estimasi proporsional)

| Ujian | Lulus jika |
|---|---|
| JFT-Basic | total ≥ 200/250 (4 sesi, bobot sama) |
| JLPT N5 | total ≥ 80/180, Gengo+Dokkai ≥ 38/120 **dan** Choukai ≥ 19/60 |
| JLPT N4 | total ≥ 90/180, Gengo+Dokkai ≥ 38/120 **dan** Choukai ≥ 19/60 |
| JLPT N3 | total ≥ 95/180, Gengo Chishiki, Dokkai, Choukai masing-masing ≥ 19/60 |

Skor = (benar ÷ jumlah soal) × skor maksimum bagian. Ujian resmi memakai skor skala, jadi hasil asli bisa berbeda.
