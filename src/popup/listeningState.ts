// listening-soumatome-n3.json: real questions from Nihongo Sou Matome N3
// Choukai's answer+script booklet -- real printed answers (not AI-inferred)
// and real audio (ripped from the book's own CDs, hosted as GitHub Release
// assets referenced by audioUrl -- not bundled into the repo/extension, see
// scripts/extract-soumatome-listening.ts for how this was built).
//
// listening-poc.json (Gemini-scripted + Gemini TTS demo item) is kept on
// disk as a sanity-check fixture for the audio-generation mechanism, but
// deliberately left out of ALL_LISTENING now that real book content exists
// -- mixing a synthetic voice in with real CD audio would be confusing.
import listeningSoumatomeRaw from "../data/listening-soumatome-n3.json";
import listeningSpeedmasterRaw from "../data/listening-speedmaster-n3.json";
import listeningShinkanzenRaw from "../data/listening-shinkanzen-n3.json";
// listening-dethi-2025-12.json: đủ 28 câu nghe N3 T12/2025. Mondai 1/2 có
// lựa chọn in trên đề giấy; Mondai 3/4/5 có transcript/đáp án do Gemini nghe
// audio suy luận và đã được kiểm tra thủ công (xem field `notes` từng câu).
import listeningDethi202512Raw from "../data/listening-dethi-2025-12.json";
import listeningDethiN3July2024Raw from "../data/listening-dethi-n3-2024-07.json";
import listeningDethiN3Dec2024Raw from "../data/listening-dethi-n3-2024-12.json";
import listeningDethiN3July2023Raw from "../data/listening-dethi-n3-2023-07.json";
import listeningDethiN3Dec2023Raw from "../data/listening-dethi-n3-2023-12.json";
import listeningDethiN3July2021Raw from "../data/listening-dethi-n3-2021-07.json";
import listeningDethiN3Dec2022Raw from "../data/listening-dethi-n3-2022-12.json";
import listeningDethiN3July2022Raw from "../data/listening-dethi-n3-2022-07.json";
import listeningDethiN3Dec2021Raw from "../data/listening-dethi-n3-2021-12.json";
import listeningDethiN3Dec2020Raw from "../data/listening-dethi-n3-2020-12.json";
import listeningDethiN3Dec2019Raw from "../data/listening-dethi-n3-2019-12.json";
import listeningDethiN3July2019Raw from "../data/listening-dethi-n3-2019-07.json";
// N3 T7/2025 practice questions use the source's separate script booklet;
// spoken choices stay audio-only for 問題3/4/5. Q20/Q21 follow the printed
// source answer keys; Q18 uses the audio-verified answer after a key typo.
import listeningDethiN3July2025Raw from "../data/listening-dethi-n3-2025-07.json";
import listeningDethiN1July2026Raw from "../data/listening-dethi-n1-2026-07.json";
import listeningDethiN1July2023Raw from "../data/listening-dethi-n1-2023-07.json";
import listeningDethiN1Dec2023Raw from "../data/listening-dethi-n1-2023-12.json";
import listeningDethiN1July2024Raw from "../data/listening-dethi-n1-2024-07.json";
import listeningDethiN1Dec2024Raw from "../data/listening-dethi-n1-2024-12.json";
import listeningDethiN1July2025Raw from "../data/listening-dethi-n1-2025-07.json";
import listeningDethiN3July2026Raw from "../data/listening-dethi-n3-2026-07.json";
import listeningDethiN2MogiJuly2026Raw from "../data/listening-dethi-n2-mogi-2026-07.json";
// listening-cacnam-2020-12.json: Mondai 1 (6 cau) cua phan 聴解 de thi that
// N3 T12/2020, tu assets/data/de-thi-cac-nam/ -- KHAC listening-dethi-2025-12
// o cho nguon nay CO dap an in san that cho ca phan nghe (khong phai AI suy
// luan), va de PDF co in day du lua chon cho ca cau tranh (3ban/6ban dung
// optionsImage). Pilot 6/28 cau cua rieng de T12/2020; 11 ky con lai + Mondai
// 2/3/4/5 cua chinh de nay chua convert.
import listeningCacNam202012Raw from "../data/listening-cacnam-2020-12.json";
// listening-kaiwa-100cau.json: 100 câu hội thoại thường ngày ngắn (KHÔNG
// phải nội dung 聴解 JLPT thật -- nguồn là 1 infographic tổng hợp câu giao
// tiếp, TTS bằng Gemini) -- thêm chủ yếu để làm giàu "Nghe chép chính tả"
// hơn là 1 câu hỏi nghe hiểu thật. taskType cố tình để "gaiyou" như một
// bucket nghe tổng quát, nhưng UI và referenceTextFor() phải loại riêng book
// này khỏi quy tắc audio-only của 問題3/4/5: các lựa chọn nghĩa tiếng Việt là
// dữ liệu quiz tự sinh, không hề được đọc trong audio.
import listeningKaiwa100cauRaw from "../data/listening-kaiwa-100cau.json";
import { ALL_EXAMS, N2_BOOK_DRILLS } from "./dethiCatalog.ts";
import type { ListeningDataset, ListeningQuestion, ListeningTaskType } from "../types/listening.ts";
import { storageGet, storageSet } from "../platform/storage";

