// Validasi semua JSON di /data dengan Zod (jalankan: npm run validate-data)
import { allBunpou, allKana, allKanji, exams } from "../src/lib/data";

console.log(
  `OK — kana: ${allKana.length}, kanji: ${allKanji.length}, bunpou: ${allBunpou.length}, ujian: ${exams.length}`,
);
