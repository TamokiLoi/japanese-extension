import type { JlptLevel } from "./kanji.ts";
import type { ReadingBodySegment } from "./reading.ts";
import type { ListeningTurn } from "./listening.ts";

export interface DeThiProblemGroup {
  label: string;
  questionCount: number;
  pointsPerQuestion: number;
  totalPoints: number;
}

export interface DeThiQuestion {
  number: number;
  problemGroup: string;
  question: string;
  options: string[];
  // null means the source provides no answer key yet (e.g. listening items
  // whose answer depends on a missing MP3). Such items can be displayed, but
  // must not be scored as right or wrong.
  correctIndex: number | null;
  // Zero-based option indices in the correct sentence order for ★ ordering items.
  orderingOrder?: number[];
  // Vietnamese translation of the completed sentence for ★ ordering items.
  orderingSentenceVi?: string;
  points: number;
  passage: string | null;
  // Optional Vietnamese translation for the shared reading passage shown in
  // post-submit review. Store it on one question in the passage group; the
  // review screen resolves it for the group's other questions.
  passageVi?: string;
  // Optional Vietnamese passage translation aligned 1:1 with the Japanese
  // passage sentences (including standalone heading/list lines). When absent,
  // review attempts a conservative sentence alignment from passageVi and
  // falls back to a whole-paragraph translation if the counts do not match.
  passageSentencesVi?: string[];
  // Presentation-only translations for the existing Reading sentence groups.
  // Stored with the source passage, not in a second practice content database.
  // bodySignature fingerprints the body so edits cannot silently misalign these.
  readingPresentation?: {
    bodySignature: string;
    sentencesVi: string[];
    translationVi?: string;
  };
  // Furigana for the shared reading passage, stored on one question in its
  // problem group and reused by the other questions in that passage. Only
  // shown in submitted-answer/history review, never during the exam attempt.
  passageFurigana?: ReadingBodySegment[];
  // Optional -- most papers don't have this yet (see _scratch/build_dethi_
  // explanation.py). 1 câu tiếng Việt ngắn gọn giải thích vì sao đáp án đúng
  // là đúng (đọc/nghĩa cho câu chữ-từ vựng, mẫu ngữ pháp cho câu văn phạm,
  // trích ý đoạn văn cho câu đọc hiểu).
  explanation?: string;
  // Exact substring of `question` emphasized in the source booklet (usually
  // a vocabulary reading/context/paraphrase target). Not for grammar-ordering
  // blanks: their ★ and slots are already part of the question text.
  // Vocabulary-usage questions instead emphasize the prompt word in options.
  underline?: string;
  // For reading items, the source can emphasize a different string in the
  // passage than in the question prompt (or emphasize only the prompt). A
  // string marks that exact passage substring; null explicitly means the
  // source passage has no underline for this question. Undefined allows the
  // conservative exact-text fallback used for annual JLPT reading papers.
  passageUnderline?: string | null;
  // Zero-based occurrence when the underlined passage phrase appears more
  // than once. Useful when the source underlines one repeated phrase only.
  passageUnderlineOccurrence?: number;
  // Vocabulary usage: 問題4 in N1, 問題5 in some other levels. `question` holds
  // the tested word in dictionary/citation form,
  // but each option sentence uses it inflected (e.g. question "にぎる" appears
  // as "にぎった"/"にぎって" in the options) -- plain substring match on
  // `question` alone misses those. Lists the inflected surface forms actually
  // occurring across this question's 4 options so the UI can underline
  // whichever one matches each option. Absent when `question` itself already
  // occurs verbatim in every option (nouns, na-adjectives, i-adjectives used
  // attributively -- no conjugation needed).
  underlineForms?: string[];
  // Vietnamese translation of `question`, shown only in the post-submit
  // review view (not while taking the paper -- would give the answer away).
  // Populated when `question` is a full sentence. Usage questions instead
  // have the bare tested word as their prompt -- see `optionsVi`.
  questionVi?: string;
  // `question` split into segments with furigana, same shape/convention as
  // ReadingPassage.body (types/reading.ts) -- toggled on only in the
  // post-submit review view (real JLPT papers never print furigana; this is
  // purely a study aid). When present, a segment's `text` exactly matches
  // `underline`/`underlineForms` substrings so the UI can still bold+underline
  // the tested word while rendering ruby -- see QuestionText in DeThiScreen.
  // Optional: most questions don't have this yet, plain `question` text is
  // shown when absent regardless of the furigana toggle state.
  questionFurigana?: ReadingBodySegment[];
  // Vietnamese translation for each answer choice in `options` (parallel
  // array, same order/length). Used in post-submit review for reading and
  // vocabulary-usage questions when available.
  optionsVi?: string[];
  // 問題5 only: furigana segments for each of the 4 example-usage sentences
  // in `options` (parallel array/shape to `optionsVi`) -- `question` itself
  // is just the bare tested word there, not a sentence, so furigana applies
  // to the options instead of `questionFurigana`. Same toggle/rendering
  // convention as `questionFurigana`.
  optionsFurigana?: Array<ReadingBodySegment[] | null>;
  // Legacy furigana annotations on exam listening answer choices. These use
  // word/reading pairs and are normalized to optionsFurigana at render time.
  optionFurigana?: { word: string; reading: string }[][];
  // Context or prompt illustration for a listening question whose answer
  // choices are still text (for example, JLPT Mondai 4 situation pictures).
  questionImage?: string;
  // Set only on a 聴解 (listening) paper whose options are illustrations
  // rather than text (e.g. real JLPT Mondai1/4 picture choices) -- path
  // resolved via assetUrl(), same convention as ListeningQuestion.optionsImage
  // in types/listening.ts. When set, `options` is [] and the UI renders this
  // image with plain numbered buttons instead of text options.
  optionsImage?: string;
  // Number of numbered buttons to render under optionsImage (real JLPT
  // picture-choice items are always 4, but kept explicit rather than
  // hardcoded). Ignored when optionsImage is unset.
  optionCount?: number;
  // Seconds into the paper's shared `audioUrl` where this question's content
  // starts -- informational/seek-only. The real test plays audio once,
  // straight through; this does NOT pause/split playback per question, it's
  // just an optional "jump here" convenience while practicing.
  audioStartSec?: number;
  // End offset for a converted per-question listening segment. Used only in
  // study/review; the live exam still plays the shared paper audio normally.
  audioEndSec?: number;
  // Per-question audio and prompt/transcript mapped from a converted listening
  // dataset. These are only populated for post-submit review/history.
  listeningQuestionId?: string;
  listeningAudioUrl?: string;
  listeningPrompt?: string;
  listeningPromptVi?: string;
  // Keep spoken material hidden while taking the exam. Review uses the full
  // prompt, answer choices and transcript stored on the question.
  listeningDelivery?: "prompt-spoken" | "prompt-and-options-spoken";
  listeningPromptFurigana?: { word: string; reading: string }[];
  transcriptTurns?: ListeningTurn[];
  // Script for post-submit listening review. Unverified spans are called out
  // separately rather than silently reconstructed.
  transcript?: string;
  // Vietnamese translation of the listening transcript, shown only alongside
  // the transcript in post-submit review/history.
  transcriptVi?: string;
  transcriptUncertainty?: string[];
  // Provenance note for generated/enriched listening review content.
  answerSourceNote?: string;
  // Vietnamese reasoning for each answer choice, parallel to `options` (or
  // `optionCount` when choices are images). Shown only in submitted review.
  optionExplanations?: string[];
}

