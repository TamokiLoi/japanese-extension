import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const sourceDir = process.argv[2];
if (!sourceDir) {
  throw new Error("Usage: node scripts/generate-kanji-stroke-shards.mjs <KanjiVG kanji directory>");
}

const kanjiDirectory = resolve(sourceDir);
const sourceFiles = new Set(readdirSync(kanjiDirectory));
const dataset = JSON.parse(readFileSync("src/data/kanji-all.json", "utf8"));
const sourceRevision = "70a0b7ae0c18ceb5cb358274b029cce0234a43bc";
const shards = new Map(["N5", "N4", "N3", "N2", "N1"].map((level) => [level, {}]));
const mismatchedStrokeCounts = [];

for (const kanji of dataset.kanji) {
  const codepoint = kanji.character.codePointAt(0).toString(16).toLowerCase();
  const fileNames = [`${codepoint.padStart(5, "0")}.svg`, `${codepoint.padStart(6, "0")}.svg`];
  const fileName = fileNames.find((candidate) => sourceFiles.has(candidate));
  if (!fileName) throw new Error(`KanjiVG source not found for ${kanji.character} (U+${codepoint.toUpperCase()})`);

  const svg = readFileSync(join(kanjiDirectory, fileName), "utf8");
  const strokes = [...svg.matchAll(/<path\b([^>]*)\/?\s*>/g)].flatMap((match) => {
    const attrs = match[1];
    const number = Number(attrs.match(/\bid="[^"]*-s(\d+)"/)?.[1]);
    const path = attrs.match(/\bd="([^"]+)"/)?.[1];
    return Number.isFinite(number) && path ? [{ number, path }] : [];
  }).sort((a, b) => a.number - b.number);

  if (!strokes.length) throw new Error(`No stroke paths found for ${kanji.character} in ${fileName}`);
  if (kanji.strokeCount != null && kanji.strokeCount !== strokes.length) {
    mismatchedStrokeCounts.push(`${kanji.character}: app ${kanji.strokeCount}, KanjiVG ${strokes.length}`);
  }

  const levelShard = shards.get(kanji.level);
  if (!levelShard) throw new Error(`Unknown JLPT level ${kanji.level} for ${kanji.character}`);
  levelShard[kanji.character] = strokes.map(({ path }) => path);
}

const outputDir = "public/kanji-strokes";
mkdirSync(outputDir, { recursive: true });
for (const [level, strokesByKanji] of shards) {
  const destination = join(outputDir, `${level.toLowerCase()}.json`);
  const serialized = `${JSON.stringify(strokesByKanji)}\n`;
  writeFileSync(destination, serialized, "utf8");
  console.log(`${destination}: ${Object.keys(strokesByKanji).length} Kanji, ${Buffer.byteLength(serialized)} bytes`);
}
console.log(`Source revision: ${sourceRevision}; ${dataset.kanji.length} Kanji total.`);
if (mismatchedStrokeCounts.length) {
  console.warn(`${mismatchedStrokeCounts.length} app stroke counts differ from KanjiVG:\n${mismatchedStrokeCounts.join("\n")}`);
}