const soumatomeDataset = listeningSoumatomeRaw as unknown as ListeningDataset;
const speedmasterDataset = listeningSpeedmasterRaw as unknown as ListeningDataset;
const shinkanzenDataset = listeningShinkanzenRaw as unknown as ListeningDataset;
const dethi202512Dataset = listeningDethi202512Raw as unknown as ListeningDataset;
const dethiN3July2024Dataset = listeningDethiN3July2024Raw as unknown as ListeningDataset;
const dethiN3Dec2024Dataset = listeningDethiN3Dec2024Raw as unknown as ListeningDataset;
const dethiN3July2023Dataset = listeningDethiN3July2023Raw as unknown as ListeningDataset;
const dethiN3Dec2023Dataset = listeningDethiN3Dec2023Raw as unknown as ListeningDataset;
const dethiN3July2021Dataset = listeningDethiN3July2021Raw as unknown as ListeningDataset;
const dethiN3July2025Dataset = listeningDethiN3July2025Raw as unknown as ListeningDataset;
const dethiN1July2026Dataset = listeningDethiN1July2026Raw as unknown as ListeningDataset;
const dethiN1July2023Dataset = listeningDethiN1July2023Raw as unknown as ListeningDataset;
const dethiN1Dec2023Dataset = listeningDethiN1Dec2023Raw as unknown as ListeningDataset;
const dethiN1July2024Dataset = listeningDethiN1July2024Raw as unknown as ListeningDataset;
const dethiN1Dec2024Dataset = listeningDethiN1Dec2024Raw as unknown as ListeningDataset;
const dethiN1July2025Dataset = listeningDethiN1July2025Raw as unknown as ListeningDataset;
const dethiN3July2026Dataset = listeningDethiN3July2026Raw as unknown as ListeningDataset;
const dethiN2MogiJuly2026Dataset = listeningDethiN2MogiJuly2026Raw as unknown as ListeningDataset;
const cacNam202012Dataset = listeningCacNam202012Raw as unknown as ListeningDataset;
const kaiwa100cauDataset = listeningKaiwa100cauRaw as unknown as ListeningDataset;

const DE_N3_GROUP_TASK_TYPES: Record<string, ListeningTaskType> = {
  "問題1": "kadai",
  "問題2": "point",
  "問題3": "gaiyou",
  "問題4": "hatsugen",
  "問題5": "sokuji",
};

function toListeningFurigana(segments: { text: string; furigana: string | null }[] | undefined) {
  return segments?.filter((segment) => segment.furigana).map((segment) => ({ word: segment.text, reading: segment.furigana! }));
}

