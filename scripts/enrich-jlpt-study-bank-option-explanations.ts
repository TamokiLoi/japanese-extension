// Fill missing Vietnamese explanations for each text answer choice in N3 Goi,
// Bunpo, and Reading study banks. Gemini keys and the resumable response cache
// stay under the ignored local _scratch directory.
//
// Usage:
//   node --experimental-strip-types scripts/enrich-jlpt-study-bank-option-explanations.ts --dry-run
//   node --experimental-strip-types scripts/enrich-jlpt-study-bank-option-explanations.ts --preview --bank Bunpo --limit 2
//   node --experimental-strip-types scripts/enrich-jlpt-study-bank-option-explanations.ts

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DeThiDataset, DeThiPaper, DeThiQuestion } from "../src/types/dethi.ts";

const ROOT = join(import.meta.dirname, "..");
const MODEL = "gemini-3.5-flash-lite";
const CACHE_VERSION = 1;
const DATASET_PATHS = [
  "src/data/dethi-n3-cac-nam.json",
  ...Array.from({ length: 10 }, (_, index) => `src/data/de-n3-set-${String(index + 1).padStart(2, "0")}.json`),
];
const PREDICTION_PATH = "src/data/jlpt-n3-prediction-2026-kanji.json";
const SOURCE_PATHS = [...DATASET_PATHS, PREDICTION_PATH];
const CACHE_PATH = join(ROOT, `_scratch/jlpt-study-bank-option-explanations-${MODEL}.json`);
const BATCH_SIZE = 6;
const DELAY_MS = 4_300;

type Bank = "Goi" | "Bunpo" | "Reading";

interface StudyQuestion extends DeThiQuestion {
  correctIndex: number;
  optionExplanations?: string[];
}

interface SourceFile {
  path: string;
  dataset?: DeThiDataset;
  predictionData?: { meta: Record<string, unknown>; questions: StudyQuestion[] };
}

interface Target {
  id: string;
  file: string;
  bank: Bank;
  examLabel: string;
  section: string;
  problemGroup: string;
  question: StudyQuestion;
  sourceSignature: string;
}

interface Enrichment {
  id: string;
  optionExplanations: string[];
}

interface CachedEnrichment {
  version: number;
  sourceSignature: string;
  result: Enrichment;
}

type Cache = Record<string, CachedEnrichment>;

let lastGeminiRequestAt = 0;
let apiCallCount = 0;

const responseSchema = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      id: { type: "STRING" },
      optionExplanations: { type: "ARRAY", items: { type: "STRING" } },
    },
    required: ["id", "optionExplanations"],
  },
};

function parseArgs() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const preview = args.includes("--preview");
  const bankIndex = args.indexOf("--bank");
  const bank = bankIndex >= 0 ? args[bankIndex + 1] as Bank | undefined : undefined;
  if (bankIndex >= 0 && !["Goi", "Bunpo", "Reading"].includes(bank ?? "")) throw new Error("--bank must be Goi, Bunpo, or Reading");
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex >= 0 ? Number(args[limitIndex + 1]) : undefined;
  if (limitIndex >= 0 && (!Number.isInteger(limit) || (limit ?? 0) < 1)) {
    throw new Error("--limit must be a positive integer");
  }
  if (dryRun && preview) throw new Error("Use either --dry-run or --preview, not both");
  if (preview && !limit) throw new Error("--preview requires --limit N so it only generates a small sample");
  return { dryRun, preview, limit, bank };
}

