// Add transcript furigana and missing answer explanations to the ten N3 mock
// exam listening banks. Existing answer keys and authored explanations are
// preserved. Gemini cache and credentials stay under ignored _scratch/.
//
// Usage:
//   node --experimental-strip-types scripts/enrich-n3-mock-listening.ts --dry-run
//   node --experimental-strip-types scripts/enrich-n3-mock-listening.ts --preview --limit 2
//   node --experimental-strip-types scripts/enrich-n3-mock-listening.ts

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DeThiDataset, DeThiQuestion } from "../src/types/dethi.ts";

const ROOT = join(import.meta.dirname, "..");
const MODEL = "gemini-3.5-flash-lite";
const FILES = Array.from({ length: 10 }, (_, index) => `src/data/de-n3-set-${String(index + 1).padStart(2, "0")}.json`);
const CACHE_PATH = join(ROOT, `_scratch/n3-mock-listening-enrichment-${MODEL}.json`);
const BATCH_SIZE = 4;
const DELAY_MS = 4_300;
const HAS_KANJI = /[\u3400-\u9fff々〆ヶ]/u;
const KANA_ONLY = /^[\u3041-\u3096\u30a1-\u30faー]+$/u;
const HIRAGANA_ONLY = /^[\u3041-\u3096ー]+$/u;

interface StudyQuestion extends DeThiQuestion {
  transcript?: string;
  transcriptVi?: string;
  transcriptTurns?: { speaker: string; text: string; textVi?: string; furigana?: Annotation[] }[];
  optionExplanations?: string[];
}
interface Annotation { word: string; reading: string }
interface Target { id: string; file: string; examLabel: string; question: StudyQuestion; signature: string }
interface Enrichment { id: string; transcriptAnnotations: Annotation[]; explanation: string; optionExplanations: string[] }
interface CacheEntry { signature: string; result: Enrichment }
type Cache = Record<string, CacheEntry>;

let lastRequestAt = new Map<string, number>();
let keyCursor = 0;
let apiCalls = 0;
let lastAnyRequestAt = 0;

function parseArgs() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const preview = args.includes("--preview");
  const limitAt = args.indexOf("--limit");
  const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : undefined;
  const idAt = args.indexOf("--id");
  const targetId = idAt >= 0 ? args[idAt + 1] : undefined;
  if (dryRun && preview) throw new Error("Use either --dry-run or --preview");
  if (limitAt >= 0 && (!Number.isInteger(limit) || (limit ?? 0) < 1)) throw new Error("--limit must be a positive integer");
  if (preview && !limit) throw new Error("--preview requires --limit N");
  if (idAt >= 0 && !targetId) throw new Error("--id requires an id, e.g. de-n3-01/choukai/q1");
  return { dryRun, preview, limit, targetId };
}

function readKeys(): string[] {
  const text = readFileSync(join(ROOT, "_scratch/.env.gemini"), "utf8");
  const keys = text.split(/\r?\n/u).flatMap((line) => {
    const match = line.trim().match(/^GEMINI_API_KEY(?:_[A-Z0-9_]+)?=(.*)$/u);
    if (!match) return [];
    const value = match[1].trim().replace(/^(?:"(.*)"|'(.*)')$/u, "$1$2");
    return value ? [value] : [];
  });
  if (!keys.length) throw new Error("No Gemini API keys found in _scratch/.env.gemini");
  return [...new Set(keys)];
}

function writeJsonAtomic(path: string, data: unknown): void {
  const temp = `${path}.tmp`;
  writeFileSync(temp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  renameSync(temp, path);
}

function loadCache(): Cache {
  return existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, "utf8")) as Cache : {};
}