// One turn per transcript line so each Japanese line gets its Vietnamese line
// directly underneath. Numbered answer choices are sometimes glued onto the
// previous choice in the source ("...芳送4. 大会..."), so split before "N. " too.
// If the translation line count doesn't match, fall back to a single
// unannotated turn rather than pairing lines incorrectly.
function splitTranscriptLines(text: string) {
  return text
    .split("\n")
    .flatMap((line) => line.trim().split(/(?<=\S)(?=[1-4]\.\s)/u))
    .map((line) => line.trim())
    .filter(Boolean);
}

function buildTranscriptTurns(transcript: string | undefined, transcriptVi: string | undefined) {
  if (!transcript) return [];
  const jaLines = splitTranscriptLines(transcript);
  const viLines = splitTranscriptLines(transcriptVi ?? "");
  if (viLines.length !== jaLines.length) {
    // Keep the complete translation available without guessing which lines
    // correspond. The transcript card renders this as one full-script block.
    return [{ speaker: "", text: transcript, ...(transcriptVi ? { textVi: transcriptVi } : {}) }];
  }
  return jaLines.map((text, index) => ({ speaker: "", text, textVi: viLines[index] }));
}

const deN3ExamListeningQuestions: ListeningQuestion[] = ALL_EXAMS
  .filter((exam) => exam.source === "de-n3")
  .sort((left, right) => left.id.localeCompare(right.id))
  .flatMap((exam) => {
    const paper = exam.papers.find((candidate) => candidate.id === "choukai");
    const questions = paper?.questions;
    const audioUrl = paper?.audioUrl;
    if (!questions || !audioUrl) throw new Error(`${exam.examLabel} is missing its continuous listening audio.`);
    return questions.map((question) => {
      if (question.correctIndex === null) throw new Error(`${exam.examLabel} question ${question.number} has no verified answer key.`);
      const taskType = DE_N3_GROUP_TASK_TYPES[question.problemGroup];
      if (!taskType) throw new Error(`Unknown listening group ${question.problemGroup} in ${exam.examLabel}.`);
      const transcript = question.transcript?.trim();
      return {
        id: question.listeningQuestionId ?? `${exam.id}-q${String(question.number).padStart(2, "0")}`,
        level: exam.level,
        book: exam.listeningBook ?? exam.id,
        taskType,
        audioUrl,
        audioStartSec: question.audioStartSec,
        audioEndSec: question.audioEndSec,
        scenario: "",
        scenarioVi: "",
        turns: question.transcriptTurns?.length
          ? question.transcriptTurns
          : buildTranscriptTurns(transcript, question.transcriptVi),
        question: question.question,
        questionFurigana: toListeningFurigana(question.questionFurigana),
        questionVi: question.questionVi?.startsWith("Chưa có MP3") ? "" : question.questionVi ?? "",
        options: question.options,
        optionFurigana: question.optionsFurigana?.map((segments) => toListeningFurigana(segments ?? []) ?? []),
        optionsVi: question.optionsVi ?? question.options.map(() => ""),
        optionsImage: question.optionsImage,
        questionImage: question.questionImage,
        optionCount: question.optionCount,
        optionsInAudio: ["gaiyou", "hatsugen", "sokuji"].includes(taskType),
        correctIndex: question.correctIndex,
        explanation: question.explanation ?? "",
        optionExplanations: question.optionExplanations,
        notes: question.answerSourceNote,
        dictationDisabled: true,
      } satisfies ListeningQuestion;
    });
  });

// Shinkanzen 039-053 are unfinished source-book placeholders: they have no
// real choices/audio-derived answers yet (only numbered labels/instructions),
// so keep them in the source JSON but out of practice and dictation pools.
const incompleteShinkanzenQuestionIds = new Set(
  Array.from({ length: 15 }, (_, index) => `listening-shinkanzen-n3-${String(index + 39).padStart(3, "0")}`),
);
const completeShinkanzenQuestions = shinkanzenDataset.questions.filter(
  (question) => !incompleteShinkanzenQuestionIds.has(question.id),
);

const completeDethi202512Questions = dethi202512Dataset.questions;