function readApiKeys(): string[] {
  const path = join(ROOT, "_scratch/.env.gemini");
  const text = readFileSync(path, "utf8");
  const keys = text.split(/\r?\n/u).flatMap((line) => {
    const match = line.trim().match(/^GEMINI_API_KEY(?:_[A-Z0-9_]+)?=(.*)$/u);
    if (!match) return [];
    let value = match[1].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    return value ? [value] : [];
  });
  if (!keys.length) throw new Error("No Gemini API keys found in _scratch/.env.gemini");
  return keys;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function writeJsonAtomic(path: string, data: unknown): void {
  const tempPath = `${path}.tmp`;
  writeFileSync(tempPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  renameSync(tempPath, path);
}

function loadCache(): Cache {
  if (!existsSync(CACHE_PATH)) return {};
  return JSON.parse(readFileSync(CACHE_PATH, "utf8")) as Cache;
}

function classifyBank(paper: DeThiPaper, question: DeThiQuestion): Bank | undefined {
  if (paper.id === "moji-goi") return "Goi";
  if (paper.id !== "bunpou-dokkai") return undefined;
  if (/^問題[1-3]$/u.test(question.problemGroup)) return "Bunpo";
  if (/^問題[4-7]$/u.test(question.problemGroup)) return "Reading";
  return undefined;
}

function hasCompleteExplanations(question: StudyQuestion): boolean {
  return question.optionExplanations?.length === question.options.length &&
    question.optionExplanations.every((text) => typeof text === "string" && text.trim().length > 0);
}

function sourceSignature(question: StudyQuestion): string {
  return JSON.stringify({
    question: question.question,
    questionVi: question.questionVi ?? "",
    passage: question.passage ?? "",
    passageVi: question.passageVi ?? question.readingPresentation?.translationVi ?? question.passageSentencesVi?.join("\n") ?? "",
    underline: question.underline ?? "",
    options: question.options,
    optionsVi: question.optionsVi ?? [],
    correctIndex: question.correctIndex,
    problemGroup: question.problemGroup,
  });
}

function predictionMatchKey(question: StudyQuestion): string | undefined {
  // Match the runtime helper in src/popup/n3Prediction2026.ts exactly.
  if (question.correctIndex === null) return undefined;
  const answer = question.options[question.correctIndex];
  if (!answer) return undefined;
  const normalize = (text: string) => text.normalize("NFKC").replace(/[\s。！？!?]/gu, "");
  return JSON.stringify([
    normalize(question.question),
    question.options.map(normalize),
    normalize(answer),
  ]);
}

function collectTargets(files: SourceFile[]): Target[] {
  const targets: Target[] = [];
  const sourceGoiFingerprints = new Set<string>();
  let predictionLinked = 0;
  for (const { path, dataset } of files) {
    if (!dataset) continue;
    for (const exam of dataset.exams) {
      for (const paper of exam.papers) {
        for (const sourceQuestion of paper.questions) {
          if (paper.id === "moji-goi" && paper.gradingAvailable !== false && sourceQuestion.problemGroup === "問題1") {
            const fingerprint = predictionMatchKey(sourceQuestion as StudyQuestion);
            if (fingerprint) {
              sourceGoiFingerprints.add(fingerprint);
            }
          }
          const bank = classifyBank(paper, sourceQuestion);
          if (!bank) continue; // Listening and any unclassified section are out of scope.
          const question = sourceQuestion as StudyQuestion;
          if (question.options?.length !== 4 || question.options.some((option) => typeof option !== "string" || !option.trim())) continue;
          if (question.optionsImage || question.questionImage) continue;
          if (question.question.includes("★")) continue;
          if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= question.options.length) continue;
          if (hasCompleteExplanations(question)) continue;
          const id = `${exam.id}/${paper.id}/${question.problemGroup}/q${question.number}`;
          targets.push({
            id,
            file: path,
            bank,
            examLabel: exam.examLabel,
            section: paper.label,
            problemGroup: question.problemGroup,
            question,
            sourceSignature: sourceSignature(question),
          });
        }
      }
    }
  }
  const prediction = files.find((file) => file.path === PREDICTION_PATH)?.predictionData;
  for (const question of prediction?.questions ?? []) {
    // Matched questions inherit the explanation from their source Goi record
    // in n3Prediction2026.ts. Only unmatched prediction items need their own.
    const fingerprint = predictionMatchKey(question);
    if (fingerprint && sourceGoiFingerprints.has(fingerprint)) {
      predictionLinked++;
      continue;
    }
    if (question.options?.length !== 4 || question.options.some((option) => typeof option !== "string" || !option.trim())) continue;
    if (question.optionsImage || question.questionImage || question.question.includes("★")) continue;
    if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= question.options.length) continue;
    if (hasCompleteExplanations(question)) continue;
    const id = `n3-prediction-2026-kanji/moji-goi/${question.problemGroup}/q${question.number}`;
    targets.push({
      id,
      file: PREDICTION_PATH,
      bank: "Goi",
      examLabel: "Dự đoán đề 2026 · Đọc Kanji",
      section: "Đọc Kanji",
      problemGroup: question.problemGroup,
      question,
      sourceSignature: sourceSignature(question),
    });
  }
  const idCounts = new Map<string, number>();
  for (const target of targets) idCounts.set(target.id, (idCounts.get(target.id) ?? 0) + 1);
  const idOccurrences = new Map<string, number>();
  for (const target of targets) {
    const duplicateCount = idCounts.get(target.id) ?? 0;
    if (duplicateCount < 2) continue;
    const baseId = target.id;
    const occurrence = (idOccurrences.get(baseId) ?? 0) + 1;
    idOccurrences.set(baseId, occurrence);
    target.id = `${baseId}/duplicate-${occurrence}`;
  }
  console.log(`Prediction bank: ${prediction?.questions.length ?? 0} questions; ${predictionLinked} link to source Goi records; ${prediction?.questions.length ? prediction.questions.length - predictionLinked : 0} need standalone coverage.`);
  return targets;
}

