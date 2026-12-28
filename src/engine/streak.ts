/** Streak harian berdasarkan daftar tanggal aktivitas (format YYYY-MM-DD, zona waktu lokal). */

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function shiftDays(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return toDateKey(dt);
}

/**
 * Streak = jumlah hari beruntun dengan aktivitas, berakhir hari ini
 * (atau kemarin, supaya streak tidak "putus" sebelum user belajar hari ini).
 */
export function computeStreak(activityDates: string[], today: Date = new Date()): number {
  const set = new Set(activityDates);
  let cursor = toDateKey(today);
  if (!set.has(cursor)) cursor = shiftDays(cursor, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = shiftDays(cursor, -1);
  }
  return streak;
}
