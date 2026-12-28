"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ClipboardCheck,
  Cloud,
  Flame,
  GraduationCap,
  Languages,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  PenLine,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useExamStore } from "@/lib/exam-store";
import { useProgress } from "@/components/progress-provider";
import { Button } from "@/components/ui/button";

const ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/kana", label: "Kana", icon: Languages },
  { href: "/kanji", label: "Kanji", icon: PenLine },
  { href: "/bunpou", label: "Bunpou", icon: BookOpen },
  { href: "/exams", label: "Ujian CBT", icon: ClipboardCheck },
];

export function Nav() {
  const pathname = usePathname();
  const { streak, syncStatus, userEmail, signOut } = useProgress();
  const examRunning = useExamStore((s) => s.phase === "running");
  // Sembunyikan nav saat ujian CBT sedang berlangsung agar fokus (runner punya header sendiri).
  if (examRunning && /^\/exams\/[^/]+/.test(pathname)) return null;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-bold">
          <GraduationCap className="h-6 w-6 text-primary" />
          <span className="hidden sm:inline">
            Nihongo<span className="text-primary">Path</span>
          </span>
        </Link>
        <nav className="flex flex-1 items-center gap-1 overflow-x-auto">
          {ITEMS.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                title={label}
                className={cn(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="flex shrink-0 items-center gap-2 text-sm">
          <span className="flex items-center gap-1 font-semibold text-warning" title="Streak harian">
            <Flame className="h-4 w-4" />
            {streak}
          </span>
          {syncStatus === "cloud" ? (
            <>
              <span
                className="hidden items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-semibold text-success lg:inline-flex"
                title={userEmail ? `Tersinkronisasi sebagai ${userEmail}` : "Tersinkronisasi ke Cloud"}
              >
                <Cloud className="h-3.5 w-3.5" />
                Tersinkronisasi (Cloud)
              </span>
              <Button variant="ghost" size="sm" onClick={() => signOut()} title={userEmail ?? "Keluar"} aria-label="Keluar">
                <LogOut className="h-4 w-4" />
                <span className="hidden lg:inline">Keluar</span>
              </Button>
            </>
          ) : syncStatus === "syncing" ? (
            <span className="hidden items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground lg:inline-flex">
              <Loader2 className="h-3 w-3 animate-spin" />
              Menyinkronkan…
            </span>
          ) : (
            <>
              <span className="hidden rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground lg:inline">
                Mode lokal
              </span>
              <Link
                href="/auth"
                aria-label="Masuk"
                title="Masuk / Daftar"
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <LogIn className="h-4 w-4" />
                <span className="hidden sm:inline">Masuk</span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
