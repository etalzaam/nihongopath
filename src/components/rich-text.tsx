import * as React from "react";

/**
 * Render teks soal dengan tag <u>…</u> (garis bawah) tanpa dangerouslySetInnerHTML.
 * Baris baru (\n) dipertahankan.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const parts = text.split(/(<u>.*?<\/u>)/g).filter((p) => p !== "");
  return (
    <span className={className} style={{ whiteSpace: "pre-wrap" }}>
      {parts.map((p, i) => {
        const m = p.match(/^<u>(.*)<\/u>$/);
        return m ? (
          <u key={i} className="decoration-2 underline-offset-4">
            {m[1]}
          </u>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        );
      })}
    </span>
  );
}