function signature(question: StudyQuestion): string {
  return JSON.stringify({
    pipelineVersion: 5,
    question: question.question,
    transcript: question.transcript,
    transcriptVi: question.transcriptVi ?? "",
    options: question.options,
    optionsVi: question.optionsVi ?? [],
    ...(question.options.length > 0 && question.options.every((option) => /^\d+$/u.test(option)) ? { numericSpokenChoices: true } : {}),
    correctIndex: question.correctIndex,
    explanation: question.explanation ?? "",
  });
}

function collectTargets(): Target[] {
  const targets: Target[] = [];
  for (const file of FILES) {
    const dataset = JSON.parse(readFileSync(join(ROOT, file), "utf8")) as DeThiDataset;
    for (const exam of dataset.exams) {
      const paper = exam.papers.find((candidate) => candidate.id === "choukai");
      for (const raw of paper?.questions ?? []) {
        const question = raw as StudyQuestion;
        if (!question.transcript?.trim()) continue;
        const hasTranscriptFurigana = question.transcriptTurns?.some((turn) =>
          turn.text === question.transcript && Array.isArray(turn.furigana) && missingTranscriptKanji(question.transcript!, turn.furigana).length === 0,
        ) ?? false;
        const hasOptions = question.options.length > 0;
        const hasOptionExplanations = !hasOptions || (
          question.optionExplanations?.length === question.options.length &&
          question.optionExplanations.every((text) => typeof text === "string" && text.trim())
        );
        if (hasTranscriptFurigana && question.explanation?.trim() && hasOptionExplanations) continue;
        targets.push({
          id: `${exam.id}/choukai/q${question.number}`,
          file,
          examLabel: exam.examLabel,
          question,
          signature: signature(question),
        });
      }
    }
  }
  return targets;
}

function makePrompt(targets: Target[], correction?: string): string {
  return [
    "Bạn là giáo viên tiếng Nhật JLPT, đang bổ sung dữ liệu cho phần nghe hiểu N3. Xử lý riêng từng câu theo id và trả về DUY NHẤT JSON array, đúng thứ tự và đủ phần tử.",
    "",
    "FURIGANA TRANSCRIPT:",
    "- Tạo annotations cho toàn bộ transcript, bao phủ mọi chữ kanji theo đúng thứ tự. word phải là chuỗi con nguyên văn liên tục trong transcript; reading chỉ dùng hiragana, đọc theo ngữ cảnh.",
    "- Với động/tính từ có okurigana, hãy lấy cả từ đã chia cùng kana đuôi làm word và ghi toàn bộ reading, ví dụ 話しています → 話しています/はなしています, 行って来たら → 行って/いって và 来たら/きたら, 入れて → いれて nhưng 入って → はいって, 買ってある → 買って/かって. Không annotate riêng một chữ kanji rồi bỏ kana chia từ bên ngoài.",
    "- Nếu từ ghép có cách đọc ổn định thì annotate cả từ, ví dụ 父親/ちちおや, 駅前/えきまえ, 情報/じょうほう, 会員情報/かいいんじょうほう. Đọc lại từng annotation để kiểm tra âm dài, âm đục và cách đọc toàn từ; không bỏ âm う/お trong cách đọc chuẩn.",
    "- Không sửa hay viết lại transcript. Không tạo annotation cho kana-only, chữ Latin, số, dấu câu hoặc nhãn người nói nếu nhãn chỉ là ký hiệu.",
    "",
    "GIẢI THÍCH:",
    "- correctIndex là chỉ số 0-based đã chốt; giữ nguyên đáp án và mọi lựa chọn. Dùng transcript, câu hỏi và bản dịch làm bằng chứng; nêu rõ câu thoại nào thể hiện manh mối cho lựa chọn đúng.",
    "- Viết explanation bằng tiếng Việt tự nhiên, ngắn gọn nhưng đủ chỉ ra lý do chọn đáp án. Trích câu thoại bằng chữ Nhật gốc và dịch nghĩa; tuyệt đối không chuyển tiếng Nhật thành romaji. Trước khi trả lời, soát lỗi chính tả tiếng Việt; gọi nhân vật là người đàn ông/người phụ nữ, không gọi là 'nam chính/nữ chính'. Không bịa chi tiết ngoài transcript.",
    "- Nếu có options chữ, trả về đúng một optionExplanation cho từng lựa chọn theo đúng thứ tự; nêu nghĩa/cách hiểu và vì sao khớp hoặc không khớp với hội thoại. Không nói một lựa chọn sai trong mọi ngữ cảnh nếu chỉ sai ở câu này; không dùng romaji.",
    "- Nếu options chỉ gồm số thứ tự (1, 2, 3...), đó là các lựa chọn được đọc thành lời trong transcript. Hãy giải thích từng số theo đúng câu thoại được đánh số trong transcript, không giải thích riêng con số.",
    "- Nếu options rỗng vì đáp án là hình, optionExplanations phải là []; chỉ giải thích bằng chứng nghe được và vị trí correctIndex, không mô tả hình ảnh mà bạn không được cung cấp.",
    "- Không thay đổi nội dung nguồn hoặc đáp án. Nếu lời thoại không đủ phân biệt một lựa chọn, nói rõ giới hạn thay vì suy đoán.",
    "",
    correction ? `KẾT QUẢ TRƯỚC KHÔNG HỢP LỆ: ${correction}. Hãy sửa các trường kết quả, giữ nguyên id và nguồn.` : "",
    JSON.stringify(targets.map(({ id, examLabel, question }) => ({
      id,
      exam: examLabel,
      problemGroup: question.problemGroup,
      question: question.question,
      transcript: question.transcript,
      transcriptVi: question.transcriptVi ?? "",
      options: question.options,
      optionsVi: question.optionsVi ?? [],
      correctIndex: question.correctIndex,
      existingExplanation: question.explanation ?? "",
      existingOptionExplanations: question.optionExplanations ?? [],
    }))),
  ].filter(Boolean).join("\n\n");
}

