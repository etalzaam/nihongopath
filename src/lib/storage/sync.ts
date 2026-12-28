import { computeStreak, toDateKey } from "@/engine/streak";
import { srsKey, type ExamAttempt, type ProgressRepo, type SrsRecord } from "./types";

export interface RemoteSyncRepo extends ProgressRepo {
  upsertSrsMany(records: SrsRecord[]): Promise<void>;
  insertAttempts(attempts: ExamAttempt[]): Promise<void>;
  syncProfile(params: {
    daily_streak: number;
    last_study_date: string | null;
    display_name?: string | null;
  }): Promise<void>;
}

/**
 * Gabungkan record SRS lokal & remote berdasarkan (item_type, item_id).
 * Record dengan `updated_at` lebih baru menang.
 */
export function mergeSrsRecords(
  local: SrsRecord[],
  remote: SrsRecord[],
): { merged: SrsRecord[]; toUpload: SrsRecord[] } {
  const remoteMap = new Map<string, SrsRecord>();
  for (const r of remote) {
    remoteMap.set(srsKey(r.item_type, r.item_id), r);
  }

  const mergedMap = new Map<string, SrsRecord>(remoteMap);
  const toUpload: SrsRecord[] = [];

  for (const loc of local) {
    const key = srsKey(loc.item_type, loc.item_id);
    const rem = remoteMap.get(key);
    if (!rem || loc.updated_at.localeCompare(rem.updated_at) > 0) {
      mergedMap.set(key, loc);
      toUpload.push(loc);
    }
  }

  return { merged: [...mergedMap.values()], toUpload };
}

export function attemptFingerprint(
  a: Pick<ExamAttempt, "exam_id" | "completed_at" | "total_score" | "duration_seconds">,
): string {
  return `${a.exam_id}|${a.completed_at}|${a.total_score}|${a.duration_seconds}`;
}

/** Ambil attempt lokal yang fingerprint-nya belum ada di remote. */
export function findMissingAttempts(local: ExamAttempt[], remote: ExamAttempt[]): ExamAttempt[] {
  const remotePrints = new Set(remote.map(attemptFingerprint));
  return local.filter((a) => !remotePrints.has(attemptFingerprint(a)));
}

export interface SyncResult {
  uploadedSrs: number;
  uploadedAttempts: number;
  srs: SrsRecord[];
  attempts: ExamAttempt[];
  activityDates: string[];
}

/**
 * Migrasi/sinkronkan progres dari LocalRepo ke SupabaseRepo secara idempoten.
 * Aman dipanggil ulang setiap kali user login atau memuat ulang halaman.
 */
export async function syncLocalToSupabase(
  local: ProgressRepo,
  remote: RemoteSyncRepo,
  displayName?: string | null,
): Promise<SyncResult> {
  const [localSrs, localAttempts, localDates, remoteSrs, remoteAttempts, remoteDates] = await Promise.all([
    local.listSrs(),
    local.listAttempts(200),
    local.listActivityDates(),
    remote.listSrs(),
    remote.listAttempts(200),
    remote.listActivityDates(),
  ]);

  const { merged: srs, toUpload } = mergeSrsRecords(localSrs, remoteSrs);
  const missingAttempts = findMissingAttempts(localAttempts, remoteAttempts);

  if (toUpload.length > 0) {
    await remote.upsertSrsMany(toUpload);
  }
  if (missingAttempts.length > 0) {
    await remote.insertAttempts(missingAttempts);
  }

  // Gabungkan attempts lalu urutkan terbaru lebih dulu.
  const attemptMap = new Map<string, ExamAttempt>();
  for (const a of [...remoteAttempts, ...missingAttempts]) {
    attemptMap.set(attemptFingerprint(a), a);
  }
  const attempts = [...attemptMap.values()].sort((a, b) => b.completed_at.localeCompare(a.completed_at));

  // Gabungkan seluruh tanggal aktivitas.
  const dateSet = new Set<string>([...localDates, ...remoteDates]);
  for (const r of srs) {
    if (r.updated_at) dateSet.add(toDateKey(new Date(r.updated_at)));
  }
  for (const a of attempts) {
    if (a.completed_at) dateSet.add(toDateKey(new Date(a.completed_at)));
  }
  const activityDates = [...dateSet].sort();

  // Sinkronisasi profil bersifat best-effort agar tidak menggagalkan sinkronisasi SRS/ujian.
  try {
    await remote.syncProfile({
      daily_streak: computeStreak(activityDates),
      last_study_date: activityDates.length > 0 ? activityDates[activityDates.length - 1] : null,
      display_name: displayName,
    });
  } catch {
    // Abaikan jika tabel profil belum dimigrasi atau RLS menolak.
  }

  return {
    uploadedSrs: toUpload.length,
    uploadedAttempts: missingAttempts.length,
    srs,
    attempts,
    activityDates,
  };
}
