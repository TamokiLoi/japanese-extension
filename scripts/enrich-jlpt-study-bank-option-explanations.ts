// Fill missing or generic Vietnamese meanings and explanations for text choices
// in the N3 JLPT study banks. Gemini keys and the resumable response cache stay
// under the ignored local _scratch directory.
//
// Usage:
//   node --experimental-strip-types scripts/enrich-jlpt-study-bank-option-explanations.ts --dry-run
//   node --experimental-strip-types scripts/enrich-jlpt-study-bank-option-explanations.ts --preview --bank Bunpo --limit 2
//   node --experimental-strip-types scripts/enrich-jlpt-study-bank-option-explanations.ts

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DeThiDataset, DeThiPaper, DeThiQuestion } from "../src/types/dethi.ts";

const ROOT = join(import.meta.dirname, "..");
const MODEL = "gemini-3.1-flash-lite";
const CACHE_VERSION = 9;
const DATASET_PATHS = [
  "src/data/dethi-n3-cac-nam.json",
  ...Array.from({ length: 10 }, (_, index) => `src/data/de-n3-set-${String(index + 1).padStart(2, "0")}.json`),
];
const PREDICTION_PATH = "src/data/jlpt-n3-prediction-2026-kanji.json";
const SOURCE_PATHS = [...DATASET_PATHS, PREDICTION_PATH];
const CACHE_PATH = join(ROOT, `_scratch/jlpt-study-bank-option-explanations-${MODEL}.json`);
const BATCH_SIZE = 24;
const DELAY_MS = 4_300;

type Bank = "Goi" | "Bunpo" | "Reading" | "Listening";

interface StudyQuestion extends DeThiQuestion {
  correctIndex: number;
  optionsVi?: string[];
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
  optionsVi: string[];
  optionExplanations: string[];
}

interface CachedEnrichment {
  version: number;
  sourceSignature: string;
  orderingAligned?: boolean;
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
        optionsVi: { type: "ARRAY", items: { type: "STRING" } },
      optionExplanations: { type: "ARRAY", items: { type: "STRING" } },
    },
      required: ["id", "optionsVi", "optionExplanations"],
  },
};

function parseArgs() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const preview = args.includes("--preview");
  const bankIndex = args.indexOf("--bank");
  const bank = bankIndex >= 0 ? args[bankIndex + 1] as Bank | undefined : undefined;
  const idsIndex = args.indexOf("--ids");
  const listTargets = args.includes("--list-targets");
  const ids = idsIndex >= 0 ? args[idsIndex + 1]?.split(",").filter(Boolean) : undefined;
  if (bankIndex >= 0 && !["Goi", "Bunpo", "Reading", "Listening"].includes(bank ?? "")) throw new Error("--bank must be Goi, Bunpo, Reading, or Listening");
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex >= 0 ? Number(args[limitIndex + 1]) : undefined;
  if (limitIndex >= 0 && (!Number.isInteger(limit) || (limit ?? 0) < 1)) {
    throw new Error("--limit must be a positive integer");
  }
  if (dryRun && preview) throw new Error("Use either --dry-run or --preview, not both");
  if (preview && !limit) throw new Error("--preview requires --limit N so it only generates a small sample");
  return { dryRun, preview, limit, bank, ids, listTargets };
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
  if (["choukai", "listening", "listening-jlpt"].includes(paper.id)) return "Listening";
  if (paper.id !== "bunpou-dokkai") return undefined;
  if (/^問題[1-3]$/u.test(question.problemGroup)) return "Bunpo";
  if (/^問題[4-7]$/u.test(question.problemGroup)) return "Reading";
  return undefined;
}

function isGenericReadingNote(text: string | undefined): boolean {
  return !!text && /^Cách đọc (này không khớp|đúng của từ)/iu.test(text.trim());
}

function isKanaOnly(text: string | undefined): boolean {
  return !!text && /^[\u3041-\u3096\u30a1-\u30faー・\s]+$/u.test(text.trim());
}

function normalizeFuriganaSeparators(text: string): string {
  return text
    .replace(/([\u3400-\u9fff々〆ヶ][\u3400-\u9fff々〆ヶ\u3041-\u3096\u30a1-\u30faー]*)・([\u3041-\u3096ー]+)/gu, "$1（$2）")
    .replace(/([\u3400-\u9fff々〆ヶ][\u3400-\u9fff々〆ヶ\u3041-\u3096\u30a1-\u30faー]*)\(([\u3041-\u3096\u30a1-\u30faー]+)\)/gu, "$1（$2）");
}