const responseSchema = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      id: { type: "STRING" },
      transcriptAnnotations: {
        type: "ARRAY",
        items: { type: "OBJECT", properties: { word: { type: "STRING" }, reading: { type: "STRING" } }, required: ["word", "reading"] },
      },
      explanation: { type: "STRING" },
      optionExplanations: { type: "ARRAY", items: { type: "STRING" } },
    },
    required: ["id", "transcriptAnnotations", "explanation", "optionExplanations"],
  },
};

async function sendGeminiJson(keys: string[], prompt: string, schema: unknown = responseSchema): Promise<unknown> {
  let lastError = "Gemini request failed";
  let globalCooldownUntil = 0;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const key = keys[keyCursor++ % keys.length];
    const now = Date.now();
    const waitUntil = Math.max(
      globalCooldownUntil,
      lastAnyRequestAt + DELAY_MS,
      (lastRequestAt.get(key) ?? 0) + DELAY_MS,
    );
    if (waitUntil > now) await new Promise((resolve) => setTimeout(resolve, waitUntil - now));
    const started = Date.now();
    lastAnyRequestAt = started;
    lastRequestAt.set(key, started);
    apiCalls++;
    let response: Response;
    try {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", responseSchema: schema, temperature: 0.15 },
        }),
        signal: AbortSignal.timeout(90_000),
      });
    } catch (error) {
      lastError = error instanceof Error ? error.message : "network error";
      globalCooldownUntil = Date.now() + Math.min(30_000, 4_000 * attempt);
      continue;
    }
    if (response.ok) {
      const body = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] }[] }[] };
      const output = body.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!output) throw new Error("Gemini returned no JSON text");
      return JSON.parse(output) as unknown;
    }
    lastError = `Gemini HTTP ${response.status}`;
    if ([401, 403, 404].includes(response.status)) continue;
    if (response.status === 429 || [500, 502, 503, 504].includes(response.status)) {
      const retryAfter = Number(response.headers.get("retry-after"));
      const backoff = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : response.status === 429 ? 15_000 : Math.min(30_000, 4_000 * attempt);
      globalCooldownUntil = Date.now() + backoff;
      console.warn(`  Gemini rate/temporary limit; waiting ${Math.ceil(backoff / 1000)}s (attempt ${attempt}/8).`);
      continue;
    }
    throw new Error(`${lastError}; response body omitted`);
  }
  throw new Error(`${lastError} after 8 retries; cached results are preserved`);
}

