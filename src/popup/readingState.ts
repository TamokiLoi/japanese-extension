import readingN3ShinkanzenRaw from "../data/reading-n3-shinkanzen.json";
import readingN3SpeedmasterRaw from "../data/reading-n3-speedmaster.json";
import readingN3TaisakuRaw from "../data/reading-n3-taisaku.json";
import mocktestN3ShinkanzenRaw from "../data/mocktest-n3-shinkanzen.json";
import readingN3Dokkai55Raw from "../data/reading-n3-dokkai55.json";
import readingN3Dokkai115Raw from "../data/reading-n3-dokkai115.json";
import { JLPT_DATASETS, N2_BOOK_DRILLS } from "./dethiCatalog.ts";
import { collectJlptReading } from "../lib/jlptReading.ts";
import readingNewsRaw from "../data/reading-news.json";
import { NEWS_LEVELS } from "../data/newsLevels.ts";
import readingAiStoriesRaw from "../data/reading-ai-stories.json";
import type { ReadingDataset, ReadingPassage, ReadingLength, ReadingBook, ReadingQuestionType } from "../types/reading.ts";
import type { JlptLevel } from "../types/kanji.ts";
import { storageGet, storageSet } from "../platform/storage";

const shinkanzenDataset = readingN3ShinkanzenRaw as unknown as ReadingDataset;
const speedmasterDataset = readingN3SpeedmasterRaw as unknown as ReadingDataset;
const taisakuDataset = readingN3TaisakuRaw as unknown as ReadingDataset;
const mocktestShinkanzenDataset = mocktestN3ShinkanzenRaw as unknown as ReadingDataset;
const dokkai55Dataset = readingN3Dokkai55Raw as unknown as ReadingDataset;
const dokkai115Dataset = readingN3Dokkai115Raw as unknown as ReadingDataset;
const jlptExamsDataset: ReadingDataset = { passages: collectJlptReading([...JLPT_DATASETS, ...N2_BOOK_DRILLS]) };
const readingNewsDataset = readingNewsRaw as unknown as ReadingDataset;
const readingAiStoriesDataset = readingAiStoriesRaw as unknown as ReadingDataset;
export const ALL_READING: ReadingPassage[] = [
  ...shinkanzenDataset.passages,
  ...speedmasterDataset.passages,
  ...taisakuDataset.passages,
  ...mocktestShinkanzenDataset.passages,
  ...dokkai55Dataset.passages,
  ...dokkai115Dataset.passages,
  ...jlptExamsDataset.passages,
  // The short "Biên soạn" samples have no outside source, so they are hidden; remove the filter to show them again.
  ...readingNewsDataset.passages.filter((p) => !p.id.startsWith("news-original-")).map((p) => ({ ...p, level: NEWS_LEVELS[p.id] ?? p.level })),
  ...readingAiStoriesDataset.passages,
];

const READING_BY_ID = new Map(ALL_READING.map((p) => [p.id, p]));
export function findReadingById(id: string): ReadingPassage | undefined {
  return READING_BY_ID.get(id);
}

export { splitBodyIntoSentences } from "../lib/readingSentences.ts";

// Progress (correct/wrong counts, mastery bucket) is tracked per-question,
// not per-passage -- a passage's questions can be about equally hard or
// wildly uneven, and "which specific question keeps getting missed" is what
// the Stats screen needs to surface for review. Id is derived (not stored on
// the question itself) since passage/question data is static and re-derived
// on every load anyway.
export function readingQuestionId(passageId: string, questionIndex: number): string {
  return `${passageId}::q${questionIndex}`;
}

export interface ReadingQuestionItem {
  id: string;
  level: JlptLevel;
  book: ReadingBook;
  passageId: string;
  questionIndex: number;
  questionType?: ReadingQuestionType;
}

export const ALL_READING_QUESTIONS: ReadingQuestionItem[] = ALL_READING.flatMap((p) =>
  p.questions.map((q, questionIndex) => ({
    id: readingQuestionId(p.id, questionIndex),
    level: p.level,
    book: p.book,
    passageId: p.id,
    questionIndex,
    questionType: q.questionType,
  })),
);

