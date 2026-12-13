import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, BookOpenText, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Languages, RotateCcw } from "lucide-react";
import { ALL_EXAMS } from "../../popup/dethiCatalog.ts";
import { N3_PREDICTION_EXAM, N3_PREDICTION_PROGRESS_KEYS, N3_PREDICTION_SOURCE } from "../../popup/n3Prediction2026.ts";
import {
  clearJlptQuestionPracticeAnswer,
  clearJlptQuestionStudyRound,
  loadJlptQuestionPracticeProgress,
  loadJlptQuestionPracticeSelection,
  loadJlptQuestionStudyRound,
  loadJlptQuestionStudyFilters,
  recordJlptQuestionPracticeAnswer,
  saveJlptQuestionPracticeSelection,
  saveJlptQuestionStudyRound,
  saveJlptQuestionStudyFilters,
  type JlptQuestionPracticeProgress,
  type JlptQuestionPracticeStatus,
  type JlptQuestionStudyRound,
} from "../../popup/jlptQuestionPracticeState.ts";
import type { DeThiExam, DeThiPaper, DeThiQuestion } from "../../types/dethi.ts";
import type { ReadingBodySegment } from "../../types/reading.ts";
import { PageHeader } from "../components/PageHeader.tsx";
import { StatCard } from "../components/StatCard.tsx";
import { Card } from "../components/ui/card.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.tsx";
import { LoadingScreen } from "../components/LoadingScreen.tsx";
import { QuestionPalette, type PaletteStatus } from "../components/QuestionPalette.tsx";
import { QuestionExplanationBlock } from "../components/QuestionExplanationBlock.tsx";
import { JlptSessionSetup, type SessionSize } from "../components/JlptSessionSetup.tsx";
import { JlptBankListeningAudio, JlptBankListeningReview, prepareListeningBankQuestion } from "../components/JlptBankListening.tsx";
import { reconstructOrderingQuestion } from "../../lib/jlptOrdering.ts";
import { jlptReadingPassageId, resolvePassage, stableHash } from "../../lib/jlptReading.ts";
import { readingPassageUnderlineRange, readingPassageUnderlineRanges, readingQuestionUnderline } from "../../lib/jlptReadingAnnotations.ts";
import { findMarkdownPipeTables } from "../../lib/markdownpipetable.ts";
import { MarkdownTableText } from "../../components/markdowntabletext.tsx";
import { alignTextSegmentsToLineBreaks } from "../../lib/alignTextSegments.ts";
import { sliceReadingBody, splitPassageParagraphs } from "../../lib/passageParagraphs.ts";
import { JLPT_LEISURE_BY_ID } from "../data/jlptLeisurePilot.ts";

type QuestionCategory = "goi" | "grammar" | "reading" | "listening";
type StudyBank = "n3-goi" | "n3-bunpo" | "n3-reading" | "n3-listening";
type StatusFilter = "all" | "correct" | "wrong" | "not-started";

interface PracticeQuestion {
  key: string;
  category: QuestionCategory;
  exam: DeThiExam;
  paper: DeThiPaper;
  question: DeThiQuestion & { correctIndex: number };
  paperIndex: number;
}

type ExamQuestionSets = Record<QuestionCategory, PracticeQuestion[]> & {
  exam: DeThiExam;
};

const SOURCE_ORDER = ["cac-nam", "de-n3", N3_PREDICTION_SOURCE];
const SOURCE_LABELS: Record<string, string> = {
  "cac-nam": "Đề JLPT theo kỳ",
  "de-n3": "10 đề N3",
  [N3_PREDICTION_SOURCE]: "Dự đoán đề 2026",
};
const ALL_TERMS = "all-terms";
const ALL_SOURCES = "all-sources";
const BANK_PAGE_SIZE = 20;
const GOI_TYPES = [
  { value: "all", label: "Tất cả dạng" },
  { value: "kanji", label: "Kanji · đọc và chọn chữ" },
  { value: "3", label: "Từ theo ngữ cảnh" },
  { value: "4", label: "Từ gần nghĩa" },
  { value: "5", label: "Cách dùng từ" },
];
const BUNPO_TYPES = [
  { value: "all", label: "Tất cả dạng" },
  { value: "1", label: "Chọn mẫu ngữ pháp" },
  { value: "2", label: "Sắp xếp câu ★" },
  { value: "3", label: "Ngữ pháp trong đoạn văn" },
];
const BANK_CONFIG = {
  "n3-goi": { category: "goi", title: "Goi", description: "Kanji và từ vựng", types: GOI_TYPES },
  "n3-bunpo": { category: "grammar", title: "Bunpo", description: "Ngữ pháp", types: BUNPO_TYPES },
  "n3-reading": { category: "reading", title: "Đọc hiểu", description: "Đọc hiểu", types: [
    { value: "all", label: "Tất cả dạng" },
    { value: "4", label: "Đoạn văn ngắn" },
    { value: "5", label: "Đoạn văn vừa" },
    { value: "6", label: "Đoạn văn dài" },
    { value: "7", label: "Tìm thông tin" },
  ] },
  "n3-listening": { category: "listening", title: "Nghe hiểu", description: "Nghe hiểu", types: [
    { value: "all", label: "Tất cả dạng" },
    { value: "1", label: "Hiểu yêu cầu" },
    { value: "2", label: "Bắt ý chính" },
    { value: "3", label: "Hiểu tổng quan" },
    { value: "4", label: "Diễn đạt theo tình huống" },
    { value: "5", label: "Phản xạ nhanh" },
  ] },
} satisfies Record<StudyBank, { category: QuestionCategory; title: string; description: string; types: typeof GOI_TYPES }>;

function shuffled<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

function matchesBankType(question: DeThiQuestion, types: string[]): boolean {
  if (!types.length) return false;
  if (types.includes("all")) return true;
  const group = groupNumber(question);
  return types.some((type) => type === "kanji" ? group === 1 || group === 2 : String(group) === type);
}

function toggleMultiFilter(current: string[], value: string, allValue: string, availableValues: string[]): string[] {
  if (value === allValue) return current.includes(allValue) ? [] : [allValue];
  if (current.includes(allValue)) return availableValues.filter((item) => item !== value);
  const next = current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
  return next.length === availableValues.length ? [allValue] : next;
}