function makePrompt(targets: Target[], correction?: string): string {
  const input = targets.map(({ id, bank, examLabel, section, problemGroup, question }) => ({
    id,
    bank,
    exam: examLabel,
    section,
    problemGroup,
    question: question.question,
    questionVi: question.questionVi ?? "",
    passage: question.passage ?? "",
    passageVi: question.passageVi ?? question.readingPresentation?.translationVi ?? question.passageSentencesVi?.join("\n") ?? "",
    underline: question.underline ?? "",
    options: question.options,
    optionsVi: question.optionsVi ?? [],
    correctIndex: question.correctIndex,
    sourceExplanation: question.explanation ?? "",
    existingOptionExplanations: question.optionExplanations ?? [],
  }));
  return [
    "Bạn là giáo viên tiếng Nhật JLPT, viết lời giải cho người học bằng tiếng Việt tự nhiên.",
    "Xử lý độc lập từng câu theo id. Trả về DUY NHẤT một JSON array, đúng thứ tự và đủ số lượng, không thêm markdown.",
    "",
    "YÊU CẦU:",
    "- Mỗi câu phải có đúng 4 optionExplanations theo đúng thứ tự options; giải thích RIÊNG từng lựa chọn, kể cả lựa chọn đúng, vì sao hợp hoặc không hợp với chính câu này.",
    "- correctIndex là chỉ số 0-based đã được xác định từ đề; tuyệt đối không thay đổi đáp án, options hay bất kỳ nội dung tiếng Nhật nào.",
    "- Dựa trên câu hỏi, passage và sourceExplanation nếu có. Nêu dấu hiệu cụ thể như cách kết hợp từ, trợ từ, chia động từ/tính từ, quan hệ giữa các vế, nghĩa hoặc sắc thái. Không bịa ngữ cảnh hay quy tắc; nếu dữ liệu không đủ, nói rõ giới hạn.",
    "- Với lựa chọn sai, nói ngắn gọn nghĩa/cách dùng của nó khi xác định được và vì sao không khớp ở đây; không khẳng định lựa chọn đó sai trong mọi ngữ cảnh. Với đáp án đúng, chỉ ra dấu hiệu trong nguồn hỗ trợ lựa chọn đó.",
    "- Mỗi mục tối đa 2 câu, đủ phân biệt phương án; không dùng lời giải chung lặp lại cho mọi lựa chọn.",
    "- Trả về đúng hai trường: id, optionExplanations. Không sửa hoặc trả về explanation tổng quát.",
    correction ? `\nSỬA KẾT QUẢ TRƯỚC: ${correction}.` : "",
    "",
    JSON.stringify(input),
  ].join("\n");
}