function hasUnannotatedKanji(text: string | undefined): boolean {
  if (!text) return false;
  text = normalizeFuriganaSeparators(text);
  const terms = /[\u3400-\u9fff々〆ヶ][\u3400-\u9fff々〆ヶ\u3041-\u3096\u30a1-\u30faー]*/gu;
  const ruby = /^（[\u3041-\u3096\u30a1-\u30faー・、]+）/u;
  for (const match of text.matchAll(terms)) {
    const next = text.slice(match.index! + match[0].length);
    if (!ruby.test(next)) return true;
  }
  return false;
}

function isBunpoOrderingTarget(target: Target): boolean {
  const order = target.question.orderingOrder;
  return target.bank === "Bunpo" && Array.isArray(order) && order.length === target.question.options.length;
}

function normalizeOptionForMatching(text: string): string {
  return text.replace(/（[\u3041-\u3096\u30a1-\u30faー・、]+）/gu, "")
    .replace(/[★\s、。！？!?「」『』]/gu, "");
}

function explanationMatchesOption(explanation: string, option: string): boolean {
  const normalizedOption = normalizeOptionForMatching(option);
  return !!normalizedOption && normalizeOptionForMatching(explanation).includes(normalizedOption);
}

function shouldReplaceOptionMeaning(question: StudyQuestion, bank: Bank, text: string | undefined): boolean {
  return !text?.trim() || isGenericReadingNote(text) || hasUnannotatedKanji(text) ||
    (bank === "Goi" && question.problemGroup === "問題1" && (isKanaOnly(text) || /^Cách đọc/iu.test(text.trim())));
}

function needsOptionMeanings(question: StudyQuestion, bank: Bank): boolean {
  return question.optionsVi?.length !== question.options.length ||
    question.optionsVi.some((text) => shouldReplaceOptionMeaning(question, bank, text));
}

function genericOptionExplanationIndexes(question: StudyQuestion, bank: Bank): boolean[] {
  const explanations = question.optionExplanations ?? [];
  const counts = new Map<string, number>();
  for (const text of explanations) counts.set(text.trim(), (counts.get(text.trim()) ?? 0) + 1);
  return question.options.map((_, index) => {
    const text = explanations[index]?.trim() ?? "";
    const orderingMisaligned = bank === "Bunpo" && Array.isArray(question.orderingOrder) &&
      question.orderingOrder.length === question.options.length && !explanationMatchesOption(text, question.options[index]);
    return isGenericReadingNote(text) || hasUnannotatedKanji(text) ||
      orderingMisaligned ||
      (bank === "Goi" && question.problemGroup === "問題2" &&
      (counts.get(text) ?? 0) > 1 && /(?:chữ Hán|kanji|cách viết|không phải từ)/iu.test(text));
  });
}