function MultiSelectFilter({
  label,
  allValue,
  allLabel,
  pluralLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  allValue: string;
  allLabel: string;
  pluralLabel: string;
  options: Array<{ value: string; label: string }>;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const allSelected = value.includes(allValue);
  const selectedLabels = options.filter((option) => value.includes(option.value)).map((option) => option.label);
  const summary = allSelected
    ? allLabel
    : selectedLabels.length === 0
      ? "Chưa chọn"
      : selectedLabels.length === 1
        ? selectedLabels[0]
        : `${selectedLabels.length} ${pluralLabel} đã chọn`;

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const availableValues = options.map((option) => option.value);
  return (
    <div ref={containerRef} className="relative">
      <div className="text-xs font-semibold text-neutral-500">{label}</div>
      <button
        type="button"
        aria-label={`${label}: ${summary}`}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={`mt-1.5 flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-sm font-medium text-neutral-800 outline-none hover:bg-neutral-50 focus-visible:border-rose-300 focus-visible:ring-3 focus-visible:ring-rose-500/20 ${open ? "border-rose-300 ring-3 ring-rose-500/20" : "border-neutral-200"}`}
      >
        <span className="truncate">{summary}</span>
        <ChevronDown size={16} className={`shrink-0 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-full z-40 mt-1 max-h-72 overflow-y-auto rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl">
          <label className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-rose-50">
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => onChange(toggleMultiFilter(value, allValue, allValue, availableValues))}
              className="size-4 rounded accent-rose-500"
            />
            <span>{allLabel}</span>
          </label>
          <div className="my-1 border-t border-neutral-100" />
          {options.map((option) => (
            <label key={option.value} className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-neutral-700 hover:bg-neutral-50">
              <input
                type="checkbox"
                checked={allSelected || value.includes(option.value)}
                onChange={() => onChange(toggleMultiFilter(value, option.value, allValue, availableValues))}
                className="size-4 rounded accent-rose-500"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function findStudyPassage({ paper, paperIndex, question }: PracticeQuestion) {
  if (!question.passage) return null;
  const text = resolvePassage(paper, paperIndex);
  if (!text) return null;
  const related = paper.questions.filter((candidate, index) =>
    candidate.problemGroup === question.problemGroup && resolvePassage(paper, index) === text,
  );
  const furigana = related.find((candidate) => candidate.passageFurigana?.length)?.passageFurigana;
  const body = furigana?.map((segment) => segment.text).join("") === text ? furigana : [{ text, furigana: null }];
  const signature = stableHash(JSON.stringify(body));
  const presentation = related.find((candidate) => candidate.readingPresentation?.bodySignature === signature)?.readingPresentation;
  const translation = presentation?.translationVi?.trim()
    || related.find((candidate) => candidate.passageVi?.trim())?.passageVi
    || (presentation?.sentencesVi ?? related.find((candidate) => candidate.passageSentencesVi?.length)?.passageSentencesVi)?.join("\n");
  return { text, translation, furigana };
}

function readingGroups(items: PracticeQuestion[], canGroup: (item: PracticeQuestion) => boolean = () => true): PracticeQuestion[][] {
  const groups = new Map<string, PracticeQuestion[]>();
  for (const item of items) {
    const passage = resolvePassage(item.paper, item.paperIndex);
    const key = passage && canGroup(item)
      ? JSON.stringify([item.exam.id, item.paper.id, item.question.problemGroup, passage])
      : item.key;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups.values()];
}

function groupNumber(question: DeThiQuestion): number {
  const match = question.problemGroup.match(/\d+/u);
  return match ? Number(match[0]) : -1;
}

function questionTypeLabel(item: PracticeQuestion): string {
  const group = groupNumber(item.question);
  const labels: Record<QuestionCategory, Record<number, string>> = {
    goi: { 1: "Cách đọc Kanji", 2: "Chọn chữ Kanji", 3: "Từ theo ngữ cảnh", 4: "Từ gần nghĩa", 5: "Cách dùng từ" },
    grammar: { 1: "Chọn mẫu ngữ pháp", 2: "Sắp xếp câu", 3: "Ngữ pháp trong đoạn văn" },
    reading: { 4: "Đọc đoạn văn ngắn", 5: "Đọc đoạn văn vừa", 6: "Đọc đoạn văn dài", 7: "Tìm thông tin" },
    listening: { 1: "Hiểu yêu cầu", 2: "Bắt ý chính", 3: "Hiểu tổng quan", 4: "Diễn đạt theo tình huống", 5: "Phản xạ nhanh" },
  };
  return labels[item.category][group] ?? item.question.problemGroup;
}

function optionNotes(question: DeThiQuestion, optionIndex: number) {
  const meaning = question.optionsVi?.[optionIndex]?.trim();
  const explanation = question.optionExplanations?.[optionIndex]?.trim();
  const genericReadingNote = !!meaning && /^Cách đọc (này không khớp|đúng của từ)/i.test(meaning);
  return {
    meaning: genericReadingNote ? undefined : meaning,
    explanation: explanation && explanation !== meaning
      ? explanation
      : genericReadingNote ? explanation || meaning : undefined,
  };
}


function questionCategory(paper: DeThiPaper, question: DeThiQuestion, bankCategory?: QuestionCategory): QuestionCategory | null {
  const group = groupNumber(question);
  if (paper.id === "moji-goi") return "goi";
  // N1 stores 文字・語彙, 文法, and 読解 in one combined paper.
  if (paper.id === "language-reading") {
    if (group >= 1 && group <= 5) return "goi";
    if (group >= 6 && group <= 8) return "grammar";
    return null;
  }
  // N3 paper data keeps the grammar 問題1–3 before the reading groups.
  if (paper.id === "bunpou-dokkai" && group >= 1 && group <= 3) return "grammar";
  if (bankCategory === "reading" && paper.id === "bunpou-dokkai" && group >= 4 && group <= 7) return "reading";
  if (bankCategory === "listening" && paper.id === "choukai") return "listening";
  return null;
}

function buildExamQuestionSets(exam: DeThiExam, bankCategory?: QuestionCategory): ExamQuestionSets {
  const sets: ExamQuestionSets = { exam, goi: [], grammar: [], reading: [], listening: [] };
  exam.papers.forEach((paper) => {
    if (paper.gradingAvailable === false) return;
    paper.questions.forEach((sourceQuestion, paperIndex) => {
      const category = questionCategory(paper, sourceQuestion, bankCategory);
      if (!category || (bankCategory && category !== bankCategory)) return;
      const question = category === "listening" ? prepareListeningBankQuestion(exam, paper, sourceQuestion) : sourceQuestion;
      if (!question) return;
      const optionCount = question.optionsImage ? question.optionCount ?? 0 : question.options.length;
      if (question.correctIndex === null || !Number.isInteger(question.correctIndex) || question.correctIndex < 0 || question.correctIndex >= optionCount) return;
      const item: PracticeQuestion = {
        key: exam.source === N3_PREDICTION_SOURCE
          ? N3_PREDICTION_PROGRESS_KEYS[question.number] ?? `${exam.id}::${paper.id}::${question.number}::${paperIndex}`
          : `${exam.id}::${paper.id}::${question.number}::${paperIndex}`,
        category,
        exam,
        paper,
        question: question as DeThiQuestion & { correctIndex: number },
        paperIndex,
      };
      sets[category].push(item);
    });
  });
  return sets;
}

function renderEmphasizedText(text: string, terms: Array<string | undefined>) {
  const matches = terms
    .filter((term): term is string => !!term?.trim())
    .map((term) => ({ term, index: text.indexOf(term) }))
    .filter((match) => match.index >= 0)
    .sort((a, b) => a.index - b.index || b.term.length - a.term.length);
  const match = matches[0];
  if (!match) return text;
  return (
    <>
      {text.slice(0, match.index)}
      <u className="decoration-2 underline-offset-4">{match.term}</u>
      {text.slice(match.index + match.term.length)}
    </>
  );
}

function renderFuriganaText(
  text: string,
  segments: ReadingBodySegment[] | undefined,
  visible: boolean,
  terms: Array<string | undefined> = [],
  range?: { start: number; end: number } | { start: number; end: number }[],
) {
  function renderRange(value: string, offset: number) {
    const ranges = (Array.isArray(range) ? range : range ? [range] : [])
      .map(({ start, end }) => ({ start: Math.max(0, start - offset), end: Math.min(value.length, end - offset) }))
      .filter(({ start, end }) => end > start)
      .sort((left, right) => left.start - right.start);
    if (!ranges.length) return renderEmphasizedText(value, terms);
    const nodes: ReactNode[] = [];
    let cursor = 0;
    for (const current of ranges) {
      if (current.start < cursor) continue;
      if (current.start > cursor) nodes.push(value.slice(cursor, current.start));
      nodes.push(<u key={`underline-${offset}-${current.start}`} className="decoration-2 underline-offset-4">{value.slice(current.start, current.end)}</u>);
      cursor = current.end;
    }
    if (cursor < value.length) nodes.push(value.slice(cursor));
    return nodes;
  }

  const alignedSegments = alignTextSegmentsToLineBreaks(segments, text);
  if (!visible || !alignedSegments?.length) return renderRange(text, 0);

  let offset = 0;
  return alignedSegments.map((segment, index) => {
    const content = renderRange(segment.text, offset);
    offset += segment.text.length;
    return (
      <span key={index}>
        {segment.furigana ? <ruby>{content}<rt className="text-[10px] font-normal text-neutral-400">{segment.furigana}</rt></ruby> : content}
      </span>
    );
  });
}

function statusLabel(status: JlptQuestionPracticeStatus | undefined): string {
  if (status === "correct") return "Đã làm đúng";
  if (status === "wrong") return "Cần ôn lại";
  return "Chưa làm";
}

export function JlptQuestionStudyScreen({
  bank,
  targetId,
  onBack,
  onBackLabel = "Menu",
  onCurrentItemChange,
}: {
  bank?: StudyBank;
  targetId?: string;
  onBack?: () => void;
  onBackLabel?: string;
  onCurrentItemChange?: (id: string | undefined) => void;
} = {}) {
  const config = bank ? BANK_CONFIG[bank] : undefined;
  const isBank = config !== undefined;
  const isBunpoBank = bank === "n3-bunpo";
  const isReadingBank = bank === "n3-reading";
  const isListeningBank = bank === "n3-listening";
  const bankCategory = config?.category ?? "goi";
  const catalog = useMemo(() => {
    const sourceRank = (source: string) => {
      const index = SOURCE_ORDER.indexOf(source);
      return index < 0 ? SOURCE_ORDER.length : index;
    };
    const exams = isBank
      ? [...ALL_EXAMS, ...(bank === "n3-goi" ? [N3_PREDICTION_EXAM] : [])]
      : [...ALL_EXAMS];
    return exams
      .filter((exam) => !isBank || (exam.level === "N3" && SOURCE_ORDER.includes(exam.source)))
      .sort((a, b) => sourceRank(a.source) - sourceRank(b.source) || (a.source === "de-n3"
        ? a.id.localeCompare(b.id, undefined, { numeric: true })
        : b.id.localeCompare(a.id)))
      .map((exam) => buildExamQuestionSets(exam, config?.category));
  }, [bank, config, isBank]);
  const initialItem = targetId
    ? catalog.flatMap((set) => [...set.goi, ...set.grammar]).find((item) => item.key === targetId)
    : undefined;
  const initialSource = initialItem?.exam.source ?? SOURCE_ORDER.find((source) => catalog.some((set) =>
    set.exam.source === source && (isBank ? set[bankCategory].length > 0 : set.goi.length + set.grammar.length > 0),
  )) ?? "cac-nam";
  const initialCategory = initialItem?.category ?? bankCategory;
  const initialExam = isBank ? ALL_TERMS : initialItem?.exam.id ?? catalog.find((set) => set.exam.source === initialSource && set[initialCategory].length > 0)?.exam.id ?? "";
  const [source, setSource] = useState(initialSource);
  const [category, setCategory] = useState<QuestionCategory>(initialCategory);
  const [examId, setExamId] = useState(initialExam);
  const [bankExamIds, setBankExamIds] = useState<string[]>([ALL_TERMS]);
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(initialItem?.key ?? null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [bankTypes, setBankTypes] = useState<string[]>(["all"]);
  const [page, setPage] = useState(0);
  const [bankSession, setBankSession] = useState<PracticeQuestion[]>([]);
  const [roundAnswers, setRoundAnswers] = useState<JlptQuestionPracticeProgress | null>(null);
  const [optionOrders, setOptionOrders] = useState<Record<string, number[]>>({});
  const [sessionSize, setSessionSize] = useState<SessionSize>(20);
  const [reviewSize, setReviewSize] = useState<SessionSize>(20);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [requireAnswer, setRequireAnswer] = useState(true);
  const [autoNextOnCorrect, setAutoNextOnCorrect] = useState(false);
  const [progress, setProgress] = useState<JlptQuestionPracticeProgress | null>(null);
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [selectionRestored, setSelectionRestored] = useState(Boolean(targetId));
  const [savedRound, setSavedRound] = useState<JlptQuestionStudyRound | null>(null);
  const [sessionRestored, setSessionRestored] = useState(!isBank || Boolean(targetId));
  const autoNextTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (autoNextTimerRef.current !== null) window.clearTimeout(autoNextTimerRef.current);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadJlptQuestionPracticeProgress(),
      !isBank ? loadJlptQuestionPracticeSelection() : null,
      isBank && bank && !targetId ? loadJlptQuestionStudyFilters(bank) : null,
      isBank && bank && !targetId ? loadJlptQuestionStudyRound(bank) : null,
    ]).then(([saved, selection, bankFilters, storedRound]) => {
      if (cancelled) return;
      setProgress(saved);
      if (isBank && bank && !targetId && bankFilters) {
        const validSource = bankFilters.source === ALL_SOURCES && bank === "n3-goi"
          ? ALL_SOURCES
          : catalog.some((set) => set.exam.source === bankFilters.source && set[bankCategory].length > 0)
            ? bankFilters.source
            : initialSource;
        const matchingSets = catalog.filter((set) =>
          (validSource === ALL_SOURCES || set.exam.source === validSource) && set[bankCategory].length > 0,
        );
        const savedExamIds = bankFilters.examIds ?? [bankFilters.examId ?? ALL_TERMS];
        const validExamIds = savedExamIds.filter((id) => id === ALL_TERMS || matchingSets.some((set) => set.exam.id === id));
        const restoredExamIds = savedExamIds.includes(ALL_TERMS)
          ? [ALL_TERMS]
          : savedExamIds.length === 0
            ? []
            : validExamIds.length === matchingSets.length && matchingSets.length > 0
              ? [ALL_TERMS]
              : validExamIds.length > 0 ? validExamIds : [ALL_TERMS];
        const availableTypes = config?.types.map((type) => type.value) ?? [];
        const savedTypes = bankFilters.questionTypes ?? [bankFilters.questionType ?? "all"];
        const validTypes = savedTypes.filter((type) => availableTypes.includes(type));
        const restoredTypes = savedTypes.includes("all")
          ? ["all"]
          : savedTypes.length === 0
            ? []
            : validTypes.length === availableTypes.filter((type) => type !== "all").length && validTypes.length > 0
              ? ["all"]
              : validTypes.length > 0 ? validTypes : ["all"];
        setSource(validSource);
        setBankExamIds(restoredExamIds);
        setBankTypes(restoredTypes);
      } else if (!isBank && !targetId && selection) {
        const restoredExam = selection.examId ? catalog.find((set) => set.exam.id === selection.examId) : undefined;
        const restoredCategory = selection.category === "goi" || selection.category === "grammar" ? selection.category : undefined;
        if (restoredExam && restoredCategory && restoredExam.exam.source === selection.source && restoredExam[restoredCategory].length > 0) {
          setSource(restoredExam.exam.source);
          setCategory(restoredCategory);
          setExamId(restoredExam.exam.id);
        }
      }
      if (isBank && bank && !targetId) {
        if (storedRound) {
          const byKey = new Map(catalog.flatMap((set) => set[bankCategory]).map((item) => [item.key, item] as const));
          const validRound = storedRound.version === 1
            && storedRound.questionIds.length > 0
            && storedRound.questionIds.every((id) => byKey.has(id))
            && storedRound.questionIds.includes(storedRound.currentQuestionId);
          const answeredCount = storedRound.questionIds.filter((id) => !!storedRound.answers?.[id]).length;
          if (validRound && answeredCount < storedRound.questionIds.length) setSavedRound(storedRound);
          else void clearJlptQuestionStudyRound(bank).catch(() => undefined);
        }
        setSessionRestored(true);
      }
      setSelectionRestored(true);
    }).catch(() => {
      if (cancelled) return;
      setProgress({});
      setSelectionRestored(true);
      setSessionRestored(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isBank, bank, targetId, catalog, bankCategory, initialSource, config]);

  useEffect(() => {
    if (!selectionRestored || targetId) return;
    if (isBank) {
      if (bank) saveJlptQuestionStudyFilters(bank, { source, questionTypes: bankTypes, examIds: bankExamIds });
      return;
    }
    saveJlptQuestionPracticeSelection({ source, category, examId });
  }, [source, category, examId, bankTypes, bankExamIds, selectionRestored, isBank, bank, targetId]);

  useEffect(() => {
    onCurrentItemChange?.(selectedQuestionId ?? undefined);
  }, [selectedQuestionId, onCurrentItemChange]);

  if (progress === null || !selectionRestored || !sessionRestored) return <LoadingScreen variant="quiz" title="Luyện câu hỏi JLPT" />;

  const registeredSourceOptions = SOURCE_ORDER
    .filter((id) => catalog.some((set) => set.exam.source === id && set[category].length > 0))
    .map((id) => ({ value: id, label: SOURCE_LABELS[id] ?? id }));
  const sourceOptions = isBank ? [...registeredSourceOptions, { value: ALL_SOURCES, label: "Tất cả nguồn" }] : registeredSourceOptions;
  const examsForSource = catalog.filter((set) =>
    (set.exam.source === source || (isBank && source === ALL_SOURCES)) && set[category].length > 0,
  );
  const examOptions = examsForSource.map((set) => ({ value: set.exam.id, label: set.exam.examLabel }));
  const selectedExam = examsForSource.find((set) => set.exam.id === examId) ?? examsForSource[0];
  const selectedBankExams = isBank ? examsForSource.filter((set) => bankExamIds.includes(ALL_TERMS) || bankExamIds.includes(set.exam.id)) : [];
  const allExamsLabel = source === "cac-nam" ? "Tất cả kỳ thi" : "Tất cả đề";
  const questions = isBank
    ? (() => {
      const selected = selectedBankExams
        .flatMap((set) => set[bankCategory])
        .filter((item) => matchesBankType(item.question, bankTypes));
      if (source !== ALL_SOURCES || bank !== "n3-goi") return selected;
      const existingKeys = new Set(selected.filter((item) => item.exam.source !== N3_PREDICTION_SOURCE).map((item) => item.key));
      return selected.filter((item) => item.exam.source !== N3_PREDICTION_SOURCE || !existingKeys.has(item.key));
    })()
    : selectedExam?.[category] ?? [];
  const sessionQuestions = isBank ? bankSession : questions;
  const selectedQuestion = selectedQuestionId ? sessionQuestions.find((item) => item.key === selectedQuestionId) : undefined;

  function persistStudyRound(
    items: PracticeQuestion[],
    currentQuestionId: string,
    answers: JlptQuestionPracticeProgress | null,
    orders: Record<string, number[]>,
    settings: { requireAnswer?: boolean; autoNextOnCorrect?: boolean } = {},
  ): Promise<void> {
    if (!isBank || !bank || answers === null || items.length === 0) return Promise.resolve();
    const questionIds = items.map((item) => item.key);
    const answeredCount = questionIds.filter((id) => !!answers[id]).length;
    if (answeredCount >= questionIds.length) {
      setSavedRound(null);
      return clearJlptQuestionStudyRound(bank).catch(() => undefined);
    }
    const round: JlptQuestionStudyRound = {
      version: 1,
      questionIds,
      currentQuestionId,
      answers,
      optionOrders: orders,
      source,
      questionTypes: bankTypes,
      examIds: bankExamIds,
      sessionSize,
      requireAnswer: settings.requireAnswer ?? requireAnswer,
      autoNextOnCorrect: settings.autoNextOnCorrect ?? autoNextOnCorrect,
      shuffleQuestions,
      shuffleOptions,
      updatedAt: Date.now(),
    };
    setSavedRound(round);
    return saveJlptQuestionStudyRound(bank, round).catch(() => undefined);
  }

  function resumeSavedRound() {
    if (!bank || !savedRound) return;
    const byKey = new Map(catalog.flatMap((set) => set[bankCategory]).map((item) => [item.key, item] as const));
    const items = savedRound.questionIds.map((id) => byKey.get(id)).filter((item): item is PracticeQuestion => !!item);
    if (items.length !== savedRound.questionIds.length || !savedRound.questionIds.includes(savedRound.currentQuestionId)) {
      setSavedRound(null);
      void clearJlptQuestionStudyRound(bank).catch(() => undefined);
      return;
    }
    setSource(savedRound.source);
    setBankTypes(savedRound.questionTypes);
    setBankExamIds(savedRound.examIds);
    setSessionSize(savedRound.sessionSize);
    setRequireAnswer(savedRound.requireAnswer);
    setAutoNextOnCorrect(savedRound.autoNextOnCorrect);
    setShuffleQuestions(savedRound.shuffleQuestions);
    setShuffleOptions(savedRound.shuffleOptions);
    setBankSession(items);
    setRoundAnswers(savedRound.answers);
    setOptionOrders(savedRound.optionOrders);
    setStatusFilter("all");
    setSelectedQuestionId(savedRound.currentQuestionId);
    window.scrollTo(0, 0);
  }

  function openQuestion(item: PracticeQuestion) {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    if (roundAnswers !== null && bankSession.some((candidate) => candidate.key === item.key)) {
      persistStudyRound(bankSession, item.key, roundAnswers, optionOrders);
    }
    setSelectedQuestionId(item.key);
    if (isBank) window.scrollTo(0, 0);
  }

  function backToList() {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    if (selectedQuestionId) persistStudyRound(bankSession, selectedQuestionId, roundAnswers, optionOrders);
    setSelectedQuestionId(null);
    if (isBank) window.scrollTo(0, 0);
  }

  async function chooseAnswer(item: PracticeQuestion, selectedIndex: number) {
    const activeProgress = roundAnswers ?? progress;
    if (!activeProgress || activeProgress[item.key] || savingQuestionId) return;
    setSavingQuestionId(item.key);
    try {
      const attempt = await recordJlptQuestionPracticeAnswer(item.key, selectedIndex, item.question.correctIndex);
      setProgress((current) => ({ ...(current ?? {}), [item.key]: attempt }));
      setRoundAnswers((current) => current === null ? null : { ...current, [item.key]: attempt });
      const updatedRoundAnswers = roundAnswers === null ? null : { ...roundAnswers, [item.key]: attempt };
      if (updatedRoundAnswers !== null) await persistStudyRound(sessionQuestions, item.key, updatedRoundAnswers, optionOrders);
      const currentIndex = sessionQuestions.findIndex((candidate) => candidate.key === item.key);
      let nextItem = sessionQuestions[currentIndex + 1];
      if (isReadingBank) {
        const updatedProgress = { ...activeProgress, [item.key]: attempt };
        const groups = readingGroups(sessionQuestions);
        const currentGroupIndex = groups.findIndex((group) => group.some((candidate) => candidate.key === item.key));
        const currentGroup = groups[currentGroupIndex] ?? [];
        nextItem = currentGroup.find((candidate) => !updatedProgress[candidate.key])
          ?? groups[currentGroupIndex + 1]?.[0];
      }
      if (autoNextOnCorrect && attempt.status === "correct" && nextItem) {
        autoNextTimerRef.current = window.setTimeout(() => {
          autoNextTimerRef.current = null;
          setSelectedQuestionId(nextItem.key);
          if (isBank) window.scrollTo(0, 0);
          if (updatedRoundAnswers !== null) persistStudyRound(sessionQuestions, nextItem.key, updatedRoundAnswers, optionOrders);
        }, 2000);
      }
    } finally {
      setSavingQuestionId(null);
    }
  }

  async function redoQuestion(item: PracticeQuestion) {
    await clearJlptQuestionPracticeAnswer(item.key);
    setProgress((current) => {
      if (!current) return current;
      const { [item.key]: _removed, ...remaining } = current;
      return remaining;
    });
  }

  if (selectedQuestion) {
    const currentIndex = sessionQuestions.findIndex((item) => item.key === selectedQuestion.key);
    const displayedProgress = roundAnswers ?? progress;
    if (isReadingBank || (isBunpoBank && groupNumber(selectedQuestion.question) === 3)) {
      const groupingQuestions = isReadingBank
        ? sessionQuestions
        : sessionQuestions.filter((item) => item.category === "grammar" && groupNumber(item.question) === 3);
      const groups = readingGroups(groupingQuestions);
      const groupIndex = groups.findIndex((group) => group.some((item) => item.key === selectedQuestion.key));
      const group = groups[groupIndex] ?? [selectedQuestion];
      if (isReadingBank || group.length > 1) return (
        <ReadingGroupDetail
          key={group[0].key}
          group={group}
          categoryLabel={isReadingBank ? "Đọc hiểu" : "Bunpo"}
          groupLabel={isReadingBank ? "Bài đọc" : "Đoạn văn"}
          groupIndex={Math.max(groupIndex, 0)}
          groupCount={groups.length || 1}
          selectedKey={selectedQuestion.key}
          progress={displayedProgress}
          optionOrders={optionOrders}
          savingQuestionId={savingQuestionId}
          requireAnswer={roundAnswers !== null && requireAnswer}
          autoNextOnCorrect={autoNextOnCorrect}
          questions={sessionQuestions}
          onBack={backToList}
          onOpen={openQuestion}
          onAnswer={chooseAnswer}
          onAutoNextOnCorrectChange={(enabled) => {
            setAutoNextOnCorrect(enabled);
            if (roundAnswers !== null) persistStudyRound(bankSession, selectedQuestion.key, roundAnswers, optionOrders, { autoNextOnCorrect: enabled });
            if (!enabled && autoNextTimerRef.current !== null) {
              window.clearTimeout(autoNextTimerRef.current);
              autoNextTimerRef.current = null;
            }
          }}
          onRedo={roundAnswers === null ? redoQuestion : undefined}
          previousGroup={groupIndex > 0 ? groups[groupIndex - 1] : undefined}
          nextGroup={groupIndex >= 0 && groupIndex < groups.length - 1 ? groups[groupIndex + 1] : undefined}
        />
      );
    }
    const saved = displayedProgress[selectedQuestion.key];
    const previous = currentIndex > 0 ? sessionQuestions[currentIndex - 1] : undefined;
    const next = sessionQuestions[currentIndex + 1];
    return (
      <QuestionDetail
        item={selectedQuestion}
        isBank={isBank}
        optionOrder={optionOrders[selectedQuestion.key]}
        requireAnswer={roundAnswers !== null && requireAnswer}
        index={currentIndex}
        total={sessionQuestions.length}
        savedIndex={saved?.selectedIndex}
        status={saved?.status}
        saving={savingQuestionId === selectedQuestion.key}
        progress={displayedProgress}
        questions={sessionQuestions}
        onBack={backToList}
        onOpen={openQuestion}
        onAnswer={(index) => chooseAnswer(selectedQuestion, index)}
        autoNextOnCorrect={autoNextOnCorrect}
        onAutoNextOnCorrectChange={(enabled) => {
          setAutoNextOnCorrect(enabled);
          if (roundAnswers !== null) persistStudyRound(bankSession, selectedQuestion.key, roundAnswers, optionOrders, { autoNextOnCorrect: enabled });
          if (!enabled && autoNextTimerRef.current !== null) {
            window.clearTimeout(autoNextTimerRef.current);
            autoNextTimerRef.current = null;
          }
        }}
        onRedo={roundAnswers === null ? () => redoQuestion(selectedQuestion) : undefined}
        previous={previous}
        next={next}
      />
    );
  }

  const answeredCount = questions.filter((item) => !!progress[item.key]).length;
  const correctCount = questions.filter((item) => progress[item.key]?.status === "correct").length;
  const wrongCount = questions.filter((item) => progress[item.key]?.status === "wrong").length;
  const notStartedCount = questions.length - answeredCount;
  const visibleQuestions = questions.filter((item) => {
    const status = progress[item.key]?.status;
    if (statusFilter === "all") return true;
    if (statusFilter === "not-started") return !status;
    return status === statusFilter;
  });
  const currentPage = Math.min(page, Math.max(0, Math.ceil(visibleQuestions.length / BANK_PAGE_SIZE) - 1));
  const offset = isBank ? currentPage * BANK_PAGE_SIZE : 0;
  const listedQuestions = isBank ? visibleQuestions.slice(offset, offset + BANK_PAGE_SIZE) : visibleQuestions;

  function startRound(pool: PracticeQuestion[], size: SessionSize, review = false) {
    let items: PracticeQuestion[];
    if (isReadingBank) {
      const groups = readingGroups(pool).filter((group) => !review || group.some((item) => progress?.[item.key]?.status !== "correct"));
      items = [];
      for (const group of shuffleQuestions ? shuffled(groups) : groups) {
        if (size !== "all" && items.length >= size) break;
        items.push(...group);
      }
    } else {
      const ordered = shuffleQuestions ? shuffled(pool) : pool;
      items = size === "all" ? ordered : ordered.slice(0, size);
    }
    if (!items.length) return;
    setRoundAnswers({});
    const nextOptionOrders = shuffleOptions && !isListeningBank
      ? Object.fromEntries(items
        .filter((item) => !isBunpoBank || groupNumber(item.question) !== 2)
        .map((item) => [item.key, shuffled(item.question.options.map((_, index) => index))]))
      : {};
    setOptionOrders(nextOptionOrders);
    setBankSession(items);
    setSelectedQuestionId(items[0].key);
    if (isBank) window.scrollTo(0, 0);
    persistStudyRound(items, items[0].key, {}, nextOptionOrders);
  }

  function openBankReview(item: PracticeQuestion) {
    setRoundAnswers(null);
    setOptionOrders({});
    setBankSession(isReadingBank
      ? readingGroups(questions).find((group) => group.includes(item)) ?? [item]
      : visibleQuestions);
    openQuestion(item, false);
  }

  function toggleStatus(value: Exclude<StatusFilter, "all">) {
    setPage(0);
    setStatusFilter(statusFilter === value ? "all" : value);
  }

  function changeCategory(nextCategory: QuestionCategory) {
    const nextExams = catalog.filter((set) => set.exam.source === source && set[nextCategory].length > 0);
    setCategory(nextCategory);
    if (!nextExams.some((set) => set.exam.id === examId)) setExamId(nextExams[0]?.exam.id ?? "");
    setSelectedQuestionId(null);
    setStatusFilter("all");
  }

  function changeSource(nextSource: string) {
    const nextExam = isBank ? undefined : catalog.find((set) => set.exam.source === nextSource && set[category].length > 0);
    setSource(nextSource);
    if (isBank) setBankExamIds([ALL_TERMS]);
    else setExamId(nextExam?.exam.id ?? "");
    setSelectedQuestionId(null);
    setPage(0);
    setStatusFilter("all");
  }

  function changeExam(nextExamId: string) {
    setExamId(nextExamId);
    setSelectedQuestionId(null);
    setPage(0);
    setStatusFilter("all");
  }

  function changeBankExamIds(nextExamIds: string[]) {
    setBankExamIds(nextExamIds);
    setSelectedQuestionId(null);
    setPage(0);
    setStatusFilter("all");
  }

  function changeBankTypes(nextTypes: string[]) {
    setBankTypes(nextTypes);
    setSelectedQuestionId(null);
    setPage(0);
    setStatusFilter("all");
  }

  return (
    <div className="mx-auto max-w-6xl px-2.5 py-2 md:px-8 md:py-6">
      {onBack ? (
        <button onClick={onBack} className="mb-2 flex items-center gap-1 text-sm font-medium text-neutral-500 hover:text-neutral-700">
          <ArrowLeft size={15} /> {onBackLabel}
        </button>
      ) : null}
      <PageHeader
        title={config ? `Ôn theo dạng · ${config.title} N3` : "Ôn Goi & Bunpo JLPT"}
        subtitle={config ? `${config.description} · ${selectedBankExams.length} đề · ${questions.length} câu` : `${questions.length} câu${selectedExam ? ` · ${selectedExam.exam.examLabel}` : ""}`}
        icon={{ img: "icon-jlpt.png", bg: "#eff6ff" }}
      />

      {!isBank ? <div className="mt-4 grid grid-cols-2 gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-1 sm:max-w-xl">
        <button
          type="button"
          onClick={() => changeCategory("goi")}
          aria-pressed={category === "goi"}
          className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${category === "goi" ? "bg-white text-rose-700 shadow-sm" : "text-neutral-500 hover:text-neutral-800"}`}
        >
          Goi - Kanji & Tango
        </button>
        <button
          type="button"
          onClick={() => changeCategory("grammar")}
          aria-pressed={category === "grammar"}
          className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${category === "grammar" ? "bg-white text-rose-700 shadow-sm" : "text-neutral-500 hover:text-neutral-800"}`}
        >
          Bunpo
        </button>
      </div> : null}

      <div className={`mt-3 grid gap-3 sm:grid-cols-2 ${isBank ? "lg:grid-cols-3" : ""}`}>
        <div>
          <div className="text-xs font-semibold text-neutral-500">Nguồn đề</div>
          <Select items={sourceOptions} value={source} onValueChange={(value) => value !== null && changeSource(value)}>
            <SelectTrigger aria-label="Nguồn đề ôn JLPT" className="mt-1.5 h-11 w-full rounded-xl px-3 text-left font-medium shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sourceOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {config ? (
          <MultiSelectFilter
            label="Dạng câu hỏi"
            allValue="all"
            allLabel="Tất cả dạng"
            pluralLabel="dạng"
            options={config.types.filter((type) => type.value !== "all")}
            value={bankTypes}
            onChange={changeBankTypes}
          />
        ) : null}
        <div>
          {isBank ? (
            <MultiSelectFilter
              label={source === "cac-nam" ? "Kỳ thi" : "Bộ đề"}
              allValue={ALL_TERMS}
              allLabel={allExamsLabel}
              pluralLabel={source === "cac-nam" ? "kỳ thi" : "bộ đề"}
              options={examOptions}
              value={bankExamIds}
              onChange={changeBankExamIds}
            />
          ) : (
            <>
              <div className="text-xs font-semibold text-neutral-500">Kỳ thi / bộ đề</div>
              <Select items={examOptions} value={selectedExam?.exam.id ?? ""} onValueChange={(value) => value !== null && changeExam(value)}>
                <SelectTrigger aria-label="Chọn kỳ thi hoặc bộ đề JLPT" className="mt-1.5 h-11 w-full rounded-xl px-3 text-left font-medium shadow-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {examsForSource.map((set) => <SelectItem key={set.exam.id} value={set.exam.id}>{set.exam.examLabel}</SelectItem>)}
                </SelectContent>
              </Select>
            </>
          )}
        </div>
      </div>
      {!isBank ? <p className="mt-1 text-xs text-neutral-400">Hai lựa chọn này chỉ lọc danh sách ôn Goi và Bunpo bên dưới.</p> : null}

      {isBank ? (
        <JlptSessionSetup
          total={questions.length}
          correct={correctCount}
          resume={savedRound ? {
            answered: savedRound.questionIds.filter((id) => !!savedRound.answers[id]).length,
            total: savedRound.questionIds.length,
            current: Math.max(0, savedRound.questionIds.indexOf(savedRound.currentQuestionId)) + 1,
          } : undefined}
          size={sessionSize}
          reviewSize={reviewSize}
          shuffleQuestions={shuffleQuestions}
          shuffleOptions={shuffleOptions}
          shuffleOptionsNote={isBunpoBank ? "Giữ thứ tự gốc ở câu sắp xếp ★." : undefined}
          keepReadingGroups={isReadingBank}
          preserveOptionOrder={isListeningBank}
          requireAnswer={requireAnswer}
          onSizeChange={setSessionSize}
          onReviewSizeChange={setReviewSize}
          onShuffleQuestionsChange={setShuffleQuestions}
          onShuffleOptionsChange={setShuffleOptions}
          onRequireAnswerChange={setRequireAnswer}
          onResume={resumeSavedRound}
          onStart={() => startRound(questions, sessionSize)}
          onStartReview={() => startRound(isReadingBank ? questions : questions.filter((item) => progress[item.key]?.status !== "correct"), reviewSize, true)}
        />
      ) : null}

      {isBank ? <h2 className="mt-6 text-base font-bold text-neutral-800">Danh sách câu hỏi</h2> : null}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <StatCard label="Đã làm đúng" value={correctCount} tone="emerald" active={statusFilter === "correct"} onClick={() => toggleStatus("correct")} />
        <StatCard label="Cần ôn lại" value={wrongCount} tone="rose" active={statusFilter === "wrong"} onClick={() => toggleStatus("wrong")} />
        <StatCard label="Chưa làm" value={notStartedCount} active={statusFilter === "not-started"} onClick={() => toggleStatus("not-started")} />
      </div>
      <p className="mt-2 text-right text-xs text-neutral-400">Đã lưu {answeredCount}/{questions.length} câu · bấm “Làm lại” để xoá kết quả từng câu</p>
      {visibleQuestions.length ? (
        <div className="mt-3 flex flex-col gap-2">
          {listedQuestions.map((item, index) => {
            const attempt = progress[item.key];
            const borderClass = attempt?.status === "correct" ? "border-l-emerald-400" : attempt?.status === "wrong" ? "border-l-rose-400" : "border-l-neutral-200";
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => isBank ? openBankReview(item) : openQuestion(item)}
                className={`flex items-center gap-3 rounded-2xl border border-l-4 border-neutral-200 bg-white px-4 py-3 text-left transition-colors hover:border-rose-200 hover:bg-rose-50/30 ${borderClass}`}
              >
                <span className="w-9 shrink-0 text-xs font-semibold text-neutral-400">{String(offset + index + 1).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-neutral-800">{item.question.question || `Câu ${item.question.number}`}</span>
                  <span className="mt-0.5 block text-xs text-neutral-500">Câu gốc {item.question.number} · {item.question.problemGroup} · {isBank ? item.exam.examLabel : item.exam.level}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${attempt?.status === "correct" ? "bg-emerald-50 text-emerald-700" : attempt?.status === "wrong" ? "bg-rose-50 text-rose-700" : "bg-neutral-100 text-neutral-400"}`}>
                  {statusLabel(attempt?.status)}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="mt-4 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-500">Không có câu hỏi phù hợp với bộ lọc.</p>
      )}
      {isBank && visibleQuestions.length > BANK_PAGE_SIZE ? (
        <div className="mt-4 flex items-center justify-between gap-2 text-sm text-neutral-600">
          <button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)} className="rounded-xl border border-neutral-200 px-3 py-2 font-semibold disabled:opacity-40">Trang trước</button>
          <span>{offset + 1}–{offset + listedQuestions.length} / {visibleQuestions.length}</span>
          <button type="button" disabled={offset + listedQuestions.length >= visibleQuestions.length} onClick={() => setPage(currentPage + 1)} className="rounded-xl border border-neutral-200 px-3 py-2 font-semibold disabled:opacity-40">Trang sau</button>
        </div>
      ) : null}
    </div>
  );
}