const n2BookListeningSources = [
  ...ALL_EXAMS.filter((exam) => exam.source === "n2-hankeut"),
  ...N2_BOOK_DRILLS.flatMap((dataset) => dataset.exams),
];
const n2BookTaskTypes = ["kadai", "point", "gaiyou", "sokuji", "sougou"] as const;
const n2BookListeningQuestions: ListeningQuestion[] = n2BookListeningSources.flatMap((exam) =>
  (exam.papers.find((paper) => paper.id === "choukai")?.questions ?? []).flatMap((question) => {
    const taskType = n2BookTaskTypes[Number(question.problemGroup.match(/\d+/u)?.[0]) - 1];
    if (question.correctIndex === null || !question.listeningAudioUrl || !taskType) return [];
    return [{
      id: `${exam.id}-q${String(question.number).padStart(2, "0")}`,
      level: "N2",
      book: exam.id,
      taskType,
      audioUrl: question.listeningAudioUrl,
      scenario: "",
      scenarioVi: "",
      turns: buildTranscriptTurns(question.transcript, question.transcriptVi),
      question: question.question,
      questionVi: question.questionVi ?? "",
      options: question.options,
      optionsVi: question.optionsVi ?? [],
      optionsInAudio: question.listeningDelivery === "prompt-and-options-spoken",
      correctIndex: question.correctIndex,
      explanation: question.explanation ?? "",
      dictationDisabled: true,
    }];
  }),
);

export const ALL_LISTENING: ListeningQuestion[] = [
  ...soumatomeDataset.questions,
  ...speedmasterDataset.questions,
  ...completeShinkanzenQuestions,
  ...dethiN3July2024Dataset.questions,
  ...dethiN3Dec2024Dataset.questions,
  ...dethiN3July2023Dataset.questions,
  ...dethiN3Dec2023Dataset.questions,
  ...(listeningDethiN3Dec2022Raw as unknown as ListeningDataset).questions,
  ...(listeningDethiN3July2022Raw as unknown as ListeningDataset).questions,
  ...(listeningDethiN3Dec2021Raw as unknown as ListeningDataset).questions,
  ...(listeningDethiN3Dec2020Raw as unknown as ListeningDataset).questions,
  ...(listeningDethiN3Dec2019Raw as unknown as ListeningDataset).questions,
  ...(listeningDethiN3July2019Raw as unknown as ListeningDataset).questions,
  ...dethiN3July2021Dataset.questions,
  ...completeDethi202512Questions,
  ...dethiN3July2025Dataset.questions,
  ...dethiN1July2025Dataset.questions,
  ...dethiN1Dec2024Dataset.questions,
  ...dethiN1July2024Dataset.questions,
  ...dethiN1Dec2023Dataset.questions,
  ...dethiN1July2023Dataset.questions,
  ...dethiN1July2026Dataset.questions,
  ...dethiN3July2026Dataset.questions,
  ...dethiN2MogiJuly2026Dataset.questions,
  ...deN3ExamListeningQuestions,
  ...n2BookListeningQuestions,
  // N3 T12/2020 remains a 6/28 pilot and stays out of the book filter until
  // its complete listening section has been converted.
  ...kaiwa100cauDataset.questions,
];

// Restrict exam-only review UI to the official exam listening datasets and
// the ten converted N3 practice sets; source-book question banks use other
// book keys and keep their existing presentation.
const jlptExamListeningBooks = new Set(
  ALL_LISTENING
    .map((question) => question.book)
    .filter((book) => /^dethi-/u.test(book) || /^de-n3-\d{2}$/u.test(book) || /^cacnam-n[13]-\d{4}-\d{2}$/u.test(book) || /^n2-hankeut-/u.test(book)),
);

export function isJlptExamListeningBook(book: string): boolean {
  return jlptExamListeningBooks.has(book);
}

const LISTENING_BY_ID = new Map(ALL_LISTENING.map((q) => [q.id, q]));
export function findListeningById(id: string): ListeningQuestion | undefined {
  return LISTENING_BY_ID.get(id);
}