export const LENGTH_LABELS: Record<ReadingLength, string> = {
  short: "Đoản văn",
  medium: "Trung văn",
  long: "Trường văn",
  "info-search": "Tìm kiếm thông tin",
};

// Shin Kanzen Master's passages/vocabulary run noticeably harder than Speed
// Master at the same JLPT level -- the book tag lets the UI label that (and
// filter by it) instead of only by level/length, which can't tell them apart.
export const BOOK_LABELS: Record<ReadingBook, string> = {
  shinkanzen: "Shin Kanzen Master",
  speedmaster: "Speed Master",
  taisaku: "N3 Taisaku Mondai",
  dokkai55: "N3 Dokkai 55+",
  dokkai115: "N3 Đọc Hiểu 115 Bài",
  "jlpt-exam": "Đề JLPT",
  "de-n3": "10 đề N3",
  "n2-hankeut": "Tổng ôn N2 · Darakwon",
  news: "Báo Nhật",
  custom: "Nội dung tự thêm",
  "ai-story": "Truyện AI",
};

export const BOOK_DIFFICULTY_NOTE: Record<ReadingBook, string> = {
  shinkanzen: "khó hơn",
  speedmaster: "dễ hơn",
  taisaku: "có giải thích cách suy luận",
  dokkai55: "nhiều bài tìm kiếm thông tin thực tế",
  dokkai115: "sách Trung Quốc, đủ 4 dạng bài chuẩn đề thi",
  "jlpt-exam": "đề thật theo từng kỳ thi và dạng câu hỏi",
  "de-n3": "bộ đề luyện N3 theo từng dạng câu hỏi",
  "n2-hankeut": "bài đọc theo dạng và đề thi thử trong sách",
  news: "bài báo Nhật đã biên soạn để luyện đọc",
  custom: "đoạn văn, câu chuyện hoặc đường dẫn bạn gửi",
  "ai-story": "truyện tiếng Nhật do AI biên soạn kèm tham khảo học tập",
};

// Ordering shown in the length filter -- short to long, mirrors LEVEL_ORDER
// in kanjiState.ts (easiest/shortest first). Info-search is a different
// task shape (flyer/table + question) rather than a "longer" passage, so it
// sits last regardless of how much text it contains.
export const AVAILABLE_LENGTHS: ReadingLength[] = (
  ["short", "medium", "long", "info-search"] as ReadingLength[]
).filter((len) => ALL_READING.some((p) => p.length === len));

const LEVEL_ORDER: JlptLevel[] = ["N5", "N4", "N3", "N2", "N1"];
export const AVAILABLE_LEVELS: JlptLevel[] = LEVEL_ORDER.filter((level) => ALL_READING.some((p) => p.level === level));