function needsOptionExplanations(question: StudyQuestion, bank: Bank): boolean {
  const explanations = question.optionExplanations ?? [];
  return explanations.length !== question.options.length ||
    explanations.some((text) => !text?.trim()) ||
    genericOptionExplanationIndexes(question, bank).some(Boolean);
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
    optionExplanations: question.optionExplanations ?? [],
    questionFurigana: question.questionFurigana ?? [],
    optionsFurigana: question.optionsFurigana ?? [],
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
          if (!bank) continue;
          const question = sourceQuestion as StudyQuestion;
          if (question.options?.length !== 4 || question.options.some((option) => typeof option !== "string" || !option.trim())) continue;
          if (question.optionsImage || question.questionImage) continue;
          if (!Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= question.options.length) continue;
          if (!needsOptionMeanings(question, bank) && !needsOptionExplanations(question, bank)) continue;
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
    if (!needsOptionMeanings(question, "Goi") && !needsOptionExplanations(question, "Goi")) continue;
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
    transcript: question.transcript ?? "",
    transcriptTurns: question.transcriptTurns ?? [],
    underline: question.underline ?? "",
    options: question.options,
    optionsVi: question.optionsVi ?? [],
    correctIndex: question.correctIndex,
    orderingOrder: question.orderingOrder ?? [],
    sourceExplanation: question.explanation ?? "",
    existingOptionExplanations: question.optionExplanations ?? [],
  }));
  return [
    "Bạn là giáo viên tiếng Nhật JLPT, viết lời giải cho người học bằng tiếng Việt tự nhiên.",
    "Xử lý độc lập từng câu theo id. Trả về DUY NHẤT một JSON array, đúng thứ tự và đủ số lượng, không thêm markdown.",
    "",
    "YÊU CẦU:",
    "- Mỗi câu phải có đúng 4 optionsVi và 4 optionExplanations theo đúng thứ tự options. optionsVi là nghĩa/bản dịch tiếng Việt ngắn gọn của chính lựa chọn, không chép lại nguyên văn tiếng Nhật khi lựa chọn đã hiển thị bằng Kanji/kana; không điền lời giải kiểu 'đúng/sai' vào trường nghĩa.",
    "- Với đáp án chỉ ghi kana trong dạng đọc Kanji, tìm từ Kanji thông dụng tương ứng và ghi '漢字（かな）: nghĩa tiếng Việt' nếu xác định được; nếu không có một từ độc lập nào tương ứng, nói rõ đây là cách đọc không khớp với từ mục tiêu, không bịa từ.",
    "- Riêng câu Goi 問題1: các lựa chọn là cách đọc kana của từ gạch chân. optionsVi tuyệt đối không được chỉ lặp lại kana. Ở cả bốn lựa chọn, ghi nghĩa của từ mục tiêu bằng dạng '調査（ちょうさ）: điều tra; cách đọc chọn là ちょうさ' hoặc '調査（ちょうさ）: điều tra; ちょうさつ không phải cách đọc của từ này'. Lấy từ mục tiêu từ underline và nghĩa từ ngữ cảnh/explanation; không bịa một từ khác ứng với kana sai.",
    "- correctIndex là chỉ số 0-based đã được xác định từ đề; tuyệt đối không thay đổi đáp án, options hay bất kỳ nội dung tiếng Nhật nào.",
    "- Với câu nghe, dựa trên transcript/transcriptTurns và không đoán nội dung audio ngoài transcript. Với câu đọc, dựa trên passage. Với câu Bunpo có ★, giải nghĩa từng mảnh và giải thích vị trí/quan hệ trong câu theo orderingOrder; không coi cả câu là câu trắc nghiệm một đáp án đơn lẻ. Với mọi câu Bunpo ★, optionExplanations[i] bắt buộc giải thích options[i] theo đúng thứ tự gốc; KHÔNG sắp xếp mảng theo câu đã ghép. Bắt đầu mỗi giải thích bằng đúng mảnh lựa chọn đó, thêm furigana nếu có Kanji, ví dụ '料理（りょうり）も: ...'. Dùng orderingOrder chỉ để nêu vị trí trong câu hoàn chỉnh.",
    "- Mỗi optionExplanation nêu dấu hiệu cụ thể như cách đọc, kết hợp từ, trợ từ, chia động từ/tính từ, quan hệ giữa các vế, nghĩa hoặc sắc thái. Không bịa ngữ cảnh/quy tắc; nếu dữ liệu không đủ, nói rõ giới hạn.",
    "- Không dùng lời giải chung như 'Cách đọc này không khớp'. Với mỗi lựa chọn sai, phải nêu điểm khác cụ thể so với từ hoặc câu mục tiêu. Với cách đọc kana, nêu cách đọc đúng và nghĩa từ mục tiêu, tránh bịa phân tích âm vị.",
    "- Khi nhắc đến từ/cụm từ tiếng Nhật có Kanji trong optionsVi hoặc optionExplanation, luôn kèm cách đọc hiragana ngay sau đó trong ngoặc toàn chiều rộng: 感想（かんそう）, 段ボール箱（だんぼーるばこ）. Mọi câu tiếng Nhật được trích lại phải có furigana cho các Kanji; hợp lệ: 段ボール箱（だんぼーるばこ）に詰めて（つめて）; không hợp lệ: 段ボール箱に詰めて. Không dùng romaji thay cho hiragana.",
    "- Nếu không chắc cách đọc một từ Kanji, diễn đạt bằng tiếng Việt hoặc viết từ đó bằng hiragana. Tuyệt đối không để sót Kanji trần trong hai trường trả lời.",
    "- Viết câu trả lời bằng tiếng Việt và tránh chép nguyên câu/đoạn tiếng Nhật. Chỉ giữ từ tiếng Nhật thật sự cần thiết để giải thích; mọi từ có Kanji phải ghi ngay cách đọc bằng ngoặc toàn chiều rộng, ví dụ 感想（かんそう）, 預けて（あずけて）. Không để Kanji trần, không dồn cách đọc ở cuối câu, không dùng romaji, và tuyệt đối không gắn cách đọc tiếng Nhật sau một từ tiếng Việt.",
    "- Với lựa chọn sai, nói ngắn gọn nghĩa/cách dùng của nó khi xác định được và vì sao không khớp ở đây; không khẳng định lựa chọn đó sai trong mọi ngữ cảnh. Với đáp án đúng, chỉ ra dấu hiệu trong nguồn hỗ trợ lựa chọn đó.",
    "- Mỗi trường mỗi lựa chọn tối đa 2 câu, tự nhiên, ngắn gọn; không dùng lời giải chung lặp lại cho mọi lựa chọn.",
    "- Trả về đúng ba trường: id, optionsVi, optionExplanations. Không sửa hoặc trả về explanation tổng quát.",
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
      const errorText = await response.text();
      let errorDetail = errorText.slice(0, 400);
      try {
        const errorJson = JSON.parse(errorText) as { error?: { message?: string; status?: string } };
        errorDetail = [errorJson.error?.status, errorJson.error?.message].filter(Boolean).join(": ").slice(0, 400);
      } catch { /* retain the short raw response for unexpected error formats */ }
      const retryAfter = Number(response.headers.get("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : backoffMs;
      console.warn(`  Gemini HTTP ${response.status}${errorDetail ? ` (${errorDetail})` : ""}; waiting ${Math.ceil(wait / 1000)}s (attempt ${attempt}/8).`);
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
    if (!Array.isArray(candidate.optionsVi) || candidate.optionsVi.length !== target.question.options.length ||
      candidate.optionsVi.some((text) => typeof text !== "string" || !text.trim())) {
      throw new Error(`${candidate.id}: expected one non-empty Vietnamese meaning per option`);
    }
    if (!Array.isArray(candidate.optionExplanations) || candidate.optionExplanations.length !== target.question.options.length ||
      candidate.optionExplanations.some((text) => typeof text !== "string" || !text.trim())) {
      throw new Error(`${candidate.id}: expected one non-empty explanation per option`);
    }
    if (candidate.optionExplanations.some(isGenericReadingNote)) {
      throw new Error(`${candidate.id}: replace generic reading notes with an explanation specific to this option`);
    }
    candidate.optionsVi = candidate.optionsVi.map(normalizeFuriganaSeparators);
    candidate.optionExplanations = candidate.optionExplanations.map(normalizeFuriganaSeparators);
    const replacementMeanings = candidate.optionsVi.filter((_, optionIndex) =>
      shouldReplaceOptionMeaning(target.question, target.bank, target.question.optionsVi?.[optionIndex]));
    const genericExplanations = genericOptionExplanationIndexes(target.question, target.bank);
    const replacementExplanations = candidate.optionExplanations.filter((_, optionIndex) =>
      !target.question.optionExplanations?.[optionIndex]?.trim() || genericExplanations[optionIndex]);
    if ([...replacementMeanings, ...replacementExplanations].some(hasUnannotatedKanji)) {
      throw new Error(`${candidate.id}: add furigana after every Japanese Kanji term in the fields being replaced`);
    }
    if (isBunpoOrderingTarget(target)) {
      const order = target.question.orderingOrder!;
      const isPermutation = new Set(order).size === order.length && order.every((optionIndex) => optionIndex >= 0 && optionIndex < target.question.options.length);
      if (!isPermutation) throw new Error(`${candidate.id}: orderingOrder is not a valid option-index permutation`);
      const aligned = candidate.optionExplanations.every((explanation, optionIndex) => explanationMatchesOption(explanation, target.question.options[optionIndex]));
      if (!aligned) {
        const sentenceOrder = Array(target.question.options.length) as string[];
        order.forEach((optionIndex, sequenceIndex) => { sentenceOrder[optionIndex] = candidate.optionExplanations[sequenceIndex]; });
        if (sentenceOrder.every((explanation, optionIndex) => explanationMatchesOption(explanation, target.question.options[optionIndex]))) {
          candidate.optionExplanations = sentenceOrder;
        } else {
          throw new Error(`${candidate.id}: explanation text does not identify its original Bunpo ★ option`);
        }
      }
    }
    return candidate;
  });
}

