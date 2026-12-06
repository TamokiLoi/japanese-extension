import type { ReadingBodySegment } from "../../types/reading.ts";
import type { PredictionEntry, PredictionSection } from "../data/jlptPredictionArchive.ts";

const RUBY_MARKUP = /\{([^{}|]+)\|([ぁ-ゖァ-ヺー]+)\}/gu;
const KANJI = /[\p{Script=Han}々]/u;

const GOI_ANSWER_WORDS: Record<number, string> = {
  15: "苦労", 16: "欠点", 17: "渋滞", 18: "必要", 19: "感動的",
  20: "理解", 21: "移した", 22: "ふらふら", 23: "スケジュール",
  31: "延期", 32: "欠点", 33: "詰めた", 34: "規則", 35: "確認",
};

export function predictionAnswerRange(section: PredictionSection, entry: PredictionEntry, editionId: string) {
  if (!entry.ja || entry.answer === undefined) return undefined;
  let start = 0;
  let end = entry.ja.length;
  if (section === "goi" && editionId === "n3-2026-12") {
    if (entry.group === 3 || entry.group === 5) {
      const word = GOI_ANSWER_WORDS[entry.number];
      if (!word) return undefined;
      start = entry.ja.indexOf(word);
      if (start < 0) return undefined;
      end = start + word.length;
    } else if (entry.group === 4) {
      const equals = entry.ja.indexOf("＝");
      if (equals < 0) return undefined;
      start = equals + 1;
    }
  } else if (section === "bunpo" && entry.group !== 2) {
    const match = /[（(]([^）)]+)[）)]/u.exec(entry.ja);
    if (!match) return undefined;
    start = match.index + 1;
    end = start + match[1].length;
  }
  return { start, end };
}

export function parsePredictionFurigana(text: string, markup: string | undefined): ReadingBodySegment[] {
  if (!markup) return [{ text, furigana: null }];
  const segments: ReadingBodySegment[] = [];
  let cursor = 0;
  for (const match of markup.matchAll(RUBY_MARKUP)) {
    if (cursor < match.index) segments.push({ text: markup.slice(cursor, match.index), furigana: null });
    segments.push({ text: match[1], furigana: match[2] });
    cursor = match.index + match[0].length;
  }
  if (cursor < markup.length) segments.push({ text: markup.slice(cursor), furigana: null });
  return segments.map((segment) => segment.text).join("") === text ? segments : [{ text, furigana: null }];
}

// Ambiguous readings, such as 方 or 何, are only used when defined in the same entry.
export function predictionReadingGlossary(markups: readonly string[]) {
  const readings = new Map<string, string | null>();
  for (const markup of markups) {
    for (const [, word, reading] of markup.matchAll(RUBY_MARKUP)) {
      const previous = readings.get(word);
      readings.set(word, previous === undefined || previous === reading ? reading : null);
    }
  }
  return readings;
}

export function annotatePredictionExplanation(
  text: string,
  glossary: ReadonlyMap<string, string | null>,
  localSegments: readonly ReadingBodySegment[],
  extraReadings?: Readonly<Record<string, string>>,
): ReadingBodySegment[] {
  if (!KANJI.test(text)) return [{ text, furigana: null }];
  const local = new Map(localSegments.flatMap((segment) => segment.furigana ? [[segment.text, segment.furigana] as const] : []));
  for (const [word, reading] of Object.entries(extraReadings ?? {})) local.set(word, reading);
  const words = [...new Set([...local.keys(), ...glossary.keys()])]
    .filter((word) => (local.has(word) || (word.length >= 2 && glossary.get(word))) && text.includes(word))
    .sort((left, right) => right.length - left.length);
  const segments: ReadingBodySegment[] = [];
  let cursor = 0;
  let plainStart = 0;
  while (cursor < text.length) {
    const word = words.find((candidate) => text.startsWith(candidate, cursor)
      && !KANJI.test(text[cursor - 1] ?? "") && !KANJI.test(text[cursor + candidate.length] ?? ""));
    if (!word) {
      cursor += 1;
      continue;
    }
    if (plainStart < cursor) segments.push({ text: text.slice(plainStart, cursor), furigana: null });
    segments.push({ text: word, furigana: local.get(word) ?? glossary.get(word) ?? null });
    cursor += word.length;
    plainStart = cursor;
  }
  if (plainStart < text.length) segments.push({ text: text.slice(plainStart), furigana: null });
  return segments;
}