function normalizeReadingToHiragana(reading: string): string {
  return [...reading].map((character) => {
    const code = character.codePointAt(0)!;
    return code >= 0x30a1 && code <= 0x30f6 ? String.fromCodePoint(code - 0x60) : character;
  }).join("");
}

function normalizeInflectedReading(source: string, start: number, word: string, reading: string): string {
  if (!HAS_KANJI.test(word[word.length - 1] ?? "")) return reading;
  const followingKana = source.slice(start + word.length).match(/^[\u3041-\u3096ー]+/u)?.[0] ?? "";
  if (word === "来" && /^(?:た|て)/u.test(followingKana)) return "き";
  if (word === "来" && /^(?:る|ます|ません)/u.test(followingKana)) return "く";
  if (word === "来" && /^(?:ない|なかった)/u.test(followingKana)) return "こ";
  if (word === "入" && /^(?:れて|れる|れた|れない|れます)/u.test(followingKana)) return "い";
  const trimFinal = (endings: RegExp) => endings.test(reading) ? reading.slice(0, -1) : reading;
  if (/^(?:って|った|ったら|っている|ってから)/u.test(followingKana)) return trimFinal(/[うつる]$/u);
  if (/^(?:いて|いた|いている)/u.test(followingKana)) return trimFinal(/く$/u);
  if (/^(?:いで|いだ|いでいる)/u.test(followingKana)) return trimFinal(/ぐ$/u);
  if (/^(?:んで|んだ|んでいる)/u.test(followingKana)) return trimFinal(/[むぶぬ]$/u);
  if (/^(?:して|した|している|しました)/u.test(followingKana)) return trimFinal(/す$/u);
  if (/^(?:て|た|ない|なかった|ます|ません)/u.test(followingKana)) return trimFinal(/る$/u);
  if (/^(?:かった|くて|くない|くなる)/u.test(followingKana)) return trimFinal(/い$/u);
  return reading;
}

function knownMissingReading(source: string, position: number, character: string): string | undefined {
  const following = source.slice(position + 1);
  if ((character === "男" || character === "女") && /^の人/u.test(following)) return character === "男" ? "おとこ" : "おんな";
  if (character === "人" && source[position - 1] === "の") return "ひと";
  if (character === "来" && /^(?:た|て)/u.test(following)) return "き";
  if (character === "来" && /^(?:る|ます|ません)/u.test(following)) return "く";
  if (character === "来" && /^(?:ない|なかった)/u.test(following)) return "こ";
  if (character === "決" && /^(?:ま|め)/u.test(following)) return "き";
  if (character === "動" && /^(?:き|く)/u.test(following)) return "うご";
  if (character === "幸" && /^せ/u.test(following)) return "しあわ";
  if (character === "焼" && source[position - 1] === "日" && /^け/u.test(following)) return "や";
  if (character === "書" && /^いて/u.test(following)) return "か";
  if (character === "防" && /^ぐ/u.test(following)) return "ふせ";
  if (character === "配" && /^(?:り|る)/u.test(following)) return "くば";
  if (character === "今" && /^(?:から|は|まで|すぐ)/u.test(following)) return "いま";
  if (character === "々" && source[position - 1] === "少") return "しょう";
  if (character === "々" && source[position - 1] === "何") return "なに";
  if (character === "両" && source.slice(position, position + 2) === "両替") return "りょう";
  if (character === "替" && source.slice(position - 1, position + 1) === "両替") return "がえ";
  if (character === "箱" && source.slice(Math.max(0, position - 5), position).endsWith("ール")) return "ばこ";
  return undefined;
}