async function generateBatch(apiKeys: string[], targets: Target[]): Promise<Enrichment[]> {
  const accepted = new Map<string, Enrichment>();
  let remaining = targets;
  let correction = "";
  for (let attempt = 1; attempt <= 2 && remaining.length; attempt++) {
    let response: unknown;
    try {
      response = await sendGeminiJson(apiKeys, makePrompt(remaining, correction));
    } catch (error) {
      correction = error instanceof Error ? error.message : "invalid response";
      if (correction.includes("after 8 retries")) throw error;
      continue;
    }
    const errors: string[] = [];
    for (const target of remaining) {
      try {
        const matches = Array.isArray(response) ? response.filter((item) => item?.id === target.id) : [];
        const [result] = validateBatch(matches, [target]);
        accepted.set(target.id, result);
      } catch (error) {
        errors.push(`${target.id}: ${error instanceof Error ? error.message : "invalid response"}`);
      }
    }
    remaining = remaining.filter(({ id }) => !accepted.has(id));
    correction = errors.join("\n");
  }
  if (remaining.length && targets.length > 1) {
    console.warn(`  retrying ${remaining.length} unresolved questions individually`);
    for (const target of remaining) {
      for (const result of await generateBatch(apiKeys, [target])) accepted.set(result.id, result);
    }
  }
  if (remaining.length) console.warn(`  Deferred ${remaining.length} questions. ${correction}`);
  return [...accepted.values()];
}