function ReadingGroupDetail({
  group,
  categoryLabel,
  groupLabel,
  groupIndex,
  groupCount,
  selectedKey,
  progress,
  optionOrders,
  savingQuestionId,
  requireAnswer,
  autoNextOnCorrect,
  questions,
  onBack,
  onOpen,
  onAnswer,
  onAutoNextOnCorrectChange,
  onRedo,
  previousGroup,
  nextGroup,
}: {
  group: PracticeQuestion[];
  categoryLabel: string;
  groupLabel: string;
  groupIndex: number;
  groupCount: number;
  selectedKey: string;
  progress: JlptQuestionPracticeProgress;
  optionOrders: Record<string, number[]>;
  savingQuestionId: string | null;
  requireAnswer: boolean;
  autoNextOnCorrect: boolean;
  questions: PracticeQuestion[];
  onBack: () => void;
  onOpen: (item: PracticeQuestion) => void;
  onAnswer: (item: PracticeQuestion, index: number) => void;
  onAutoNextOnCorrectChange: (enabled: boolean) => void;
  onRedo?: (item: PracticeQuestion) => void;
  previousGroup?: PracticeQuestion[];
  nextGroup?: PracticeQuestion[];
}) {
  const [showFurigana, setShowFurigana] = useState(false);
  const [showPassageTranslation, setShowPassageTranslation] = useState(false);
  const [visibleQuestionTranslations, setVisibleQuestionTranslations] = useState<Record<string, boolean>>({});
  const first = group[0];
  const passage = findStudyPassage(first);
  const sourcePassage = first.category === "reading" ? resolvePassage(first.paper, first.paperIndex) : null;
  const leisureEntry = sourcePassage
    ? JLPT_LEISURE_BY_ID.get(jlptReadingPassageId(first.exam, first.paper, first.question.problemGroup, sourcePassage))
    : undefined;
  const illustration = leisureEntry?.scenes[0];
  const start = questions.findIndex((item) => item.key === first.key);
  const end = start + group.length;
  const firstUnanswered = requireAnswer ? questions.findIndex((item) => !progress[item.key]) : -1;
  const answeredCount = questions.filter((item) => !!progress[item.key]).length;
  const hasPassageFurigana = !!passage?.furigana?.length && !findMarkdownPipeTables(passage.text).length;
  const hasQuestionFurigana = group.some((item) => !!item.question.questionFurigana?.length || !!item.question.optionsFurigana?.some((segments) => segments?.length));
  const passageRanges = passage ? readingPassageUnderlineRanges(group.map((item) => item.question), passage.text) : [];
  // Some N3 passages use single newlines around headings, paragraphs and notes.
  const displayParagraphs = passage ? splitPassageParagraphs(passage.text, {
    useSourceLinesWhenUnsplit: first.category === "reading" && [5, 6].includes(groupNumber(first.question)),
  }) : [];
  const passageBody = showFurigana && passage
    ? alignTextSegmentsToLineBreaks(passage.furigana, passage.text)
    : undefined;
  const paletteItems = questions.map((item, index) => ({
    id: `${item.question.number}-${index}`,
    status: item.key === selectedKey ? "current" as const : progress[item.key]?.status ?? "unanswered" as const,
    title: `${item.exam.examLabel} · Câu gốc ${item.question.number}`,
  }));
  const groupFullyAnswered = group.every((item) => !!progress[item.key]);

  return (
    <div className="mx-auto max-w-6xl px-2.5 py-2 md:px-8 md:py-6">
      <button onClick={onBack} disabled={savingQuestionId !== null} className="flex items-center gap-1 text-sm font-medium text-neutral-500 hover:text-neutral-700 disabled:opacity-40">
        <ArrowLeft size={15} /> Danh sách câu hỏi
      </button>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-600">{first.exam.level}</span>
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-600">{first.exam.examLabel}</span>
        <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">{categoryLabel}</span>
      </div>
      <h1 className="mt-2 text-lg font-bold text-neutral-800">
        {groupLabel} {groupIndex + 1}/{groupCount} · Câu {first.question.number}{group.length > 1 ? `–${group[group.length - 1].question.number}` : ""} · {first.question.problemGroup}
      </h1>
      <QuestionPalette
        summary={`Câu ${start + 1}${group.length > 1 ? `–${end}` : ""}/${questions.length} · đã làm ${answeredCount}`}
        onJump={(position) => {
          if (savingQuestionId !== null || (firstUnanswered >= 0 && position > firstUnanswered)) return;
          const target = questions[position];
          if (target) onOpen(target);
        }}
        items={paletteItems}
      />

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {hasPassageFurigana || hasQuestionFurigana ? (
          <button
            type="button"
            aria-pressed={showFurigana}
            onClick={() => setShowFurigana((value) => !value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${showFurigana ? "bg-rose-50 text-rose-700" : "bg-neutral-100 text-neutral-500"}`}
          >
            <BookOpenText size={13} /> {showFurigana ? "Ẩn furigana" : "Hiện furigana"}
          </button>
        ) : null}
        {passage?.translation?.trim() ? (
          <button
            type="button"
            aria-pressed={showPassageTranslation}
            onClick={() => setShowPassageTranslation((value) => !value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${showPassageTranslation ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-500"}`}
          >
            <Languages size={13} /> {showPassageTranslation ? "Ẩn dịch đoạn văn" : "Xem dịch đoạn văn"}
          </button>
        ) : null}
      </div>

      {passage ? (
        <Card className="mt-3 gap-0 rounded-2xl border-neutral-200 p-3 ring-0 sm:p-5">
          <div className="mb-2 text-xs font-semibold text-neutral-500">Đoạn văn · dùng chung cho {group.length} câu hỏi</div>
          {leisureEntry ? (
            <a
              href={`${import.meta.env.BASE_URL}aiStories/${encodeURIComponent(leisureEntry.passageId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-3 flex w-fit max-w-full items-center gap-3 rounded-xl border border-neutral-200 p-1.5 pr-3 text-sm text-neutral-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-rose-600"
            >
              {illustration ? (
                <img
                  src={`${import.meta.env.BASE_URL}${illustration.path}`}
                  alt={illustration.alt}
                  loading="lazy"
                  decoding="async"
                  className="h-14 w-24 shrink-0 rounded-lg object-cover"
                />
              ) : null}
              <span className="min-w-0">
                <span className="block font-semibold">Đọc bản minh họa</span>
                <span className="block text-xs text-neutral-500">Mở Thư viện đọc trong tab mới</span>
              </span>
              <ExternalLink size={14} className="shrink-0" aria-hidden="true" />
            </a>
          ) : null}
          <div lang="ja" className="min-w-0 space-y-4 overflow-x-auto text-sm leading-relaxed text-neutral-800 sm:text-base">
            {findMarkdownPipeTables(passage.text).length
              ? <MarkdownTableText text={passage.text} />
              : displayParagraphs.map(({ text, start, end }) => (
                <p key={start} className="whitespace-pre-line">
                  {renderFuriganaText(
                    text,
                    passageBody ? sliceReadingBody(passageBody, start, end) : undefined,
                    showFurigana,
                    [],
                    passageRanges.map((range) => ({ start: range.start - start, end: range.end - start })),
                  )}
                </p>
              ))}
          </div>
          {showPassageTranslation && passage.translation ? (
            <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-900 sm:p-4">
              <p className="mb-1 text-xs font-bold uppercase tracking-wide text-amber-700">Bản dịch đoạn văn</p>
              <div className="overflow-x-auto"><MarkdownTableText text={passage.translation} /></div>
            </div>
          ) : null}
          {!passage.translation?.trim() ? (
            <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-500">Bài đọc này chưa có bản dịch đoạn văn trong dữ liệu.</p>
          ) : null}
        </Card>
      ) : null}

      <div className="mt-3 flex flex-col gap-3">
        {group.map((item) => {
          const question = item.question;
          const saved = progress[item.key];
          const answered = saved !== undefined;
          const saving = savingQuestionId === item.key;
          const displayedOptions = optionOrders[item.key] ?? question.options.map((_, index) => index);
          const displayedCorrectIndex = displayedOptions.indexOf(question.correctIndex);
          const questionUnderline = readingQuestionUnderline(question.question, question.underline, passage?.text ?? null);
          const showQuestionTranslation = visibleQuestionTranslations[item.key] === true;

          return (
            <Card key={item.key} className="gap-0 rounded-2xl border-neutral-200 p-3 ring-0 sm:p-5">
              <div className="flex flex-col items-start gap-2">
                <div className="flex items-start gap-2">
                  <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 text-xs font-bold text-neutral-600">{question.number}.</span>
                  <div className="whitespace-pre-line text-base font-semibold leading-relaxed text-neutral-800 sm:text-lg">
                    {renderFuriganaText(question.question, question.questionFurigana, showFurigana, [questionUnderline])}
                  </div>
                </div>
                <div className="ml-7 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">{questionTypeLabel(item)}</span>
                  {question.questionVi?.trim() ? (
                    <button
                      type="button"
                      aria-pressed={showQuestionTranslation}
                      onClick={() => setVisibleQuestionTranslations((current) => ({ ...current, [item.key]: !current[item.key] }))}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${showQuestionTranslation ? "border-sky-200 bg-sky-50 text-sky-700" : "border-neutral-200 text-neutral-500 hover:bg-sky-50"}`}
                    ><Languages size={13} /> {showQuestionTranslation ? "Ẩn dịch câu hỏi" : "Xem dịch câu hỏi"}</button>
                  ) : null}
                </div>
              </div>
              {showQuestionTranslation && question.questionVi?.trim() ? (
                <div className="mt-2 ml-7 whitespace-pre-line rounded-lg bg-sky-50 px-3 py-2 text-sm leading-relaxed text-sky-800">{question.questionVi}</div>
              ) : null}

              <div className={`mt-3 grid gap-1.5 ${question.options.every((option) => option.length <= 14) ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
                {displayedOptions.map((optionIndex, displayIndex) => {
                  const notes = optionNotes(question, optionIndex);
                  const isCorrect = optionIndex === question.correctIndex;
                  const isSelected = optionIndex === saved?.selectedIndex;
                  const optionClass = !answered
                    ? "border-neutral-200 hover:border-rose-200 hover:bg-rose-50/40"
                    : isCorrect
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : isSelected
                        ? "border-rose-300 bg-rose-50 text-rose-800"
                        : "border-neutral-200 opacity-55";
                  return (
                    <button
                      type="button"
                      key={optionIndex}
                      disabled={answered || saving || savingQuestionId !== null}
                      onClick={() => onAnswer(item, optionIndex)}
                      className={`min-h-10 rounded-xl border px-2.5 py-2 text-left text-sm font-medium text-neutral-800 transition-colors disabled:cursor-default ${optionClass}`}
                    >
                      <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full border border-current/20 text-xs text-neutral-400">{displayIndex + 1}</span>
                      {renderFuriganaText(question.options[optionIndex] ?? "", question.optionsFurigana?.[optionIndex] ?? undefined, showFurigana, [...(question.underlineForms ?? []), question.underline])}
                      {answered && (notes.meaning || notes.explanation) ? (
                        <span className="mt-1 hidden space-y-1 pl-8 text-xs font-normal text-neutral-500 sm:block">
                          {notes.meaning ? <span className="block"><strong className="font-semibold">Nghĩa: </strong>{notes.meaning}</span> : null}
                          {notes.explanation ? <span className="block"><strong className="font-semibold">Giải thích: </strong>{notes.explanation}</span> : null}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {answered ? (
                <div className={`mt-3 rounded-xl border p-3 text-sm sm:p-4 ${saved.status === "correct" ? "border-emerald-100 bg-emerald-50/50" : "border-rose-100 bg-rose-50/50"}`}>
                  <p className={`font-bold ${saved.status === "correct" ? "text-emerald-700" : "text-rose-700"}`}>
                    {saved.status === "correct" ? "Bạn trả lời đúng" : "Bạn trả lời chưa đúng"} · đáp án {displayedCorrectIndex + 1}
                  </p>
                  <QuestionExplanationBlock
                    explanation={question.explanation}
                    showMissing={!question.optionExplanations?.some((text) => text?.trim())}
                    className="mt-3 border-t border-neutral-200/70 pt-3"
                  />
                  {question.optionsVi?.some((text) => text?.trim()) || question.optionExplanations?.some((text) => text?.trim()) ? (
                    <details className="mt-2 border-t border-neutral-200/70 pt-2 text-sm text-neutral-700 sm:hidden">
                      <summary className="cursor-pointer font-semibold">Giải thích từng lựa chọn</summary>
                      <div className="mt-2 space-y-1.5">
                        {displayedOptions.map((optionIndex, displayIndex) => {
                          const notes = optionNotes(question, optionIndex);
                          const isCorrect = optionIndex === question.correctIndex;
                          return (
                            <div key={optionIndex} className={`border-l-2 pl-2.5 ${isCorrect ? "border-emerald-400" : "border-neutral-200"}`}>
                              <p className="font-semibold leading-snug text-neutral-700">
                                <span className="mr-1.5 text-neutral-400">{displayIndex + 1}.</span>
                                {renderFuriganaText(question.options[optionIndex] ?? "", question.optionsFurigana?.[optionIndex] ?? undefined, showFurigana, [...(question.underlineForms ?? []), question.underline])}
                                {isCorrect ? <span className="ml-2 text-xs font-bold text-emerald-700">Đáp án đúng</span> : null}
                              </p>
                              {notes.meaning ? <p className="mt-0.5 text-xs leading-snug text-neutral-500"><strong className="font-semibold">Nghĩa: </strong>{notes.meaning}</p> : null}
                              {notes.explanation ? <p className="mt-0.5 text-xs leading-snug text-neutral-500"><strong className="font-semibold">Giải thích: </strong>{notes.explanation}</p> : null}
                            </div>
                          );
                        })}
                      </div>
                    </details>
                  ) : null}
                  {question.answerSourceNote ? <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs leading-relaxed text-amber-700">{question.answerSourceNote}</p> : null}
                  {onRedo ? <button type="button" onClick={() => onRedo(item)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-rose-700">
                    <RotateCcw size={13} /> Làm lại câu này
                  </button> : null}
                </div>
              ) : saving ? <p className="mt-3 text-sm text-neutral-500">Đang lưu câu trả lời...</p> : null}
            </Card>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <button type="button" disabled={!previousGroup || savingQuestionId !== null} onClick={() => previousGroup && onOpen(previousGroup[0])} className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-600 disabled:opacity-40">
          <ChevronLeft size={16} /> {groupLabel} trước
        </button>
        <span className="hidden text-xs font-medium text-neutral-400 sm:inline">Lưu từng câu riêng</span>
        <button
          type="button"
          disabled={savingQuestionId !== null || (requireAnswer && !groupFullyAnswered)}
          onClick={() => nextGroup ? onOpen(nextGroup[0]) : onBack()}
          className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          {nextGroup ? `${groupLabel} tiếp` : "Về danh sách"} <ChevronRight size={16} />
        </button>
      </div>
      {nextGroup ? (
        <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-600">
          <input
            type="checkbox"
            checked={autoNextOnCorrect}
            onChange={(event) => onAutoNextOnCorrectChange(event.currentTarget.checked)}
            className="mt-0.5 accent-rose-600"
          />
          <span>
            <span className="block font-semibold">Tự chuyển bài khi trả lời đúng</span>
            <span className="block text-xs text-neutral-400">Chuyển bài sau khi bạn trả lời xong nhóm câu hỏi này.</span>
          </span>
        </label>
      ) : null}
    </div>
  );
}

function QuestionDetail({
  item,
  isBank,
  optionOrder,
  requireAnswer,
  index,
  total,
  savedIndex,
  status,
  saving,
  progress,
  questions,
  onBack,
  onOpen,
  onAnswer,
  autoNextOnCorrect,
  onAutoNextOnCorrectChange,
  onRedo,
  previous,
  next,
}: {
  item: PracticeQuestion;
  isBank: boolean;
  optionOrder?: number[];
  requireAnswer: boolean;
  index: number;
  total: number;
  savedIndex?: number;
  status?: JlptQuestionPracticeStatus;
  saving: boolean;
  progress: JlptQuestionPracticeProgress;
  questions: PracticeQuestion[];
  onBack: () => void;
  onOpen: (item: PracticeQuestion) => void;
  onAnswer: (index: number) => void;
  autoNextOnCorrect: boolean;
  onAutoNextOnCorrectChange: (enabled: boolean) => void;
  onRedo?: () => void;
  previous?: PracticeQuestion;
  next?: PracticeQuestion;
}) {
  const [showFurigana, setShowFurigana] = useState(false);
  const [showQuestionTranslation, setShowQuestionTranslation] = useState(false);
  const [showPassageTranslation, setShowPassageTranslation] = useState(false);
  const [showListeningTranslation, setShowListeningTranslation] = useState(false);
  const question = item.question;
  const isReading = item.category === "reading";
  const isListening = item.category === "listening";
  const passage = isReading || (isBank && item.category === "grammar") ? findStudyPassage(item) : null;
  const usageTarget = item.category === "goi" && groupNumber(question) === 5 ? question.question.trim() : undefined;
  const underline = question.underline ?? usageTarget;
  const passageRange = isReading && passage ? readingPassageUnderlineRange(question.question, underline,
    question.passageUnderline, passage.text, question.passageUnderlineOccurrence) : undefined;
  const promptUnderline = isReading ? readingQuestionUnderline(question.question, underline, passage?.text ?? null) : underline;
  const orderingReconstruction = reconstructOrderingQuestion(question);
  const answered = savedIndex !== undefined;
  const locked = answered || saving;
  const hideSpokenChoices = isListening && !answered && groupNumber(question) >= 3;
  const displayedOptions = optionOrder ?? Array.from(
    { length: question.optionsImage ? question.optionCount ?? 0 : question.options.length },
    (_, index) => index,
  );
  const displayedCorrectIndex = displayedOptions.indexOf(question.correctIndex);
  const furiganaVisible = showFurigana;
  const passageHasTable = !!passage && findMarkdownPipeTables(passage.text).length > 0;
  const hasFurigana = !!question.questionFurigana?.some((segment) => segment.furigana)
    || (!passageHasTable && !!passage?.furigana?.some((segment) => segment.furigana))
    || !!question.optionsFurigana?.some((segments) => segments?.some((segment) => segment.furigana))
    || !!question.listeningPromptFurigana?.length;
  const canTranslateQuestion = (item.category === "grammar" || isListening) && !!question.questionVi?.trim();
  const categoryLabel = { goi: "Goi - Kanji & Tango", grammar: "Bunpo", reading: "Đọc hiểu", listening: "Nghe hiểu" }[item.category];
  const firstUnanswered = requireAnswer ? questions.findIndex((candidate) => !progress[candidate.key]) : -1;
  const paletteItems = questions.map((candidate, candidateIndex) => {
    const candidateStatus = progress[candidate.key]?.status;
    const paletteStatus: PaletteStatus = candidate.key === item.key ? "current" : candidateStatus ?? "unanswered";
    return {
      id: `${candidate.question.number}-${candidateIndex}`,
      status: paletteStatus,
      title: isBank ? `${candidate.exam.examLabel} · Câu gốc ${candidate.question.number}` : undefined,
    };
  });

  return (
    <div className="mx-auto max-w-6xl px-2.5 py-2 md:px-8 md:py-6">
      <button onClick={onBack} disabled={saving} className="flex items-center gap-1 text-sm font-medium text-neutral-500 hover:text-neutral-700 disabled:opacity-40">
        <ArrowLeft size={15} /> Danh sách câu hỏi
      </button>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-600">{item.exam.level}</span>
        <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-neutral-600">{item.exam.examLabel}</span>
        <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">{categoryLabel}</span>
      </div>
      <h1 className="mt-2 text-lg font-bold text-neutral-800">Câu {index + 1}/{total} · {question.problemGroup}</h1>
      <QuestionPalette
        summary={`Câu ${index + 1}/${total} · đã làm ${questions.filter((candidate) => !!progress[candidate.key]).length}`}
        onJump={(position) => {
          if (saving || (firstUnanswered >= 0 && position > firstUnanswered)) return;
          const target = questions[position];
          if (target) onOpen(target);
        }}
        items={paletteItems}
      />

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700">
          {questionTypeLabel(item)}
        </span>
        {hasFurigana ? (
          <button
            type="button"
            aria-pressed={showFurigana}
            onClick={() => setShowFurigana((value) => !value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${showFurigana ? "bg-rose-50 text-rose-700" : "bg-neutral-100 text-neutral-500"}`}
          >
            <BookOpenText size={13} /> {showFurigana ? "Ẩn furigana" : "Hiện furigana"}
          </button>
        ) : null}
        {item.category === "grammar" && passage?.translation?.trim() ? (
          <button
            type="button"
            aria-pressed={showPassageTranslation}
            onClick={() => setShowPassageTranslation((value) => !value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${showPassageTranslation ? "bg-amber-50 text-amber-700" : "bg-neutral-100 text-neutral-500"}`}
          ><Languages size={13} /> {showPassageTranslation ? "Ẩn dịch đoạn văn" : "Xem dịch đoạn văn"}</button>
        ) : null}
        {canTranslateQuestion && (!isListening || answered) ? (
          <button
            type="button"
            aria-pressed={showQuestionTranslation}
            onClick={() => setShowQuestionTranslation((value) => !value)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${showQuestionTranslation ? "bg-sky-50 text-sky-700" : "bg-neutral-100 text-neutral-500"}`}
          ><Languages size={13} /> {showQuestionTranslation ? "Ẩn dịch câu hỏi" : "Xem dịch câu hỏi"}</button>
        ) : null}
      </div>

      <Card className="mt-3 gap-0 rounded-2xl border-neutral-200 p-3 ring-0 sm:p-6">
        {passage ? (
          <details open key={passage.text} className="mb-4 min-w-0 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-700 sm:p-4">
            <summary className="cursor-pointer font-semibold">Đoạn văn</summary>
            <div lang="ja" className="mt-2 overflow-x-auto whitespace-pre-line leading-relaxed">
              {passageHasTable ? <MarkdownTableText text={passage.text} /> : renderFuriganaText(
                passage.text, passage.furigana, furiganaVisible,
                isReading ? [] : [`（${question.number}）`, `(${question.number})`], passageRange,
              )}
            </div>
            {item.category === "grammar" && showPassageTranslation && passage.translation ? (
              <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-900">
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-amber-700">Bản dịch đoạn văn</p>
                <div className="whitespace-pre-line">{passage.translation}</div>
              </div>
            ) : null}
          </details>
        ) : null}
        {isListening ? (
          <JlptBankListeningAudio
            key={item.key}
            question={question}
            paper={item.paper}
            showFurigana={furiganaVisible}
            showTranslation={showListeningTranslation}
            canShowTranslation={answered}
            onToggleTranslation={() => setShowListeningTranslation((value) => !value)}
          />
        ) : null}
        <div className="flex items-start gap-2">
          <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 text-xs font-bold text-neutral-600">{question.number}.</span>
          <div className="whitespace-pre-line text-base font-semibold leading-relaxed text-neutral-800 sm:text-lg">
            {isListening && !answered ? "Nghe rồi chọn đáp án" : renderFuriganaText(question.question, question.questionFurigana, furiganaVisible, [promptUnderline])}
          </div>
        </div>
        {showQuestionTranslation && question.questionVi?.trim() ? (
          <div className="mt-2 ml-7 whitespace-pre-line rounded-lg bg-sky-50 px-3 py-2 text-sm leading-relaxed text-sky-800">{question.questionVi}</div>
        ) : null}

        <div className={`mt-4 grid gap-1.5 ${question.options.every((option) => option.length <= 14) ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2"}`}>
          {displayedOptions.map((optionIndex, displayIndex) => {
            const rawOption = question.options[optionIndex] ?? "";
            const option = hideSpokenChoices || (isListening && rawOption.trim() === String(optionIndex + 1)) ? "" : rawOption;
            const isCorrect = optionIndex === question.correctIndex;
            const isSelected = optionIndex === savedIndex;
            const optionClass = !answered
              ? "border-neutral-200 hover:border-rose-200 hover:bg-rose-50/40"
              : isCorrect
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : isSelected
                  ? "border-rose-300 bg-rose-50 text-rose-800"
                  : "border-neutral-200 opacity-55";
            return (
              <button
                type="button"
                key={optionIndex}
                disabled={locked}
                onClick={() => onAnswer(optionIndex)}
                className={`min-h-10 rounded-xl border px-2.5 py-2 text-left text-sm font-medium text-neutral-800 transition-colors disabled:cursor-default ${optionClass}`}
              >
                <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full border border-current/20 text-xs text-neutral-400">{displayIndex + 1}</span>
                {renderFuriganaText(option, question.optionsFurigana?.[optionIndex] ?? undefined, furiganaVisible, [...(question.underlineForms ?? []), underline])}
                {answered && (question.optionsVi?.[optionIndex] || question.optionExplanations?.[optionIndex]) ? (
                  <span className="mt-1 hidden space-y-1 pl-8 text-xs font-normal text-neutral-500 sm:block">
                    {question.optionsVi?.[optionIndex] ? <span className="block"><strong className="font-semibold">Nghĩa: </strong>{question.optionsVi[optionIndex]}</span> : null}
                    {question.optionExplanations?.[optionIndex] ? <span className="block"><strong className="font-semibold">Giải thích: </strong>{question.optionExplanations[optionIndex]}</span> : null}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {answered ? (
          <div className={`mt-3 rounded-xl border p-3 text-sm sm:p-4 ${status === "correct" ? "border-emerald-100 bg-emerald-50/50" : "border-rose-100 bg-rose-50/50"}`}>
            <p className={`font-bold ${status === "correct" ? "text-emerald-700" : "text-rose-700"}`}>
              {status === "correct" ? "Bạn trả lời đúng" : "Bạn trả lời chưa đúng"} · đáp án {displayedCorrectIndex + 1}
            </p>
            {orderingReconstruction ? (
              <div className="mt-3">
                <p className="font-semibold text-neutral-700">
                  Thứ tự ghép: {orderingReconstruction.order.map((optionIndex) => optionIndex + 1).join(" → ")} · ★ là phương án {question.correctIndex + 1}
                </p>
                <p className="mt-1 leading-relaxed text-neutral-700">
                  <span className="font-semibold">Câu hoàn chỉnh: </span>{orderingReconstruction.sentence}
                </p>
                {question.orderingSentenceVi ? <p className="mt-1 leading-relaxed text-neutral-500"><span className="font-semibold not-italic">Dịch: </span>{question.orderingSentenceVi}</p> : null}
              </div>
            ) : null}
            <QuestionExplanationBlock
              explanation={question.explanation}
              showMissing={!orderingReconstruction && !question.optionExplanations?.some((text) => text?.trim())}
              className="mt-3 border-t border-neutral-200/70 pt-3"
            />
            {question.optionsVi?.some((text) => text?.trim()) || question.optionExplanations?.some((text) => text?.trim()) ? (
              <details className="mt-2 border-t border-neutral-200/70 pt-2 text-sm text-neutral-700 sm:hidden">
                <summary className="cursor-pointer font-semibold">Giải thích từng lựa chọn</summary>
                <div className="mt-2 space-y-1.5">
                  {displayedOptions.map((optionIndex, displayIndex) => {
                    const optionText = question.options[optionIndex] ?? "";
                    const isCorrect = optionIndex === question.correctIndex;
                    return (
                      <div key={optionIndex} className={`border-l-2 pl-2.5 ${isCorrect ? "border-emerald-400" : "border-neutral-200"}`}>
                        <p className="font-semibold leading-snug text-neutral-700">
                          <span className="mr-1.5 text-neutral-400">{displayIndex + 1}.</span>
                          {renderFuriganaText(optionText, question.optionsFurigana?.[optionIndex] ?? undefined, furiganaVisible, [...(question.underlineForms ?? []), underline])}
                          {isCorrect ? <span className="ml-2 text-xs font-bold text-emerald-700">Đáp án đúng</span> : null}
                        </p>
                        {question.optionsVi?.[optionIndex] ? <p className="mt-0.5 text-xs leading-snug text-neutral-500"><strong className="font-semibold">Nghĩa: </strong>{question.optionsVi[optionIndex]}</p> : null}
                        {question.optionExplanations?.[optionIndex] ? <p className="mt-0.5 text-xs leading-snug text-neutral-500"><strong className="font-semibold">Giải thích: </strong>{question.optionExplanations[optionIndex]}</p> : null}
                      </div>
                    );
                  })}
                </div>
              </details>
            ) : null}
            {question.answerSourceNote ? <p className="mt-3 rounded-lg bg-amber-50 p-2 text-xs leading-relaxed text-amber-700">{question.answerSourceNote}</p> : null}
            {onRedo ? <button type="button" onClick={onRedo} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-rose-700">
              <RotateCcw size={13} /> Làm lại câu này
            </button> : null}
          </div>
        ) : saving ? <p className="mt-4 text-sm text-neutral-500">Đang lưu câu trả lời...</p> : null}
      </Card>
      {isListening && answered ? <JlptBankListeningReview key={item.key} question={question} /> : null}

      <div className="mt-4 flex items-center justify-between gap-3">
        <button type="button" disabled={!previous || saving} onClick={() => previous && onOpen(previous)} className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2 text-sm font-semibold text-neutral-600 disabled:opacity-40">
          <ChevronLeft size={16} /> Câu trước
        </button>
        <span className="hidden text-xs font-medium text-neutral-400 sm:inline">Lưu từng câu riêng</span>
        <button type="button" disabled={saving || (requireAnswer && !answered) || (!next && !isBank)} onClick={() => next ? onOpen(next) : onBack()} className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
          {isBank && !next ? "Về danh sách" : "Câu sau"} <ChevronRight size={16} />
        </button>
      </div>
      {next ? (
        <label className="mt-3 flex cursor-pointer items-start gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-600">
          <input
            type="checkbox"
            checked={autoNextOnCorrect}
            onChange={(event) => onAutoNextOnCorrectChange(event.currentTarget.checked)}
            className="mt-0.5 accent-rose-600"
          />
          <span>
            <span className="block font-semibold">Tự chuyển câu khi trả lời đúng</span>
            <span className="block text-xs text-neutral-400">Chuyển sau 2 giây để bạn kịp xem giải thích.</span>
          </span>
        </label>
      ) : null}
    </div>
  );
}