export const TASK_TYPE_LABELS: Record<ListeningTaskType, string> = {
  kadai: "課題理解 -- việc cần làm",
  point: "ポイント理解 -- trọng điểm",
  gaiyou: "概要理解 -- khái quát",
  hatsugen: "発話表現 -- biểu hiện lời nói",
  sokuji: "即時応答 -- phản xạ nhanh",
  sougou: "統合理解 -- hiểu tổng hợp",
};

const TASK_TYPE_ORDER: ListeningTaskType[] = ["kadai", "point", "gaiyou", "hatsugen", "sokuji", "sougou"];
export const AVAILABLE_TASK_TYPES: ListeningTaskType[] = TASK_TYPE_ORDER.filter((t) =>
  ALL_LISTENING.some((q) => q.taskType === t),
);

export const BOOK_LABELS: Record<string, string> = {
  soumatome: "Nihongo Sou Matome N3 Choukai",
  speedmaster: "Speed Master N3 Choukai",
  shinkanzen: "Shin Kanzen Master N3 Choukai",
  "dethi-n3-2024-07": "Đề thi thật N3 T7/2024 (28 câu nghe)",
  "dethi-n3-2024-12": "Đề thi thật N3 T12/2024 (28 câu nghe)",
  "dethi-n3-2023-07": "Đề thi thật N3 T7/2023 (28 câu nghe)",
  "dethi-n3-2023-12": "Đề thi thật N3 T12/2023 (28 câu nghe)",
  "dethi-n3-2021-07": "Đề thi thật N3 T7/2021 (28 câu nghe)",
  "dethi-n3-2022-12": "Đề thi thật N3 T12/2022 (28 câu nghe)",
  "dethi-n3-2022-07": "Đề thi thật N3 T7/2022 (28 câu nghe)",
  "dethi-n3-2021-12": "Đề thi thật N3 T12/2021 (28 câu nghe)",
  "dethi-n3-2020-12": "Đề thi thật N3 T12/2020 (28 câu nghe)",
  "dethi-n3-2019-12": "Đề thi thật N3 T12/2019 (28 câu nghe)",
  "dethi-n3-2019-07": "Đề thi thật N3 T7/2019 (28 câu nghe)",
  "dethi-2025-12": "Đề thi thật N3 T12/2025 (28 câu nghe)",
  "dethi-n3-2025-07": "Đề thi thật N3 T7/2025 (28 câu nghe)",
  "dethi-n1-2026-07": "Đề thi thật N1 T7/2026 (30 câu nghe)",
  "dethi-n1-2025-07": "Đề thi thật N1 T7/2025 (30 câu nghe)",
  "dethi-n1-2024-12": "Đề thi thật N1 T12/2024 (31 câu nghe)",
  "dethi-n1-2024-07": "Đề thi thật N1 T7/2024 (29 câu nghe)",
  "dethi-n1-2023-12": "Đề thi thật N1 T12/2023 (30 câu nghe)",
  "dethi-n1-2023-07": "Đề thi thật N1 T7/2023 (30 câu nghe)",
  "dethi-n3-2026-07": "Đề thi thật N3 T7/2026 (28 câu nghe)",
  "dethi-n2-mogi-2026-07": "Đề mô phỏng N2 T7/2026 (30 câu nghe)",
  "cacnam-2020-12": "Đề thi thật N3 T12/2020 (聴解, 6/28 câu -- Mondai 1)",
  "kaiwa-100cau": "100 câu giao tiếp thường ngày (Kaiwa)",
  ...Object.fromEntries(n2BookListeningSources.map((exam) => [exam.id, `Darakwon N2 · ${exam.examLabel}`])),
  ...Object.fromEntries(Array.from({ length: 10 }, (_, index) => {
    const setNumber = String(index + 1).padStart(2, "0");
    return [`de-n3-${setNumber}`, `Đề luyện thi N3 · Đề ${setNumber}`] as const;
  })),
};

