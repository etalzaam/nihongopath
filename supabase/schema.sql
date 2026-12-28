-- Jalankan di Supabase SQL Editor (atau `supabase db push`).
-- Skema ini idempoten (aman dijalankan ulang).

-- 1. Tabel Profil & Streak Pengguna
CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  target_level TEXT DEFAULT 'N3',
  daily_streak INT DEFAULT 0,
  last_study_date DATE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Tabel Progres SRS (Kana, Kanji, Bunpou)
CREATE TABLE IF NOT EXISTS user_srs_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('kana', 'kanji', 'bunpou')),
  item_id TEXT NOT NULL,
  ease_factor REAL DEFAULT 2.5,
  interval_days INT DEFAULT 0,
  repetitions INT DEFAULT 0,
  next_review_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, item_type, item_id)
);

CREATE INDEX IF NOT EXISTS idx_srs_user_due ON user_srs_progress (user_id, next_review_at);

-- 3. Tabel Riwayat Simulasi Ujian CBT
CREATE TABLE IF NOT EXISTS exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL,
  exam_type TEXT NOT NULL,
  section_scores JSONB NOT NULL,
  total_score INT NOT NULL,
  max_score INT NOT NULL,
  passed BOOLEAN NOT NULL,
  duration_seconds INT NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attempts_user_completed ON exam_attempts (user_id, completed_at DESC);

-- Aktifkan Row Level Security (RLS)
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_srs_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_attempts ENABLE ROW LEVEL SECURITY;

-- Kebijakan RLS: User hanya bisa akses & ubah datanya sendiri
DROP POLICY IF EXISTS "Users manage own profile" ON user_profiles;
CREATE POLICY "Users manage own profile" ON user_profiles
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own SRS" ON user_srs_progress;
DROP POLICY IF EXISTS "srs_select_own" ON user_srs_progress;
DROP POLICY IF EXISTS "srs_insert_own" ON user_srs_progress;
DROP POLICY IF EXISTS "srs_update_own" ON user_srs_progress;
DROP POLICY IF EXISTS "srs_delete_own" ON user_srs_progress;
CREATE POLICY "Users manage own SRS" ON user_srs_progress
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own exams" ON exam_attempts;
DROP POLICY IF EXISTS "attempts_select_own" ON exam_attempts;
DROP POLICY IF EXISTS "attempts_insert_own" ON exam_attempts;
DROP POLICY IF EXISTS "attempts_delete_own" ON exam_attempts;
CREATE POLICY "Users manage own exams" ON exam_attempts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