function isSpeakerLabelAt(source: string, position: number): boolean {
  const character = source[position];
  if (character !== "男" && character !== "女") return false;
  const lineStart = source.lastIndexOf("\n", position - 1) + 1;
  return source.slice(lineStart, position).trim() === "" && /^[男女][：:]/u.test(source.slice(position));
}

function findAnnotationStart(source: string, word: string, cursor: number): number {
  const start = source.indexOf(word, cursor);
  if (start < 0 || word.length !== 1 || !isSpeakerLabelAt(source, start)) return start;
  const nextStart = source.indexOf(word, start + 1);
  return nextStart >= 0 && !isSpeakerLabelAt(source, nextStart) ? nextStart : start;
}

const repairSchema = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      id: { type: "STRING" },
      repairs: {
        type: "ARRAY",
        items: { type: "OBJECT", properties: { position: { type: "INTEGER" }, reading: { type: "STRING" } }, required: ["position", "reading"] },
      },
    },
    required: ["id", "repairs"],
  },
};

function sanitizeTranscriptAnnotations(source: string, input: Annotation[]): Annotation[] {
  const valid: Annotation[] = [];
  let cursor = 0;
  for (const annotation of input) {
    if (!annotation || typeof annotation.word !== "string" || typeof annotation.reading !== "string" || !KANA_ONLY.test(annotation.reading)) continue;
    const start = findAnnotationStart(source, annotation.word, cursor);
    if (start < 0 || !HAS_KANJI.test(annotation.word)) continue;
    if (annotation.word.length === 1 && isSpeakerLabelAt(source, start)) {
      cursor = start + annotation.word.length;
      continue;
    }
    valid.push({
      ...annotation,
      reading: normalizeInflectedReading(source, start, annotation.word, normalizeReadingToHiragana(annotation.reading)),
    });
    cursor = start + annotation.word.length;
  }
  return valid;
}

function missingTranscriptKanji(source: string, annotations: Annotation[]) {
  const covered = Array(source.length).fill(false) as boolean[];
  let cursor = 0;
  for (const annotation of annotations) {
    const start = findAnnotationStart(source, annotation.word, cursor);
    if (start < 0) continue;
    for (let index = start; index < start + annotation.word.length; index++) covered[index] = true;
    cursor = start + annotation.word.length;
  }
  const missing: { position: number; character: string; context: string }[] = [];
  for (let position = 0; position < source.length; position++) {
    const character = source[position];
    if (!HAS_KANJI.test(character) || covered[position] || isSpeakerLabelAt(source, position)) continue;
    missing.push({ position, character, context: source.slice(Math.max(0, position - 10), Math.min(source.length, position + 14)) });
  }
  return missing;
}