// Keep study books grouped first, then show official exams newest-first so
// the Listening filter follows the same chronological order as the exam list.
const BOOK_ORDER: string[] = [
  "soumatome",
  "speedmaster",
  "shinkanzen",
  ...n2BookListeningSources.map((exam) => exam.id),
  ...Array.from({ length: 10 }, (_, index) => `de-n3-${String(index + 1).padStart(2, "0")}`),
  "dethi-n3-2026-07",
  "dethi-n2-mogi-2026-07",
  "dethi-n1-2026-07",
  "dethi-2025-12",
  "dethi-n1-2025-07",
  "dethi-n3-2025-07",
  "dethi-n1-2024-12",
  "dethi-n3-2024-12",
  "dethi-n1-2024-07",
  "dethi-n3-2024-07",
  "dethi-n1-2023-12",
  "dethi-n3-2023-12",
  "dethi-n1-2023-07",
  "dethi-n3-2023-07",
  "dethi-n3-2022-12",
  "dethi-n3-2022-07",
  "dethi-n3-2021-12",
  "dethi-n3-2021-07",
  "dethi-n3-2020-12",
  "dethi-n3-2019-12",
  "dethi-n3-2019-07",
  "kaiwa-100cau",
];
export const AVAILABLE_BOOKS: string[] = BOOK_ORDER.filter((b) => ALL_LISTENING.some((q) => q.book === b));
export const AVAILABLE_DE_N3_PRACTICE_BOOKS = AVAILABLE_BOOKS.filter((book) => /^de-n3-\d{2}$/u.test(book));
export const AVAILABLE_DICTATION_BOOKS: string[] = BOOK_ORDER.filter((b) => ALL_LISTENING.some((q) => q.book === b && !q.dictationDisabled));

function initialListeningBooks(): string[] {
  const regularBooks = AVAILABLE_BOOKS.filter((book) => !AVAILABLE_DE_N3_PRACTICE_BOOKS.includes(book));
  return [...regularBooks, ...(AVAILABLE_DE_N3_PRACTICE_BOOKS[0] ? [AVAILABLE_DE_N3_PRACTICE_BOOKS[0]] : [])];
}

export interface ListeningViewerState {
  selectedBooks: string[];
  selectedTaskTypes: ListeningTaskType[];
  practiceSetSelectionVersion?: number;
}

const STORAGE_KEY = "listeningViewer";
const newlyAddedN1Books = new Set([
  "dethi-n1-2023-07",
  "dethi-n1-2023-12",
  "dethi-n1-2024-07",
  "dethi-n1-2024-12",
  "dethi-n1-2025-07",
]);

export function defaultViewerState(): ListeningViewerState {
  return {
    selectedBooks: initialListeningBooks(),
    selectedTaskTypes: [...AVAILABLE_TASK_TYPES],
    practiceSetSelectionVersion: 1,
  };
}

