import { storageGet, storageRemove, storageSet } from "../platform/storage";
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

export interface JlptQuestionStudyRound {
  version: 1;
  questionIds: string[];
  currentQuestionId: string;
  answers: JlptQuestionPracticeProgress;
  optionOrders: Record<string, number[]>;
  source: string;
  questionTypes: string[];
  examIds: string[];
  sessionSize: number | "all";
  requireAnswer: boolean;
  autoNextOnCorrect: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  updatedAt: number;
}

const studyRoundKey = (bank: string) => `jlptQuestionStudyRound:${bank}`;
let studyRoundWriteQueue: Promise<unknown> = Promise.resolve();

function enqueueStudyRoundWrite(write: () => Promise<void>): Promise<void> {
  const queued = studyRoundWriteQueue.then(write);
  studyRoundWriteQueue = queued.catch(() => undefined);
  return queued;
}

export async function loadJlptQuestionStudyRound(bank: string): Promise<JlptQuestionStudyRound | undefined> {
  return storageGet<JlptQuestionStudyRound>(studyRoundKey(bank));
}

export function saveJlptQuestionStudyRound(bank: string, round: JlptQuestionStudyRound): Promise<void> {
  return enqueueStudyRoundWrite(() => storageSet(studyRoundKey(bank), round));
}

export function clearJlptQuestionStudyRound(bank: string): Promise<void> {
  return enqueueStudyRoundWrite(() => storageRemove(studyRoundKey(bank)));
}