function cacheMatches(cache: Cache, target: Target): boolean {
  const entry = cache[target.id];
  if (entry?.version !== CACHE_VERSION || entry.sourceSignature !== target.sourceSignature) return false;
  if (isBunpoOrderingTarget(target) && entry.orderingAligned !== true) return false;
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

function normalizeAllOptionRuby(file: SourceFile): number {
  const questions = file.predictionData?.questions ?? file.dataset?.exams.flatMap((exam) => exam.papers.flatMap((paper) => paper.questions)) ?? [];
  let normalizedCount = 0;
  for (const question of questions) {
    for (const field of ["optionsVi", "optionExplanations"] as const) {
      const values = question[field];
      if (!Array.isArray(values)) continue;
      question[field] = values.map((value) => {
        const normalized = normalizeFuriganaSeparators(value);
        if (normalized !== value) normalizedCount++;
        return normalized;
      });
    }
  }
  return normalizedCount;
}

function printCounts(targets: Target[]): void {
  const banks: Bank[] = ["Goi", "Bunpo", "Reading", "Listening"];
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
  console.log(`TOTAL: ${targets.length} (${banks.map((bank) => `${bank}=${totals.get(bank)}`).join(", ")})`);
}

async function main(): Promise<void> {
  const { dryRun, preview, limit, bank, ids, listTargets } = parseArgs();
  const files = readFiles();
  const allTargets = collectTargets(files);
  const targets = allTargets.filter((target) => (!bank || target.bank === bank) && (!ids || ids.includes(target.id)));
  if (listTargets) {
    console.log(JSON.stringify(targets.map((target) => ({
      id: target.id,
      bank: target.bank,
      group: target.question.problemGroup,
      question: target.question.question,
      options: target.question.options,
      optionsVi: target.question.optionsVi,
      optionExplanations: target.question.optionExplanations,
    })), null, 2));
    return;
  }
  const missingIds = ids?.filter((id) => !targets.some((target) => target.id === id));
  if (missingIds?.length) throw new Error(`No enrichment target found for ID(s): ${missingIds.join(", ")}`);
  const cache = loadCache();
  const cachedCount = targets.filter((target) => cacheMatches(cache, target)).length;
  console.log(`Model: ${MODEL}`);
  console.log("Missing or generic meanings/explanations by source file and bank:");
  printCounts(targets);
  console.log(`Resumable cache ready: ${cachedCount}/${targets.length}`);
  console.log("Eligibility excludes image prompts/options, invalid answer indexes, and non-text choices; valid ★ ordering items and Listening questions are included.");
  if (dryRun) return;

  const availableTargets = process.argv.includes("--cached-only") ? targets.filter((target) => cacheMatches(cache, target)) : targets;
  const runTargets = limit ? availableTargets.slice(0, limit) : availableTargets;
  const pending = runTargets.filter((target) => !cacheMatches(cache, target));
  console.log(`To generate in this run: ${pending.length}${preview ? " (preview; source files will not be changed)" : ""}`);
  if (!pending.length && preview) {
    for (const target of runTargets) {
      const cached = cache[target.id];
      console.log(JSON.stringify({ id: target.id, question: target.question.question, correctIndex: target.question.correctIndex, options: target.question.options, optionExplanations: cached.result.optionExplanations }, null, 2));
    }
    return;
  }
  const apiKeys = pending.length ? readApiKeys() : [];
  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE);
    let results: Enrichment[];
    try {
      results = await generateBatch(apiKeys, batch);
    } catch (error) {
      console.warn(error instanceof Error ? error.message : "Gemini request failed");
      break;
    }
    for (const result of results) {
      const target = batch.find(({ id }) => id === result.id)!;
      cache[result.id] = {
        version: CACHE_VERSION,
        sourceSignature: target.sourceSignature,
        orderingAligned: isBunpoOrderingTarget(target),
        result,
      };
    }
    writeJsonAtomic(CACHE_PATH, cache);
    console.log(`Accepted ${results.length}/${batch.length} in batch ending at ${start + batch.length}/${pending.length}`);
  }

  const results = new Map<string, Enrichment>();
  const resultsByQuestion = new Map<StudyQuestion, { result: Enrichment; bank: Bank }>();
  for (const target of runTargets) {
    if (!cacheMatches(cache, target)) continue;
    results.set(target.id, cache[target.id].result);
    resultsByQuestion.set(target.question, { result: cache[target.id].result, bank: target.bank });
  }
  if (preview) {
    for (const target of runTargets) {
      if (!results.has(target.id)) continue;
      console.log(JSON.stringify({ id: target.id, question: target.question.question, correctIndex: target.question.correctIndex, options: target.question.options, ...results.get(target.id) }, null, 2));
    }
    return;
  }

  for (const file of files) {
    let updated = 0;
    if (file.predictionData) {
      for (const question of file.predictionData.questions) {
        const enrichment = resultsByQuestion.get(question);
        if (!enrichment) continue;
        const { result, bank: targetBank } = enrichment;
        const existingMeanings = question.optionsVi ?? [];
        const genericExplanations = genericOptionExplanationIndexes(question, targetBank);
        const existingExplanations = question.optionExplanations ?? [];
        question.optionsVi = result.optionsVi.map((generated, index) => {
          const current = existingMeanings[index];
          return shouldReplaceOptionMeaning(question, targetBank, current) ? generated : current;
        });
        question.optionExplanations = result.optionExplanations.map((generated, index) => {
          const current = existingExplanations[index];
          return typeof current === "string" && current.trim() && !genericExplanations[index] ? current : generated;
        });
        updated++;
      }
      const normalized = normalizeAllOptionRuby(file);
      if (updated || normalized) writeJsonAtomic(join(ROOT, file.path), file.predictionData);
      console.log(`${file.path}: updated ${updated} questions; normalized ${normalized} furigana separators`);
      continue;
    }
    if (!file.dataset) continue;
    for (const exam of file.dataset.exams) {
      for (const paper of exam.papers) {
        for (const sourceQuestion of paper.questions) {
          const question = sourceQuestion as StudyQuestion;
          const enrichment = resultsByQuestion.get(question);
          if (!enrichment) continue;
          const { result, bank: targetBank } = enrichment;
          const existingMeanings = question.optionsVi ?? [];
          const genericExplanations = genericOptionExplanationIndexes(question, targetBank);
          const existingExplanations = question.optionExplanations ?? [];
          question.optionsVi = result.optionsVi.map((generated, index) => {
            const current = existingMeanings[index];
            return shouldReplaceOptionMeaning(question, targetBank, current) ? generated : current;
          });
          question.optionExplanations = result.optionExplanations.map((generated, index) => {
            const current = existingExplanations[index];
            return typeof current === "string" && current.trim() && !genericExplanations[index] ? current : generated;
          });
          updated++;
        }
      }
    }
    const normalized = normalizeAllOptionRuby(file);
    if (updated || normalized) writeJsonAtomic(join(ROOT, file.path), file.dataset);
    console.log(`${file.path}: updated ${updated} questions; normalized ${normalized} furigana separators`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Unknown enrichment error");
  process.exitCode = 1;
});
