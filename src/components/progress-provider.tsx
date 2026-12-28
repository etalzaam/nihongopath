"use client";

import * as React from "react";
import type { Session } from "@supabase/supabase-js";
import { computeStreak, toDateKey } from "@/engine/streak";
import { review, type Grade, type SrsState } from "@/engine/srs";
import type { SrsItemType } from "@/lib/schemas";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { LocalRepo } from "@/lib/storage/local";
import { SupabaseRepo } from "@/lib/storage/supabase-repo";
import { syncLocalToSupabase } from "@/lib/storage/sync";
import { srsKey, type ExamAttempt, type NewExamAttempt, type ProgressRepo, type SrsRecord } from "@/lib/storage/types";

export type SyncStatus = "local" | "syncing" | "cloud";

interface ProgressContextValue {
  ready: boolean;
  mode: "local" | "supabase";
  syncStatus: SyncStatus;
  supabaseConfigured: boolean;
  userEmail: string | null;
  srs: Map<string, SrsRecord>;
  attempts: ExamAttempt[];
  streak: number;
  getState(type: SrsItemType, id: string): SrsState | null;
  gradeCard(type: SrsItemType, id: string, grade: Grade): Promise<SrsRecord>;
  saveAttempt(a: NewExamAttempt): Promise<void>;
  logActivity(): Promise<void>;
  signOut(): Promise<void>;
  error: string | null;
}

const LOAD_TIMEOUT_MS = 2000;
const SYNC_TIMEOUT_MS = 4000;