async function sendGeminiJson(apiKeys: string[], prompt: string): Promise<unknown> {
  let backoffMs = 15_000;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const waitMs = Math.max(0, lastGeminiRequestAt + DELAY_MS - Date.now());
    if (waitMs > 0) await sleep(waitMs);
    const apiKey = apiKeys[apiCallCount % apiKeys.length];
    apiCallCount++;
    lastGeminiRequestAt = Date.now();
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema, temperature: 0.15 },
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (response.ok) {
      const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Gemini returned no JSON text.");
      return JSON.parse(text) as unknown;
    }
    if ([401, 403, 404].includes(response.status)) continue;
    if (response.status === 429 || [500, 502, 503, 504].includes(response.status)) {
      const retryAfter = Number(response.headers.get("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : backoffMs;
      console.warn(`  Gemini rate/temporary limit; waiting ${Math.ceil(wait / 1000)}s (attempt ${attempt}/8).`);
      await sleep(wait);
      backoffMs = Math.min(60_000, backoffMs * 2);
      continue;
    }
    throw new Error(`Gemini request failed (HTTP ${response.status}); response body omitted.`);
  }
  throw new Error("Gemini request failed after 8 retries; cached results are preserved.");
}

function validateBatch(result: unknown, targets: Target[]): Enrichment[] {
  if (!Array.isArray(result) || result.length !== targets.length) {
    throw new Error(`Expected ${targets.length} explanations, got ${Array.isArray(result) ? result.length : "non-array"}`);
  }
  const seen = new Set<string>();
  return result.map((item, index) => {
    if (!item || typeof item !== "object") throw new Error(`Result ${index + 1} is not an object`);
    const candidate = item as Enrichment;
    const target = targets[index];
    if (candidate.id !== target.id || seen.has(candidate.id)) throw new Error(`Unexpected or duplicate id at result ${index + 1}`);
    seen.add(candidate.id);
    if (!Array.isArray(candidate.optionExplanations) || candidate.optionExplanations.length !== 4 ||
      candidate.optionExplanations.some((text) => typeof text !== "string" || !text.trim())) {
      throw new Error(`${candidate.id}: expected four non-empty option explanations`);
    }
    return candidate;
  });
}

async function generateBatch(apiKeys: string[], targets: Target[]): Promise<Enrichment[]> {
  let correction: string | undefined;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return validateBatch(await sendGeminiJson(apiKeys, makePrompt(targets, correction)), targets);
    } catch (error) {
      correction = error instanceof Error ? error.message : "invalid response";
      if (correction.includes("after 8 retries")) throw error;
      if (attempt === 3) {
        if (targets.length > 1) {
          const midpoint = Math.ceil(targets.length / 2);
          console.warn(`  batch remained invalid after ${attempt} attempts; splitting ${targets.length} items into ${midpoint}+${targets.length - midpoint}`);
          const left = await generateBatch(apiKeys, targets.slice(0, midpoint));
          const right = await generateBatch(apiKeys, targets.slice(midpoint));
          return [...left, ...right];
        }
        throw error;
      }
      console.warn(`  request/validation attempt ${attempt} failed; retrying batch`);
      await sleep(1000 * attempt);
    }
  }
  throw new Error("Unreachable batch retry state");
}

function cacheMatches(cache: Cache, target: Target): boolean {
  const entry = cache[target.id];
  if (entry?.version !== CACHE_VERSION || entry.sourceSignature !== target.sourceSignature) return false;
  try {
    validateBatch([entry.result], [target]);
    return true;
  } catch {
    return false;
  }
}

function readFiles(): SourceFile[] {
  const datasets = DATASET_PATHS.map((path) => ({
    path,
    dataset: JSON.parse(readFileSync(join(ROOT, path), "utf8")) as DeThiDataset,
  }));
  const predictionData = JSON.parse(readFileSync(join(ROOT, PREDICTION_PATH), "utf8")) as SourceFile["predictionData"];
  if (!predictionData) throw new Error(`${PREDICTION_PATH}: invalid prediction bank`);
  return [...datasets, { path: PREDICTION_PATH, predictionData }];
}

function printCounts(targets: Target[]): void {
  const banks: Bank[] = ["Goi", "Bunpo", "Reading"];
  const totals = new Map<Bank, number>(banks.map((bank) => [bank, 0]));
  for (const path of SOURCE_PATHS) {
    const inFile = targets.filter((target) => target.file === path);
    const breakdown = banks.map((bank) => {
      const count = inFile.filter((target) => target.bank === bank).length;
      totals.set(bank, (totals.get(bank) ?? 0) + count);
      return `${bank}=${count}`;
    });
    console.log(`${path}: ${inFile.length} (${breakdown.join(", ")})`);
  }
  console.log(`TOTAL: ${targets.length} (Goi=${totals.get("Goi")}, Bunpo=${totals.get("Bunpo")}, Reading=${totals.get("Reading")})`);
}