const BOOK_ORDER: ReadingBook[] = ["speedmaster", "shinkanzen", "taisaku", "dokkai55", "dokkai115", "jlpt-exam", "de-n3", "n2-hankeut", "news", "custom"];
export const AVAILABLE_BOOKS: ReadingBook[] = BOOK_ORDER.filter((book) => ALL_READING.some((p) => p.book === book));
export interface ReadingExamFilterOption {
  id: string;
  level: JlptLevel;
  label: string;
  book: Extract<ReadingBook, "jlpt-exam" | "de-n3">;
}
export const AVAILABLE_JLPT_EXAMS: ReadingExamFilterOption[] = [
  ...new Map(
    jlptExamsDataset.passages
      .filter((passage) => passage.examId && passage.book === "jlpt-exam")
      .map((passage) => [passage.examId!, {
        id: passage.examId!,
        level: passage.level,
        label: (passage.examLabel ?? passage.examId!).replace(/\s*\(đề thật\)$/iu, ""),
        book: "jlpt-exam",
      }] as const),
  ).values(),
].sort((left, right) => {
  const cycleNumber = (exam: ReadingExamFilterOption) => {
    const match = exam.label.match(/T(7|12)\/(\d{4})/u);
    return match ? Number(match[2]) * 100 + Number(match[1]) : 0;
  };
  return cycleNumber(right) - cycleNumber(left);
});
export const AVAILABLE_N3_SETS: ReadingExamFilterOption[] = [
  ...new Map(
    jlptExamsDataset.passages
      .filter((passage) => passage.examId && passage.book === "de-n3")
      .map((passage) => [passage.examId!, {
        id: passage.examId!,
        level: passage.level,
        label: passage.examLabel ?? passage.examId!,
        book: "de-n3",
      }] as const),
  ).values(),
].sort((left, right) => {
  const setNumber = (exam: ReadingExamFilterOption) => Number(exam.id.match(/(\d+)$/u)?.[1] ?? 0);
  return setNumber(left) - setNumber(right);
});
export const AVAILABLE_READING_EXAMS: ReadingExamFilterOption[] = [...AVAILABLE_JLPT_EXAMS, ...AVAILABLE_N3_SETS];
export const READING_EXAM_BOOKS = ["jlpt-exam", "de-n3"] as const;

export function readingExamIdsForBook(book: ReadingBook): string[] {
  return AVAILABLE_READING_EXAMS.filter((exam) => exam.book === book).map((exam) => exam.id);
}

export function initialReadingExamIdsForBook(book: ReadingBook): string[] {
  const firstId = readingExamIdsForBook(book)[0];
  return firstId ? [firstId] : [];
}

export function initialReadingExamIds(): string[] {
  return READING_EXAM_BOOKS.flatMap((book) => initialReadingExamIdsForBook(book));
}

export function isReadingExamBook(book: ReadingBook): book is (typeof READING_EXAM_BOOKS)[number] {
  return READING_EXAM_BOOKS.some((examBook) => examBook === book);
}
// Keep the two user-facing article collections visible before the first
// locally-reviewed article has been published into the bundled dataset.
for (const book of ["news", "custom"] as const) {
  if (!AVAILABLE_BOOKS.includes(book)) AVAILABLE_BOOKS.push(book);
}
export const AVAILABLE_TOPICS: string[] = [...new Set(ALL_READING.flatMap((passage) => passage.book !== "ai-story" && passage.topic ? [passage.topic] : []))]
  .sort((a, b) => a.localeCompare(b, "ja", { numeric: true }));

