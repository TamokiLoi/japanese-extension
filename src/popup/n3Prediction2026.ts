import prediction from "../data/jlpt-n3-prediction-2026-kanji.json";
import type { DeThiExam, DeThiQuestion } from "../types/dethi.ts";
import { ALL_EXAMS } from "./dethiCatalog.ts";

export const N3_PREDICTION_SOURCE = "du-doan-2026";

const questions: DeThiQuestion[] = prediction.questions.map((question) => ({
  ...question,
  problemGroup: "問題1",
  points: 1,
  passage: null,
}));

export const N3_PREDICTION_EXAM: DeThiExam = {
  id: "n3-prediction-2026-kanji",
  examLabel: "Dự đoán đề 2026 · Đọc Kanji",
  level: "N3",
  source: N3_PREDICTION_SOURCE,
  papers: [{
    id: "moji-goi",
    label: "Đọc Kanji",
    timeMinutes: 0,
    totalPoints: questions.length,
    problemGroups: [{
      label: "問題1",
      questionCount: questions.length,
      pointsPerQuestion: 1,
      totalPoints: questions.length,
    }],
    questions,
  }],
};

function normalize(text: string) {
  return text.normalize("NFKC").replace(/[\s。！？!?]/gu, "");
}

function matchKey(question: DeThiQuestion) {
  if (question.correctIndex === null) return null;
  const answer = question.options[question.correctIndex];
  if (!answer) return null;
  return JSON.stringify([
    normalize(question.question),
    // Practice history stores the selected option index.
    question.options.map(normalize),
    normalize(answer),
  ]);
}

function findSharedProgressKeys(): Partial<Record<number, string>> {
  const existing = new Map<string, Array<{ key: string; underline?: string }>>();
  for (const exam of ALL_EXAMS) {
    if (exam.level !== "N3" || !["cac-nam", "de-n3"].includes(exam.source)) continue;
    const paper = exam.papers.find((item) => item.id === "moji-goi" && item.gradingAvailable !== false);
    if (!paper) continue;
    paper.questions.forEach((question, index) => {
      if (question.problemGroup !== "問題1") return;
      const fingerprint = matchKey(question);
      if (!fingerprint) return;
      const candidates = existing.get(fingerprint) ?? [];
      candidates.push({
        key: `${exam.id}::${paper.id}::${question.number}::${index}`,
        underline: question.underline && normalize(question.underline),
      });
      existing.set(fingerprint, candidates);
    });
  }
  const result: Partial<Record<number, string>> = {};
  for (const question of questions) {
    const fingerprint = matchKey(question);
    if (!fingerprint) continue;
    const underline = question.underline && normalize(question.underline);
    const candidates = existing.get(fingerprint);
    const match = candidates?.find((candidate) => candidate.underline === underline)
      ?? candidates?.find((candidate) => !candidate.underline);
    if (match) result[question.number] = match.key;
  }
  return result;
}

export const N3_PREDICTION_PROGRESS_KEYS = findSharedProgressKeys();
