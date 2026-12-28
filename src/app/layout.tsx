import type { Metadata } from "next";
import { Inter, Noto_Sans_JP } from "next/font/google";
import "./globals.css";
import { ProgressProvider } from "@/components/progress-provider";
import { Nav } from "@/components/nav";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const notoJp = Noto_Sans_JP({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-noto-jp" });

export const metadata: Metadata = {
  title: "NihongoPath — Belajar Bahasa Jepang dari Nol sampai JLPT N3",
  description: "Kana, Kanji dengan SRS, Bunpou, dan simulator ujian CBT JFT-Basic & JLPT N5/N4/N3 dalam bahasa Indonesia.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${notoJp.variable}`}>
      <body className="min-h-screen antialiased">
        <ProgressProvider>
          <Nav />
          <main className="relative z-0">{children}</main>
        </ProgressProvider>
      </body>
    </html>
  );
}