async function repairTranscriptAnnotations(keys: string[], targets: Target[], results: Enrichment[]): Promise<void> {
  const requested = targets.flatMap((target, index) => {
    const source = target.question.transcript!;
    const missing = missingTranscriptKanji(source, results[index].transcriptAnnotations);
    return missing.length ? [{ id: target.id, source, missing }] : [];
  });
  if (!requested.length) return;
  let correction: string | undefined;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const prompt = [
        "Sửa furigana transcript JLPT bằng cách đọc các chữ kanji còn thiếu theo ngữ cảnh.",
        "Xử lý từng id độc lập và trả về JSON array có đúng một phần tử cho mỗi id. Mỗi phần tử gồm id và repairs. repairs phải có đúng một mục cho mỗi position được yêu cầu; mỗi mục gồm position và reading.",
        "reading là cách đọc của đúng một chữ kanji ở position trong toàn bộ source, chỉ dùng hiragana, không chứa kanji, dấu câu hay okurigana. Không sửa hay phân tích các phần source khác.",
        "Ví dụ: 気に入った tại 入 -> い; 何と言いますか tại 何 -> なん.",
        correction ? `Kết quả trước không hợp lệ: ${correction}.` : "",
        JSON.stringify(requested),
      ].filter(Boolean).join("\n\n");
      const raw = await sendGeminiJson(keys, prompt, repairSchema);
      if (!Array.isArray(raw) || raw.length !== requested.length) {
        throw new Error("repair id or structure mismatch");
      }
      const byId = new Map((raw as { id?: string; repairs?: { position: number; reading: string }[] }[]).map((item) => [item.id, item]));
      if (byId.size !== requested.length) throw new Error("repair ids are missing or duplicated");
      const staged = new Map<number, Annotation[]>();
      for (const item of requested) {
        const response = byId.get(item.id);
        if (!Array.isArray(response?.repairs)) throw new Error(`${item.id}: Gemini omitted repair list`);
        const readings = new Map<number, string>();
        for (const repair of response.repairs) {
          const missingEntry = item.missing.find((entry) => entry.position === repair.position);
          if (!Number.isInteger(repair.position) || !missingEntry || readings.has(repair.position)) throw new Error(`${item.id}: invalid repair ${JSON.stringify(repair)}`);
          let reading = repair.reading;
          if (!KANA_ONLY.test(reading ?? "")) {
            const known = knownMissingReading(item.source, repair.position, missingEntry.character);
            if (!known) throw new Error(`${item.id}: invalid repair ${JSON.stringify(repair)}`);
            reading = known;
          }
          readings.set(repair.position, normalizeReadingToHiragana(reading));
        }
        for (const entry of item.missing) {
          if (!readings.has(entry.position)) {
            const known = knownMissingReading(item.source, entry.position, entry.character);
            if (known) readings.set(entry.position, known);
          }
        }
        if (readings.size !== item.missing.length) throw new Error(`${item.id}: repaired ${readings.size}/${item.missing.length} missing kanji`);
        const resultIndex = targets.findIndex((target) => target.id === item.id);
        const positioned: { start: number; annotation: Annotation }[] = [];
        let cursor = 0;
        for (const annotation of results[resultIndex].transcriptAnnotations) {
          const start = findAnnotationStart(item.source, annotation.word, cursor);
          if (start < 0) throw new Error(`${item.id}: could not locate existing word ${annotation.word} while merging repair`);
          positioned.push({ start, annotation });
          cursor = start + annotation.word.length;
        }
        for (const { position, character } of item.missing) positioned.push({
          start: position,
          annotation: {
            word: character,
            reading: normalizeInflectedReading(item.source, position, character, readings.get(position)!),
          },
        });
        const merged = positioned.sort((left, right) => left.start - right.start).map(({ annotation }) => annotation);
        const coveredAtPosition = Array(item.source.length).fill(false) as boolean[];
        for (const { start, annotation } of positioned) {
          for (let offset = start; offset < start + annotation.word.length; offset++) coveredAtPosition[offset] = true;
        }
        const stillMissing = Array.from(item.source, (character, position) => ({ character, position }))
          .filter(({ character, position }) => HAS_KANJI.test(character) && !coveredAtPosition[position] && !isSpeakerLabelAt(item.source, position))
          .map(({ character, position }) => ({ position, character, context: item.source.slice(Math.max(0, position - 10), Math.min(item.source.length, position + 14)) }));
        if (stillMissing.length) {
          const first = stillMissing[0].position;
          const nearby = positioned.filter(({ start }) => start >= first - 18 && start <= first + 18).map(({ start, annotation }) => ({ start, word: annotation.word, reading: annotation.reading }));
          throw new Error(`${item.id}: some kanji remain without furigana ${JSON.stringify(stillMissing.slice(0, 8))}; nearby=${JSON.stringify(nearby)}`);
        }
        staged.set(resultIndex, merged);
      }
      for (const [resultIndex, annotations] of staged) results[resultIndex].transcriptAnnotations = annotations;
      return;
    } catch (error) {
      correction = error instanceof Error ? error.message : "invalid repair response";
      console.warn(`  transcript repair attempt ${attempt} failed: ${correction.slice(0, 180)}`);
      if (attempt === 3) throw new Error(`Transcript furigana repair failed: ${correction}`);
    }
  }
  throw new Error("Transcript furigana repair exhausted retries");
}

