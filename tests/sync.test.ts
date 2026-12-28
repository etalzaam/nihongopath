import { describe, expect, it, vi } from "vitest";
import { findMissingAttempts, mergeSrsRecords, syncLocalToSupabase, type RemoteSyncRepo } from "@/lib/storage/sync";
import type { ExamAttempt, ProgressRepo, SrsRecord } from "@/lib/storage/types";

const makeSrs = (id: string, updated_at: string, interval_days = 1): SrsRecord => ({
  item_type: "kanji",
  item_id: id,
  ease_factor: 2.5,
  interval_days,
  repetitions: 1,
  next_review_at: "2026-12-30T00:00:00.000Z",
  updated_at,
});

const makeAttempt = (id: string, exam_id: string, completed_at: string, total_score = 200): ExamAttempt => ({
  id,
  exam_id,
  exam_type: "JFT_BASIC",
  section_scores: { moji_goi: 50 },
  total_score,
  max_score: 250,
  passed: total_score >= 200,
  duration_seconds: 600,
  completed_at,
});

describe("mergeSrsRecords", () => {
  it("mengunggah record lokal baru, memilih timestamp terbaru saat konflik, dan mempertahankan remote yang lebih baru", () => {
    const local = [
      makeSrs("kanji-n5-001", "2026-12-28T02:00:00.000Z", 6), // lebih baru dari remote -> menang & diunggah
      makeSrs("kanji-n5-002", "2026-12-28T00:00:00.000Z", 1), // lebih lama dari remote -> remote menang
      makeSrs("kanji-n5-003", "2026-12-28T01:00:00.000Z", 1), // hanya di lokal -> diunggah
    ];
    const remote = [
      makeSrs("kanji-n5-001", "2026-12-28T01:00:00.000Z", 1),
      makeSrs("kanji-n5-002", "2026-12-28T03:00:00.000Z", 15),
      makeSrs("kanji-n5-004", "2026-12-28T01:00:00.000Z", 3),
    ];

    const { merged, toUpload } = mergeSrsRecords(local, remote);
    expect(toUpload.map((r) => r.item_id).sort()).toEqual(["kanji-n5-001", "kanji-n5-003"]);
    expect(merged).toHaveLength(4);
    expect(merged.find((r) => r.item_id === "kanji-n5-001")?.interval_days).toBe(6);
    expect(merged.find((r) => r.item_id === "kanji-n5-002")?.interval_days).toBe(15);
    expect(merged.find((r) => r.item_id === "kanji-n5-004")?.interval_days).toBe(3);
  });
});

describe("findMissingAttempts", () => {
  it("hanya mengembalikan attempt lokal yang fingerprint-nya belum ada di remote", () => {
    const shared = makeAttempt("loc-1", "jft-basic-01", "2026-12-28T00:00:00.000Z", 210);
    const sharedRemote = makeAttempt("rem-1", "jft-basic-01", "2026-12-28T00:00:00.000Z", 210);
    const onlyLocal = makeAttempt("loc-2", "jft-basic-02", "2026-12-28T01:00:00.000Z", 180);

    const missing = findMissingAttempts([shared, onlyLocal], [sharedRemote]);
    expect(missing).toEqual([onlyLocal]);
  });
});

describe("syncLocalToSupabase", () => {
  it("mengunggah SRS & attempt yang hilang, memanggil syncProfile, dan idempoten saat dijalankan ulang", async () => {
    const localSrs = [makeSrs("kanji-n5-001", "2026-12-28T01:00:00.000Z")];
    const localAttempts = [makeAttempt("loc-1", "jft-basic-01", "2026-12-28T01:00:00.000Z", 220)];

    const remoteSrsStore: SrsRecord[] = [];
    const remoteAttemptsStore: ExamAttempt[] = [];

    const local: ProgressRepo = {
      mode: "local",
      listSrs: async () => localSrs,
      upsertSrs: async () => {},
      listAttempts: async () => localAttempts,
      addAttempt: async (a) => ({ ...a, id: "x", completed_at: "2026-12-28T01:00:00.000Z" }),
      listActivityDates: async () => ["2026-12-28"],
      logActivity: async () => {},
    };

    const upsertSrsMany = vi.fn(async (recs: SrsRecord[]) => {
      for (const r of recs) {
        const idx = remoteSrsStore.findIndex((x) => x.item_id === r.item_id && x.item_type === r.item_type);
        if (idx >= 0) remoteSrsStore[idx] = r;
        else remoteSrsStore.push(r);
      }
    });
    const insertAttempts = vi.fn(async (atts: ExamAttempt[]) => {
      remoteAttemptsStore.push(...atts);
    });
    const syncProfile = vi.fn(async () => {});

    const remote: RemoteSyncRepo = {
      mode: "supabase",
      listSrs: async () => [...remoteSrsStore],
      upsertSrs: async () => {},
      upsertSrsMany,
      listAttempts: async () => [...remoteAttemptsStore],
      addAttempt: async (a) => ({ ...a, id: "r", completed_at: "2026-12-28T01:00:00.000Z" }),
      insertAttempts,
      syncProfile,
      listActivityDates: async () => [],
      logActivity: async () => {},
    };

    // Run pertama: mengunggah data lokal.
    const first = await syncLocalToSupabase(local, remote, "Budi");
    expect(first.uploadedSrs).toBe(1);
    expect(first.uploadedAttempts).toBe(1);
    expect(upsertSrsMany).toHaveBeenCalledTimes(1);
    expect(insertAttempts).toHaveBeenCalledTimes(1);
    expect(syncProfile).toHaveBeenCalledWith(expect.objectContaining({ display_name: "Budi", last_study_date: "2026-12-28" }));

    // Run kedua: idempoten (tidak mengunggah duplikat).
    const second = await syncLocalToSupabase(local, remote, "Budi");
    expect(second.uploadedSrs).toBe(0);
    expect(second.uploadedAttempts).toBe(0);
    expect(upsertSrsMany).toHaveBeenCalledTimes(1);
    expect(insertAttempts).toHaveBeenCalledTimes(1);
  });
});