export async function loadViewerState(): Promise<ListeningViewerState> {
  const saved = await storageGet<Partial<ListeningViewerState>>(STORAGE_KEY);
  const fallback = defaultViewerState();
  const savedBooks = saved?.selectedBooks;
  const legacyBooks = AVAILABLE_BOOKS.filter((book) => !/^de-n3-\d{2}$/u.test(book) && !newlyAddedN1Books.has(book));
  const legacySelectionContainedAllBooks = !!savedBooks &&
    legacyBooks.every((book) => savedBooks.includes(book)) &&
    savedBooks.every((book) => legacyBooks.includes(book));
  const booksToLoad = legacySelectionContainedAllBooks ? fallback.selectedBooks : savedBooks ?? fallback.selectedBooks;
  let selectedBooks = booksToLoad.filter((b) => AVAILABLE_BOOKS.includes(b));
  if (saved?.practiceSetSelectionVersion !== 1 && AVAILABLE_DE_N3_PRACTICE_BOOKS.length > 1) {
    const selectedPracticeBooks = selectedBooks.filter((book) => AVAILABLE_DE_N3_PRACTICE_BOOKS.includes(book));
    if (selectedPracticeBooks.length === AVAILABLE_DE_N3_PRACTICE_BOOKS.length) {
      selectedBooks = [
        ...selectedBooks.filter((book) => !AVAILABLE_DE_N3_PRACTICE_BOOKS.includes(book)),
        AVAILABLE_DE_N3_PRACTICE_BOOKS[0],
      ];
    }
  }
  // Before the five-way split, "all types" was persisted as these four
  // values. Add the new bucket only for that legacy all-types selection;
  // preserve a deliberate single-type/custom filter such as sokuji-only.
  const savedTaskTypes = saved?.selectedTaskTypes;
  const legacyAllTaskTypes =
    savedTaskTypes?.length === 4 && ["kadai", "point", "gaiyou", "sokuji"].every((t) => savedTaskTypes.includes(t as ListeningTaskType));
  const legacyFiveTypeAll =
    savedTaskTypes?.length === 5 && ["kadai", "point", "gaiyou", "hatsugen", "sokuji"].every((t) => savedTaskTypes.includes(t as ListeningTaskType));
  const taskTypesToLoad = legacyAllTaskTypes
    ? [...savedTaskTypes, "hatsugen" as ListeningTaskType]
    : legacyFiveTypeAll
      ? [...savedTaskTypes, "sougou" as ListeningTaskType]
      : (savedTaskTypes ?? fallback.selectedTaskTypes);
  const selectedTaskTypes = taskTypesToLoad.filter((t) =>
    AVAILABLE_TASK_TYPES.includes(t),
  );
  return {
    selectedBooks: selectedBooks.length > 0 ? selectedBooks : fallback.selectedBooks,
    selectedTaskTypes: selectedTaskTypes.length > 0 ? selectedTaskTypes : fallback.selectedTaskTypes,
    practiceSetSelectionVersion: 1,
  };
}

export async function saveViewerState(state: ListeningViewerState): Promise<void> {
  await storageSet(STORAGE_KEY, state);
}

export function getFilteredList(state: ListeningViewerState): ListeningQuestion[] {
  return ALL_LISTENING.filter((q) => state.selectedBooks.includes(q.book) && state.selectedTaskTypes.includes(q.taskType));
}

// Whether the last attempt at a question was right or wrong -- kept
// separate from progressState.ts's ItemProgress/streak/mastery system,
// which is overkill here: Listening just needs "did I get this one, so I
// know what to review", reset back to untouched by "Làm lại". Keeps
// `selectedIndex` too (not just right/wrong) so reopening an already-
// answered question can restore the exact same answered view -- which
// option was picked, right/wrong highlighting, "Làm lại" -- instead of
// silently resetting to a fresh unanswered card.
export type ListeningStatus = "correct" | "wrong";
export interface ListeningAttempt {
  status: ListeningStatus;
  selectedIndex: number;
}
export type ListeningProgressMap = Record<string, ListeningAttempt>;

const PROGRESS_STORAGE_KEY = "listeningProgress";

export async function loadListeningProgress(): Promise<ListeningProgressMap> {
  return (await storageGet<ListeningProgressMap>(PROGRESS_STORAGE_KEY)) ?? {};
}

export async function recordListeningAnswer(id: string, selectedIndex: number, correct: boolean): Promise<void> {
  const map = await loadListeningProgress();
  map[id] = { status: correct ? "correct" : "wrong", selectedIndex };
  await storageSet(PROGRESS_STORAGE_KEY, map);
}

export async function clearListeningAnswer(id: string): Promise<void> {
  const map = await loadListeningProgress();
  delete map[id];
  await storageSet(PROGRESS_STORAGE_KEY, map);
}

// Bulk "Đặt lại tất cả" for the currently filtered list -- one storage
// write instead of one per question.
export async function clearListeningAnswers(ids: string[]): Promise<void> {
  const map = await loadListeningProgress();
  for (const id of ids) delete map[id];
  await storageSet(PROGRESS_STORAGE_KEY, map);
}