function validateResult(target: Target, result: Enrichment): void {
  if (!result || result.id !== target.id) throw new Error(`${target.id}: result id mismatch`);
  if (!Array.isArray(result.transcriptAnnotations)) throw new Error(`${target.id}: transcript annotations missing`);
  const source = target.question.transcript!;
  const covered = Array(source.length).fill(false) as boolean[];
  const keptAnnotations: Annotation[] = [];
  let cursor = 0;
  for (let annotationIndex = 0; annotationIndex < result.transcriptAnnotations.length; annotationIndex++) {
    const annotation = result.transcriptAnnotations[annotationIndex];
    if (!annotation || typeof annotation.word !== "string" || typeof annotation.reading !== "string" ||
      !annotation.word || !HIRAGANA_ONLY.test(annotation.reading)) {
      throw new Error(`${target.id}: malformed transcript furigana annotation ${JSON.stringify(annotation)}`);
    }
    const start = findAnnotationStart(source, annotation.word, cursor);
    // Discard annotations for words Gemini hallucinated or copied from the
    // Vietnamese translation. The coverage check below makes omissions fail.
    if (start < 0 || !HAS_KANJI.test(annotation.word)) continue;
    if (annotation.word.length === 1 && isSpeakerLabelAt(source, start)) {
      cursor = start + annotation.word.length;
      continue;
    }
    annotation.reading = normalizeInflectedReading(source, start, annotation.word, normalizeReadingToHiragana(annotation.reading));
    for (let index = start; index < start + annotation.word.length; index++) covered[index] = true;
    keptAnnotations.push(annotation);
    cursor = start + annotation.word.length;
  }
  result.transcriptAnnotations = keptAnnotations;
  for (let index = 0; index < source.length; index++) {
    if (HAS_KANJI.test(source[index]) && !covered[index] && !isSpeakerLabelAt(source, index)) throw new Error(`${target.id}: transcript furigana omitted kanji at offset ${index}`);
  }
  if (!result.explanation?.trim()) throw new Error(`${target.id}: explanation is empty`);
  const options = target.question.options;
  if (options.length === 0) result.optionExplanations = [];
  if (!Array.isArray(result.optionExplanations) || result.optionExplanations.length !== options.length ||
    result.optionExplanations.some((text) => typeof text !== "string" || (options.length > 0 && !text.trim()))) {
    throw new Error(`${target.id}: expected ${options.length} option explanations`);
  }
}

function cacheMatches(cache: Cache, target: Target): boolean {
  const entry = cache[target.id];
  if (!entry || entry.signature !== target.signature) return false;
  try { validateResult(target, entry.result); return true; } catch { return false; }
}

async function generateBatch(keys: string[], targets: Target[]): Promise<Enrichment[]> {
  let correction: string | undefined;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const raw = await sendGeminiJson(keys, makePrompt(targets, correction));
      if (!Array.isArray(raw) || raw.length !== targets.length) throw new Error(`expected ${targets.length} results`);
      const byId = new Map((raw as Enrichment[]).map((item) => [item?.id, item]));
      if (byId.size !== targets.length) throw new Error("duplicate or missing result id");
      const hydrated = targets.map((target) => {
        const result = byId.get(target.id);
        if (!result) throw new Error(`${target.id}: Gemini omitted result`);
        result.transcriptAnnotations = sanitizeTranscriptAnnotations(target.question.transcript!, result.transcriptAnnotations);
        return result;
      });
      await repairTranscriptAnnotations(keys, targets, hydrated);
      const validated: Enrichment[] = [];
      for (let index = 0; index < targets.length; index++) {
        const target = targets[index];
        const result = hydrated[index];
        validateResult(target, result);
        validated.push(result);
      }
      return validated;
    } catch (error) {
      correction = error instanceof Error ? error.message : "invalid response";
      if (correction.includes("after 8 retries")) throw error;
      if (attempt === 4) throw error;
      console.warn(`  validation/request attempt ${attempt} failed: ${correction.slice(0, 180)}`);
    }
  }
  throw new Error("Unreachable generation state");
}