async function main(): Promise<void> {
  const { dryRun, preview, limit, bank } = parseArgs();
  const files = readFiles();
  const allTargets = collectTargets(files);
  const targets = bank ? allTargets.filter((target) => target.bank === bank) : allTargets;
  const cache = loadCache();
  const cachedCount = targets.filter((target) => cacheMatches(cache, target)).length;
  console.log(`Model: ${MODEL}`);
  console.log("Missing per-choice explanations by source file and bank:");
  printCounts(targets);
  console.log(`Resumable cache ready: ${cachedCount}/${targets.length}`);
  console.log("Eligibility excludes listening, image prompts/options, invalid answer indexes, ★ ordering items, and questions with all four explanations already present.");
  if (dryRun) return;

  const runTargets = limit ? targets.slice(0, limit) : targets;
  const pending = runTargets.filter((target) => !cacheMatches(cache, target));
  console.log(`To generate in this run: ${pending.length}${preview ? " (preview; source files will not be changed)" : ""}`);
  if (!pending.length && preview) {
    for (const target of runTargets) {
      const cached = cache[target.id];
      console.log(JSON.stringify({ id: target.id, question: target.question.question, correctIndex: target.question.correctIndex, options: target.question.options, optionExplanations: cached.result.optionExplanations }, null, 2));
    }
    return;
  }
  const apiKeys = readApiKeys();
  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE);
    const results = await generateBatch(apiKeys, batch);
    for (let index = 0; index < batch.length; index++) {
      cache[batch[index].id] = {
        version: CACHE_VERSION,
        sourceSignature: batch[index].sourceSignature,
        result: results[index],
      };
    }
    writeJsonAtomic(CACHE_PATH, cache);
    console.log(`Cached ${Math.min(start + batch.length, pending.length)}/${pending.length} new items (${apiCallCount} Gemini requests)`);
  }

  const results = new Map<string, Enrichment>();
  const resultsByQuestion = new Map<StudyQuestion, Enrichment>();
  for (const target of runTargets) {
    if (!cacheMatches(cache, target)) throw new Error(`${target.id}: no valid cached result`);
    results.set(target.id, cache[target.id].result);
    resultsByQuestion.set(target.question, cache[target.id].result);
  }
  if (preview) {
    for (const target of runTargets) {
      console.log(JSON.stringify({ id: target.id, question: target.question.question, correctIndex: target.question.correctIndex, options: target.question.options, ...results.get(target.id) }, null, 2));
    }
    return;
  }

  for (const file of files) {
    let updated = 0;
    if (file.predictionData) {
      for (const question of file.predictionData.questions) {
        const result = resultsByQuestion.get(question);
        if (!result) continue;
        const existing = question.optionExplanations ?? [];
        question.optionExplanations = result.optionExplanations.map((generated, index) => {
          const current = existing[index];
          return typeof current === "string" && current.trim() ? current : generated;
        });
        updated++;
      }
      if (updated) writeJsonAtomic(join(ROOT, file.path), file.predictionData);
      console.log(`${file.path}: updated ${updated} questions`);
      continue;
    }
    if (!file.dataset) continue;
    for (const exam of file.dataset.exams) {
      for (const paper of exam.papers) {
        for (const sourceQuestion of paper.questions) {
          const question = sourceQuestion as StudyQuestion;
          const result = resultsByQuestion.get(question);
          if (!result) continue;
          // Preserve already authored entries and only fill missing positions.
          const existing = question.optionExplanations ?? [];
          question.optionExplanations = result.optionExplanations.map((generated, index) => {
            const current = existing[index];
            return typeof current === "string" && current.trim() ? current : generated;
          });
          updated++;
        }
      }
    }
    if (updated) writeJsonAtomic(join(ROOT, file.path), file.dataset);
    console.log(`${file.path}: updated ${updated} questions`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Unknown enrichment error");
  process.exitCode = 1;
});