function withTimeout<T>(promise: Promise<T>, ms = LOAD_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timeout memuat data")), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

const Ctx = React.createContext<ProgressContextValue | null>(null);

export function useProgress(): ProgressContextValue {
  const v = React.useContext(Ctx);
  if (!v) throw new Error("useProgress harus dipakai di dalam <ProgressProvider>");
  return v;
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const supabase = React.useMemo(() => getSupabase(), []);
  const localRepo = React.useMemo(() => new LocalRepo(), []);

  const [session, setSession] = React.useState<Session | null>(null);
  const [fallbackLocal, setFallbackLocal] = React.useState(false);
  const [repo, setRepo] = React.useState<ProgressRepo>(localRepo);
  const [syncStatus, setSyncStatus] = React.useState<SyncStatus>("local");
  const [ready, setReady] = React.useState(false);
  const [srs, setSrs] = React.useState<Map<string, SrsRecord>>(new Map());
  const [attempts, setAttempts] = React.useState<ExamAttempt[]>([]);
  const [activity, setActivity] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  // --- Muat data lokal segera pada mount pertama (tanpa menunggu auth cloud).
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [list, att, act] = await withTimeout(
          Promise.all([localRepo.listSrs(), localRepo.listAttempts(50), localRepo.listActivityDates()]),
          LOAD_TIMEOUT_MS,
        );
        if (cancelled) return;
        setSrs(new Map(list.map((r) => [srsKey(r.item_type, r.item_id), r])));
        setAttempts(att);
        setActivity(act);
      } catch {
        // Biarkan state awal kosong jika storage tidak bisa dibaca.
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [localRepo]);

  // --- Pengaman global: ready tidak pernah menggantung lebih dari 2 detik.
  React.useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setReady(true), LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  // --- Pantau sesi Auth Supabase (tanpa memaksa redirect ke /auth bila belum login).
  React.useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      try {
        const { data } = await withTimeout(supabase.auth.getSession(), LOAD_TIMEOUT_MS);
        if (!cancelled && data.session) {
          setFallbackLocal(false);
          setSession(data.session);
        }
      } catch {
        // Tetap di mode lokal jika pengecekan sesi gagal/timeout.
      }
    })();

    try {
      const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
        if (cancelled) return;
        setSession(s);
        if (s) {
          setFallbackLocal(false);
        } else {
          setRepo(localRepo);
          setSyncStatus("local");
        }
      });
      unsubscribe = () => {
        try {
          sub.subscription.unsubscribe();
        } catch {
          // Abaikan error cleanup subscription.
        }
      };
    } catch {
      // Abaikan jika onAuthStateChange gagal di lingkungan terbatas.
    }

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [supabase, localRepo]);

  // --- Sinkronisasi otomatis lokal <-> Supabase saat user login.
  React.useEffect(() => {
    if (!supabase || !session || fallbackLocal) {
      setRepo(localRepo);
      setSyncStatus("local");
      return;
    }

    let cancelled = false;
    const remote = new SupabaseRepo(supabase, session.user.id);
    const displayName =
      typeof session.user.user_metadata?.display_name === "string"
        ? session.user.user_metadata.display_name
        : null;

    setSyncStatus("syncing");
    (async () => {
      try {
        const result = await withTimeout(
          syncLocalToSupabase(localRepo, remote, displayName),
          SYNC_TIMEOUT_MS,
        );
        if (cancelled) return;
        setSrs(new Map(result.srs.map((r) => [srsKey(r.item_type, r.item_id), r])));
        setAttempts(result.attempts.slice(0, 50));
        setActivity(result.activityDates);
        setRepo(remote);
        setSyncStatus("cloud");
        setError(null);
      } catch {
        if (cancelled) return;
        setFallbackLocal(true);
        setRepo(localRepo);
        setSyncStatus("local");
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [supabase, session, fallbackLocal, localRepo]);

  const markActive = React.useCallback(async () => {
    const key = toDateKey(new Date());
    try {
      await localRepo.logActivity();
    } catch {
      // Abaikan error storage lokal.
    }
    if (repo.mode === "supabase") {
      try {
        await repo.logActivity();
      } catch {
        // Abaikan error aktivitas remote.
      }
    }
    setActivity((a) => (a.includes(key) ? a : [...a, key]));
  }, [repo, localRepo]);

  const gradeCard = React.useCallback(
    async (type: SrsItemType, id: string, grade: Grade) => {
      const key = srsKey(type, id);
      const prev = srs.get(key) ?? null;
      const now = new Date();
      const next = review(prev, grade, now);
      const rec: SrsRecord = { item_type: type, item_id: id, ...next, updated_at: now.toISOString() };
      setSrs((m) => new Map(m).set(key, rec));

      try {
        await localRepo.upsertSrs(rec);
      } catch {
        // Mirror lokal bersifat best-effort.
      }
      if (repo.mode === "supabase") {
        try {
          await repo.upsertSrs(rec);
        } catch {
          // Perubahan tetap aman di state sesi & mirror lokal.
        }
      }
      await markActive();
      return rec;
    },
    [repo, localRepo, srs, markActive],
  );

  const saveAttempt = React.useCallback(
    async (a: NewExamAttempt) => {
      let saved: ExamAttempt;
      if (repo.mode === "supabase") {
        try {
          saved = await repo.addAttempt(a);
          // Mirror best-effort ke lokal (jaga agar tersedia bila offline).
          try {
            await localRepo.addAttempt(a);
          } catch {
            // Abaikan error mirror lokal.
          }
        } catch {
          saved = await localRepo.addAttempt(a);
        }
      } else {
        saved = await localRepo.addAttempt(a);
      }
      setAttempts((list) => [saved, ...list].slice(0, 50));
      await markActive();
    },
    [repo, localRepo, markActive],
  );

  const signOut = React.useCallback(async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Abaikan error signOut.
      }
    }
    setSession(null);
    setFallbackLocal(false);
    setRepo(localRepo);
    setSyncStatus("local");
  }, [supabase, localRepo]);

  const value: ProgressContextValue = {
    ready,
    mode: syncStatus === "cloud" ? "supabase" : "local",
    syncStatus,
    supabaseConfigured: isSupabaseConfigured,
    userEmail: session?.user.email ?? null,
    srs,
    attempts,
    streak: computeStreak(activity),
    getState: (type, id) => srs.get(srsKey(type, id)) ?? null,
    gradeCard,
    saveAttempt,
    logActivity: markActive,
    signOut,
    error,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