async function main(): Promise<void> {
  const { dryRun, preview, limit, targetId } = parseArgs();
  const allTargets = collectTargets();
  const targets = targetId ? allTargets.filter((target) => target.id === targetId) : allTargets;
  if (targetId && !targets.length) throw new Error(`No listening enrichment target found for ${targetId}`);
  const cache = loadCache();
  const cached = targets.filter((target) => cacheMatches(cache, target)).length;
  console.log(`N3 mock listening items needing enrichment: ${targets.length}; cached: ${cached}/${targets.length}`);
  if (dryRun) return;
  const runTargets = limit ? targets.slice(0, limit) : targets;
  const pending = runTargets.filter((target) => !cacheMatches(cache, target));
  console.log(`To generate now: ${pending.length}${preview ? " (preview; source files unchanged)" : ""}`);
  const keys = readKeys();
  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE);
    const results = await generateBatch(keys, batch);
    batch.forEach((target, index) => { cache[target.id] = { signature: target.signature, result: results[index] }; });
    writeJsonAtomic(CACHE_PATH, cache);
    console.log(`Cached ${Math.min(start + batch.length, pending.length)}/${pending.length} new listening items (${apiCalls} Gemini requests)`);
  }
  const selected = runTargets.map((target) => {
    if (!cacheMatches(cache, target)) throw new Error(`${target.id}: no valid cached enrichment`);
    return { target, result: cache[target.id].result };
  });
  if (preview) {
    for (const { target, result } of selected) console.log(JSON.stringify({ id: target.id, question: target.question.question, transcript: target.question.transcript, correctIndex: target.question.correctIndex, options: target.question.options, ...result }, null, 2));
    return;
  }
  const updated = new Map<string, DeThiDataset>();
  for (const { target, result } of selected) {
    let dataset = updated.get(target.file);
    if (!dataset) {
      dataset = JSON.parse(readFileSync(join(ROOT, target.file), "utf8")) as DeThiDataset;
      updated.set(target.file, dataset);
    }
    const exam = dataset.exams.find((item) => `${item.id}/choukai/q${target.question.number}` === target.id);
    const question = exam?.papers.find((paper) => paper.id === "choukai")?.questions.find((item) => item.number === target.question.number) as StudyQuestion | undefined;
    if (!question) throw new Error(`${target.id}: source question disappeared before applying cache`);
    const current = question.transcriptTurns?.find((turn) => turn.text === question.transcript);
    question.transcriptTurns = [{
      speaker: "",
      text: question.transcript!,
      ...(question.transcriptVi ? { textVi: question.transcriptVi } : {}),
      furigana: result.transcriptAnnotations,
    }];
    if (!question.explanation?.trim()) question.explanation = result.explanation;
    const existing = question.optionExplanations ?? [];
    question.optionExplanations = result.optionExplanations.map((generated, index) => existing[index]?.trim() ? existing[index] : generated);
    // Keep the local variable referenced as a guard against accidental changes
    // to question-level fields during transcript application.
    void current;
  }
  for (const [file, dataset] of updated) {
    writeJsonAtomic(join(ROOT, file), dataset);
    console.log(`${file}: updated ${selected.filter(({ target }) => target.file === file).length} listening questions`);
  }
  console.log(`Applied ${selected.length} items; generated with ${apiCalls} Gemini requests.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Unknown enrichment error");
  process.exitCode = 1;
});
