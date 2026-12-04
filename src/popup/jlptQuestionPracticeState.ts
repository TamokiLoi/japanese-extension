import { storageGet, storageSet } from "../platform/storage";
import { recordStudyDay } from "./progressState.ts";

export type JlptQuestionPracticeStatus = "correct" | "wrong";

export interface JlptQuestionPracticeAttempt {
  status: JlptQuestionPracticeStatus;
  selectedIndex: number;
  answeredAt: number;
}

export type JlptQuestionPracticeProgress = Record<string, JlptQuestionPracticeAttempt>;

const STORAGE_KEY = "jlptQuestionPracticeProgress";
let writeQueue: Promise<unknown> = Promise.resolve();

function updateProgress(update: (progress: JlptQuestionPracticeProgress) => JlptQuestionPracticeProgress): Promise<void> {
  const write = writeQueue.then(async () => {
    const progress = await loadJlptQuestionPracticeProgress();
    await storageSet(STORAGE_KEY, update(progress));
  });
  writeQueue = write.catch(() => undefined);
  return write;
}

export async function loadJlptQuestionPracticeProgress(): Promise<JlptQuestionPracticeProgress> {
  return (await storageGet<JlptQuestionPracticeProgress>(STORAGE_KEY)) ?? {};
}

export async function recordJlptQuestionPracticeAnswer(
  questionId: string,
  selectedIndex: number,
  correctIndex: number,
): Promise<JlptQuestionPracticeAttempt> {
  const attempt: JlptQuestionPracticeAttempt = {
    status: selectedIndex === correctIndex ? "correct" : "wrong",
    selectedIndex,
    answeredAt: Date.now(),
  };
  await updateProgress((progress) => ({ ...progress, [questionId]: attempt }));
  await recordStudyDay();
  return attempt;
}

export interface JlptQuestionPracticeSelection {
  source?: string;
  category?: string;
  examId?: string;
}

const SELECTION_KEY = "jlptQuestionPracticeSelection";

export async function loadJlptQuestionPracticeSelection(): Promise<JlptQuestionPracticeSelection> {
  return (await storageGet<JlptQuestionPracticeSelection>(SELECTION_KEY)) ?? {};
}

export async function saveJlptQuestionPracticeSelection(selection: JlptQuestionPracticeSelection): Promise<void> {
  await storageSet(SELECTION_KEY, selection);
}

export interface JlptQuestionStudyFilters {
  source: string;
  questionType?: string;
  examId?: string;
  questionTypes?: string[];
  examIds?: string[];
}

function studyFiltersKey(bank: string): string {
  return `jlptQuestionStudyFilters:${bank}`;
}

export async function loadJlptQuestionStudyFilters(bank: string): Promise<JlptQuestionStudyFilters | undefined> {
  return storageGet<JlptQuestionStudyFilters>(studyFiltersKey(bank));
}

export async function saveJlptQuestionStudyFilters(bank: string, filters: JlptQuestionStudyFilters): Promise<void> {
  await storageSet(studyFiltersKey(bank), filters);
}

export async function clearJlptQuestionPracticeAnswer(questionId: string): Promise<void> {
  await updateProgress((progress) => {
    const { [questionId]: _removed, ...remaining } = progress;
    return remaining;
  });
}
