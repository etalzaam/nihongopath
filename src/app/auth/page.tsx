"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CloudOff, GraduationCap } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AuthPage() {
  const router = useRouter();
  const supabase = React.useMemo(() => getSupabase(), []);
  const [tab, setTab] = React.useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [msg, setMsg] = React.useState<{ type: "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!supabase) return;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (data.session) router.replace("/");
      })
      .catch(() => {});
  }, [supabase, router]);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-10">
        <Card className="w-full space-y-4 p-6">
          <div className="flex items-center gap-2 text-lg font-bold">
            <CloudOff className="h-5 w-5 text-warning" /> Mode Lokal Aktif
          </div>
          <p className="text-sm text-muted-foreground">
            Variabel environment <code>NEXT_PUBLIC_SUPABASE_URL</code> dan{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (atau{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) belum diisi di <code>.env.local</code>, sehingga aplikasi
            berjalan mulus dalam <strong>Mode Lokal (localStorage)</strong> tanpa error.
          </p>
          <p className="text-xs text-muted-foreground">
            Untuk mengaktifkan login &amp; sinkronisasi cloud: jalankan <code>supabase/schema.sql</code> di SQL Editor
            Supabase, isi kedua variabel di <code>.env.local</code>, lalu restart server.
          </p>
          <Link href="/" className={buttonVariants({ className: "w-full" })}>
            <ArrowLeft className="h-4 w-4" /> Kembali ke Dashboard
          </Link>
        </Card>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent, mode: "signin" | "signup") => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res =
        mode === "signin"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({
              email,
              password,
              options: displayName.trim() ? { data: { display_name: displayName.trim() } } : undefined,
            });
      if (res.error) {
        setMsg({ type: "error", text: res.error.message });
        return;
      }
      if (mode === "signup" && !res.data.session) {
        setMsg({
          type: "success",
          text: "Akun berhasil dibuat. Cek email kamu untuk konfirmasi, lalu silakan masuk.",
        });
        setTab("signin");
        return;
      }
      router.replace("/");
    } catch (err) {
      setMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Terjadi kesalahan saat menghubungi server autentikasi.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm items-center px-4 py-10">
      <Card className="w-full space-y-5 p-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xl font-bold">
            <GraduationCap className="h-6 w-6 text-primary" /> NihongoPath
          </div>
          <p className="text-sm text-muted-foreground">
            Masuk atau daftar untuk menyinkronkan progres SRS dan riwayat ujian ke cloud.
          </p>
        </div>

        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as "signin" | "signup");
            setMsg(null);
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Masuk</TabsTrigger>
            <TabsTrigger value="signup">Daftar</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            <form onSubmit={(e) => handleSubmit(e, "signin")} className="space-y-3">
              <Input
                type="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <Input
                type="password"
                required
                minLength={6}
                placeholder="Password (min. 6 karakter)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              {msg && (
                <p className={msg.type === "error" ? "text-sm text-destructive" : "text-sm text-success"}>
                  {msg.text}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Memproses…" : "Masuk"}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={(e) => handleSubmit(e, "signup")} className="space-y-3">
              <Input
                type="text"
                placeholder="Nama tampilan (opsional)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                autoComplete="name"
              />
              <Input
                type="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <Input
                type="password"
                required
                minLength={6}
                placeholder="Password (min. 6 karakter)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
              {msg && (
                <p className={msg.type === "error" ? "text-sm text-destructive" : "text-sm text-success"}>
                  {msg.text}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Memproses…" : "Daftar akun"}
              </Button>
            </form>
          </TabsContent>
        </Tabs>

        <Link href="/" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" /> Lanjut tanpa login (Mode Lokal)
        </Link>
      </Card>
    </div>
  );
}