export function pickRandomPassage(
  levels: JlptLevel[],
  lengths: ReadingLength[],
  books: ReadingBook[],
  excludeId?: string | null,
  topics: string[] = AVAILABLE_TOPICS,
  examIds: string[] = AVAILABLE_READING_EXAMS.map((exam) => exam.id),
): ReadingPassage | null {
  let pool = ALL_READING.filter(
    (p) =>
      levels.includes(p.level) &&
      lengths.includes(p.length) &&
      books.includes(p.book) &&
      (!(p.book === "jlpt-exam" || p.book === "de-n3") || (!!p.examId && examIds.includes(p.examId))) &&
      (!(p.book === "jlpt-exam" || p.book === "news" || p.book === "custom") || (!!p.topic && topics.includes(p.topic))),
  );
  if (excludeId && pool.length > 1) pool = pool.filter((p) => p.id !== excludeId);
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export type PassageStatus = "not-started" | "in-progress" | "done";

export interface PassageProgress {
  status: PassageStatus;
  correct: number;
  answeredCount: number;
  total: number;
}

// Reads straight off the persisted `answers` map -- no separate progress
// store, so a passage's status can never drift from what the questions
// screen actually shows.
export function getPassageProgress(
  passage: ReadingPassage,
  answers: Record<string, (number | null)[]>,
): PassageProgress {
  const total = passage.questions.length;
  const saved = answers[passage.id];
  if (!saved || saved.every((a) => a === null)) {
    return { status: "not-started", correct: 0, answeredCount: 0, total };
  }
  const answeredCount = saved.filter((a) => a !== null).length;
  const correct = passage.questions.filter((q, qi) => saved[qi] === q.correctIndex).length;
  const status: PassageStatus = answeredCount >= total ? "done" : "in-progress";
  return { status, correct, answeredCount, total };
}

// Persisted across popup closes and the "⤢ mở tab" escape hatch (same
// pattern as KanjiViewerState/VocabViewerState) so a long passage isn't
// lost -- reopening the screen picks up the same passage, toggle states,
// and answers already given, instead of re-rolling a random one.
export interface ReadingPassageViewOptions {
  showFurigana?: boolean;
  showTranslation?: boolean;
  showStudyNote?: boolean;
  highlightReferences?: boolean;
  visibleQuestionTranslations?: Record<number, boolean>;
}

export interface ReadingViewerState {
  selectedLevels: JlptLevel[];
  selectedLengths: ReadingLength[];
  selectedBooks: ReadingBook[];
  // IDs for the secondary filters under both official JLPT cycles and the 10 N3 sets.
  selectedExamIds: string[];
  // One-time migration marker for the default child-exam selection behavior.
  examFilterDefaultsVersion?: number;
  selectedTopics: string[];
  currentPassageId: string | null;
  lastPassageId: string | null;
  showFurigana: boolean;
  showTranslation: boolean;
  showStudyNote: boolean;
  // Whether correctness + explanations are revealed for the current
  // passage's questions. New answers can be completed exam-style before
  // checking; completed passages restore their results automatically on review.
  resultsRevealed: boolean;
  answers: Record<string, (number | null)[]>;
  // Web reading view options are kept per passage so review resumes with the
  // same furigana, translations, and emphasis the learner enabled previously.
  passageViewOptions: Record<string, ReadingPassageViewOptions>;
  // Current page in the leisure reader; kept separate from exam answers.
  leisurePageByPassage: Record<string, number>;
  leisureCompletedPassageIds: string[];
  // User-pinned news and manually imported passages.
  savedPassageIds: string[];
  savedOnly: boolean;
  articleCollectionsInitialized: boolean;
  // "needs-review" is done passages with at least 1 wrong answer -- a
  // subset of "done", not mutually exclusive with it at the data level, but
  // treated as its own distinct filter value here (see ReadingScreen.tsx's
  // visiblePassages) so the list's status buttons can partition passages
  // into exactly 4 useful buckets: not-started / in-progress / done-clean /
  // done-with-mistakes.
  listStatusFilter: "all" | "not-started" | "done" | "in-progress" | "needs-review";
}

const STORAGE_KEY = "readingViewer";

export function defaultViewerState(): ReadingViewerState {
  return {
    selectedLevels: [...AVAILABLE_LEVELS],
    selectedLengths: [...AVAILABLE_LENGTHS],
    selectedBooks: [...AVAILABLE_BOOKS],
    selectedExamIds: initialReadingExamIds(),
    examFilterDefaultsVersion: 1,
    selectedTopics: [...AVAILABLE_TOPICS],
    currentPassageId: null,
    lastPassageId: null,
    showFurigana: false,
    showTranslation: false,
    showStudyNote: false,
    resultsRevealed: false,
    answers: {},
    passageViewOptions: {},
    leisurePageByPassage: {},
    leisureCompletedPassageIds: [],
    savedPassageIds: [],
    savedOnly: false,
    articleCollectionsInitialized: true,
    listStatusFilter: "all",
  };
}

export async function loadViewerState(): Promise<ReadingViewerState> {
  const saved = await storageGet<Partial<ReadingViewerState>>(STORAGE_KEY);
  const fallback = defaultViewerState();
  const selectedLevels = (saved?.selectedLevels ?? fallback.selectedLevels).filter((l) => AVAILABLE_LEVELS.includes(l));
  const selectedLengths = (saved?.selectedLengths ?? fallback.selectedLengths).filter((l) =>
    AVAILABLE_LENGTHS.includes(l),
  );
  const selectedBooks = (saved?.selectedBooks ?? fallback.selectedBooks).filter((b) => AVAILABLE_BOOKS.includes(b));
  const savedExamIds = saved?.selectedExamIds;
  const selectedExamIds = (
    savedExamIds ??
    (saved?.selectedBooks === undefined
      ? fallback.selectedExamIds
      : READING_EXAM_BOOKS.flatMap((book) => selectedBooks.includes(book) ? initialReadingExamIdsForBook(book) : []))
  ).filter((id) => AVAILABLE_READING_EXAMS.some((exam) => exam.id === id));
  // Existing saves predate per-set selection for the 10 đề N3 collection.
  // If that source was enabled but has no stored set IDs yet, select its sets.
  for (const book of READING_EXAM_BOOKS) {
    const idsForBook = readingExamIdsForBook(book);
    if (selectedBooks.includes(book) && idsForBook.length > 0 && !selectedExamIds.some((id) => idsForBook.includes(id))) {
      selectedExamIds.push(...initialReadingExamIdsForBook(book));
    }
  }
  // Older versions selected every child exam when a parent source was enabled.
  // Narrow only untouched all-selected groups once; people can immediately
  // restore that choice with the explicit “Chọn tất cả” control.
  if (saved?.examFilterDefaultsVersion !== 1) {
    for (const book of READING_EXAM_BOOKS) {
      const idsForBook = readingExamIdsForBook(book);
      const selectedForBook = selectedExamIds.filter((id) => idsForBook.includes(id));
      if (idsForBook.length > 1 && selectedForBook.length === idsForBook.length) {
        for (const id of idsForBook) {
          const index = selectedExamIds.indexOf(id);
          if (index >= 0) selectedExamIds.splice(index, 1);
        }
        selectedExamIds.push(...initialReadingExamIdsForBook(book));
      }
    }
  }
  for (const book of READING_EXAM_BOOKS) {
    const hasSelectedExam = selectedExamIds.some((id) => AVAILABLE_READING_EXAMS.some((exam) => exam.book === book && exam.id === id));
    if (hasSelectedExam && !selectedBooks.includes(book)) selectedBooks.push(book);
    if (!hasSelectedExam && savedExamIds !== undefined) {
      const index = selectedBooks.indexOf(book);
      if (index >= 0) selectedBooks.splice(index, 1);
    }
  }
  // Before the JLPT collection existed, selecting every available book meant
  // "all books". Preserve that intent for existing learners without adding
  // the new collection to users who had deliberately chosen a smaller set.
  const previousBookKeys: ReadingBook[] = ["shinkanzen", "speedmaster", "taisaku", "dokkai55", "dokkai115"];
  const hadAllPreviousBooks = previousBookKeys.every((book) => saved?.selectedBooks?.includes(book));
  if (saved?.articleCollectionsInitialized !== true && hadAllPreviousBooks) {
    for (const newBook of ["jlpt-exam", "de-n3", "news", "custom"] as const) {
      if (AVAILABLE_BOOKS.includes(newBook) && !selectedBooks.includes(newBook)) selectedBooks.push(newBook);
      if ((newBook === "jlpt-exam" && !saved?.selectedExamIds) || newBook === "de-n3") {
        for (const id of initialReadingExamIdsForBook(newBook)) {
          if (!selectedExamIds.includes(id)) selectedExamIds.push(id);
        }
      }
    }
  }
  const selectedTopics = (saved?.selectedTopics ?? fallback.selectedTopics).filter((topic) => AVAILABLE_TOPICS.includes(topic));
  const previousTopics = [...new Set(jlptExamsDataset.passages.flatMap((passage) => passage.topic ? [passage.topic] : []))];
  const hadAllPreviousTopics = previousTopics.length > 0 && previousTopics.every((topic) => saved?.selectedTopics?.includes(topic));
  if (saved?.articleCollectionsInitialized !== true && hadAllPreviousTopics) {
    for (const topic of AVAILABLE_TOPICS) {
      if (ALL_READING.some((passage) => (passage.book === "news" || passage.book === "custom") && passage.topic === topic) && !selectedTopics.includes(topic)) {
        selectedTopics.push(topic);
      }
    }
  }
  return {
    selectedLevels: selectedLevels.length > 0 ? selectedLevels : fallback.selectedLevels,
    selectedLengths: selectedLengths.length > 0 ? selectedLengths : fallback.selectedLengths,
    selectedBooks: selectedBooks.length > 0 ? selectedBooks : fallback.selectedBooks,
    selectedExamIds: selectedBooks.length > 0 ? selectedExamIds : fallback.selectedExamIds,
    examFilterDefaultsVersion: 1,
    selectedTopics: selectedTopics.length > 0 ? selectedTopics : fallback.selectedTopics,
    currentPassageId:
      saved?.currentPassageId && findReadingById(saved.currentPassageId) ? saved.currentPassageId : null,
    lastPassageId:
      saved?.lastPassageId && findReadingById(saved.lastPassageId)
        ? saved.lastPassageId
        : saved?.currentPassageId && findReadingById(saved.currentPassageId) ? saved.currentPassageId : null,
    showFurigana: saved?.showFurigana ?? fallback.showFurigana,
    showTranslation: saved?.showTranslation ?? fallback.showTranslation,
    showStudyNote: saved?.showStudyNote ?? fallback.showStudyNote,
    resultsRevealed: saved?.resultsRevealed ?? fallback.resultsRevealed,
    answers: saved?.answers ?? fallback.answers,
    passageViewOptions: saved?.passageViewOptions ?? fallback.passageViewOptions,
    leisurePageByPassage: saved?.leisurePageByPassage ?? fallback.leisurePageByPassage,
    leisureCompletedPassageIds: saved?.leisureCompletedPassageIds ?? fallback.leisureCompletedPassageIds,
    savedPassageIds: (saved?.savedPassageIds ?? fallback.savedPassageIds).filter((id) => READING_BY_ID.has(id)),
    savedOnly: saved?.savedOnly ?? fallback.savedOnly,
    articleCollectionsInitialized: true,
    listStatusFilter: saved?.listStatusFilter ?? fallback.listStatusFilter,
  };
}

export async function saveViewerState(state: ReadingViewerState): Promise<void> {
  await storageSet(STORAGE_KEY, state);
}

// Clears one passage's saved answers so it shows as "chưa làm" again --
// leaves every other passage's progress and the current filters untouched.
export function resetPassageAnswers(state: ReadingViewerState, passageId: string): ReadingViewerState {
  const { [passageId]: _removed, ...rest } = state.answers;
  return { ...state, answers: rest };
}

export function matchesReadingSources(p: ReadingPassage, books: ReadingBook[], examIds: string[]): boolean {
  return books.includes(p.book) &&
    (!(p.book === "jlpt-exam" || p.book === "de-n3") || (!!p.examId && examIds.includes(p.examId)));
}

export function matchesFilters(p: ReadingPassage, state: ReadingViewerState): boolean {
  return (
    state.selectedLevels.includes(p.level) &&
    state.selectedLengths.includes(p.length) &&
    matchesReadingSources(p, state.selectedBooks, state.selectedExamIds) &&
    (!(p.book === "jlpt-exam" || p.book === "news" || p.book === "custom") || (!!p.topic && state.selectedTopics.includes(p.topic)))
  );
}

// Same passage-level filter as matchesFilters, applied to the flattened
// per-question item list (HomeScreen's "Tổng số thẻ"/bucket counts track
// individual questions, not whole passages) -- ReadingQuestionItem doesn't
// carry `length`, so this filters passages first and keys off passageId.
export function getFilteredQuestions(state: ReadingViewerState): ReadingQuestionItem[] {
  const passageIds = new Set(ALL_READING.filter((p) => matchesFilters(p, state)).map((p) => p.id));
  return ALL_READING_QUESTIONS.filter((q) => passageIds.has(q.passageId));
}