export interface DeThiPaper {
  id: string;
  label: string;
  timeMinutes: number;
  totalPoints: number;
  problemGroups: DeThiProblemGroup[];
  questions: DeThiQuestion[];
  // False for question-only material that cannot be graded yet. The paper is
  // still visible and can be navigated, but submissions are not scored or
  // added to history until its answer key is available.
  gradingAvailable?: boolean;
  // Set only for a 聴解 paper: one continuous audio file covering every
  // question in this paper, played once straight through (matching how the
  // real test works) rather than split into per-question clips. Absent for
  // text-only papers (文字語彙/文法・読解).
  audioUrl?: string;
}

export interface DeThiExam {
  id: string;
  examLabel: string;
  // Filled from the containing dataset's `meta.level` when datasets are
  // registered in dethiState.ts, so one exam list can contain multiple JLPT
  // levels while keeping each exam's level available to the UI.
  level: JlptLevel;
  // Which real-world source this exam came from -- drives grouping/labels in
  // ExamListView (see SOURCE_LABELS/SOURCE_ORDER in dethiState.ts) so the
  // IMO 26-đề set and the per-kỳ "de-thi-cac-nam" exams don't render as one
  // undifferentiated grid (they look confusingly similar: both real N3
  // exams, both labeled "N3-N"-ish, but from different books/years).
  source: string;
  papers: DeThiPaper[];
  // Book key into listeningState.ts's ALL_LISTENING (the `book` field on
  // ListeningQuestion) when this exam's real 聴解 audio has been converted
  // separately -- lets DeThiScreen link its "Nghe hiểu" card to the actual
  // Luyện nghe questions instead of always showing the "chưa có" placeholder.
  // Absent for exams (like the IMO set) that have no listening data at all.
  listeningBook?: string;
}

export interface DeThiDataset {
  meta: {
    schemaVersion: string;
    source: string;
    level: JlptLevel;
    examCount: number;
    notes: string;
  };
  exams: DeThiExam[];
}
