"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import { useProgress } from "@/components/progress-provider";
import { cn } from "@/lib/utils";

/** Pembungkus halaman: langsung menampilkan konten statis secara default, kecuali waitForReady=true. */
export function PageShell({
  title,
  subtitle,
  actions,
  children,
  className,
  wide,
  waitForReady = false,
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  wide?: boolean;
  waitForReady?: boolean;
}) {
  const { ready, error } = useProgress();
  return (
    <div className={cn("mx-auto px-4 py-6", wide ? "max-w-7xl" : "max-w-6xl", className)}>
      {(title || actions) && (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            {title && <h1 className="text-2xl font-bold tracking-tight">{title}</h1>}
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {error && <div className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">Gagal memuat progres: {error}</div>}
      {!waitForReady || ready ? (
        children
      ) : (
        <div className="flex items-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Memuat…
        </div>
      )}
    </div>
  );
}
