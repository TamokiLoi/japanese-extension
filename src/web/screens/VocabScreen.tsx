import { parseMaterialTarget, sourceBookLevel } from "../lib/materialLinks.ts";
import { useEffect, useMemo, useRef, useState } from "react";
import { VocabPartOfSpeechTag } from "../../components/vocabpartofspeechtag.tsx";
import { VocabVerbMetadata } from "../../components/vocabverbmetadata.tsx";
import { Grid2x2, Layers, Flag, CheckCircle2, Clock, ChevronLeft, ChevronRight, Shuffle, BookOpenText, GraduationCap, ChevronDown, Volume2, MessageSquarePlus, Network } from "lucide-react";
import { speakJapanese } from "../lib/speak.ts";
import { getVocabFuriganaAnnotations } from "../lib/vocabFurigana.ts";
import { defaultVocabReading, vocabReadingProgressId } from "../../lib/vocabReading.ts";
import { pruneToggle } from "../../popup/filterUtils.ts";
import type { VerbConjugations } from "../../types/vocab.ts";
import { VOCAB_MASTERY_DIRECTIONS, VOCAB_MODE_LABELS, VOCAB_MODE_SHORT_LABELS } from "../../popup/quizState.ts";
import {
  ALL_VOCAB,
  getVocabExamples,
  getTetteiN1Meaning,
  getVocabMnemonic,
  AVAILABLE_SOURCES,
  AVAILABLE_LEVELS,
  MIMIKARA_N2_GOI_LESSONS,
  MIMIKARA_N2_GOI_WORDS,
  SOURCE_LABELS,
  SOURCE_GROUPS,
  countForSource,
  countForLevel,
  defaultViewerState,
  mimikaraGoiN2LessonMatchedTermCount,
  mimikaraGoiN2LessonTermCount,
  getOrderedList,
  groupVocabCardsBySpelling,
  loadViewerState,
  saveViewerState,
  resolveJumpState,
  findVocabByWordReading,
  getVocabReadingVariants,
  type VocabCard,
  type VocabSource,
  type VocabViewerState,
} from "../../popup/vocabState.ts";
import type { JlptLevel } from "../../types/kanji.ts";
import {
  getProgress,
  markViewed,
  loadProgressMap,
  toggleFlag,
  toggleMastered,
  filterByProgress,
  bucketFor,
  countBuckets,
  isDueForReview,
  isFlagged,
  MASTERY_STREAK_THRESHOLD,
  type ItemProgress,
  type ProgressMap,
  type ProgressBucket,
} from "../../popup/progressState.ts";
import { kanjiIdForChar } from "../../popup/kanjiVocabLinks.ts";
import { findMatchingReadingPassages, findMatchingQuizBookQuestions } from "../../popup/vocabLinks.ts";
import { formatHanViet } from "../../hanVietFormat.ts";
import { Card, CardContent } from "../components/ui/card.tsx";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { levelBadgeStyle } from "../lib/levelColors.tsx";
import { PageHeader } from "../components/PageHeader.tsx";
import { FuriganaText } from "../components/FuriganaText.tsx";
import { useFloatingNav } from "../WebAppShell.tsx";
import { FilterBar, FilterTrigger } from "../components/FilterBar.tsx";
import { ActiveFilters } from "../components/ActiveFilters.tsx";
import { FilterSheet, FilterGroup, FilterChipOption } from "../components/FilterSheet.tsx";
import { LoadingScreen } from "../components/LoadingScreen.tsx";
import { CorrectionEditorSheet, CORRECTION_ISSUE_LABELS } from "../components/CorrectionEditorSheet.tsx";
import { loadCorrectionsForEntity, type DataCorrectionEntry } from "../../popup/dataCorrectionState.ts";

const BUCKET_ORDER: ProgressBucket[] = ["mastered", "learning", "flagged", "new"];
const BUCKET_LABEL: Record<ProgressBucket, string> = {
  mastered: "Đã thuộc",
  learning: "Đang học",
  flagged: "Cần ôn lại",
  new: "Chưa học",
};
const BUCKET_TILE_COLOR: Record<ProgressBucket, string> = {
  mastered: "bg-emerald-100 text-emerald-700 hover:bg-emerald-200",
  learning: "bg-amber-100 text-amber-700 hover:bg-amber-200",
  flagged: "bg-rose-100 text-rose-700 hover:bg-rose-200",
  new: "bg-neutral-100 text-neutral-500 hover:bg-neutral-200",
};
const BUCKET_STAT_COLOR: Record<ProgressBucket, string> = {
  mastered: "border-t-emerald-300 text-emerald-600",
  learning: "border-t-amber-300 text-amber-600",
  flagged: "border-t-rose-300 text-rose-600",
  new: "border-t-neutral-300 text-neutral-600",
};
const BUCKET_ACTIVE_RING: Record<ProgressBucket, string> = {
  mastered: "border-emerald-400 ring-2 ring-emerald-400",
  learning: "border-amber-400 ring-2 ring-amber-400",
  flagged: "border-rose-400 ring-2 ring-rose-400",
  new: "border-neutral-400 ring-2 ring-neutral-400",
};

// Mazii's own labelling ("Tên thể tiếng Việt (kanji/kana)") -- meaning-based
// Vietnamese name where the form has one (Quá khứ, Phủ định...), otherwise
// just the form's Japanese name (Te), matching CHUA-CONVERT.md's POC spec.
const CONJUGATION_LABELS: Record<keyof VerbConjugations, string> = {
  masu: "Lịch sự (ます)",
  te: "Thể Te (て)",
  ta: "Quá khứ (た)",
  nai: "Phủ định (ない)",
  potential: "Khả năng (られる/える)",
  passive: "Bị động (られる)",
  causative: "Sai khiến (させる)",
  causativePassive: "Sai khiến bị động (させられる)",
  conditionalBa: "Điều kiện (ば)",
  conditionalTara: "Điều kiện (たら)",
  volitional: "Ý chí (よう/おう)",
  imperative: "Mệnh lệnh (ろ/よ)",
  prohibitive: "Cấm chỉ (な)",
};
const CONJUGATION_ORDER = Object.keys(CONJUGATION_LABELS) as (keyof VerbConjugations)[];

function VerbConjugationTable({ conjugations }: { conjugations: VerbConjugations }) {
  const [open, setOpen] = useState(false);
  const rows = CONJUGATION_ORDER.filter((k) => conjugations[k]);
  if (rows.length === 0) return null;
  return (
    <div className="mt-4">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-left text-sm font-medium text-neutral-600 hover:bg-neutral-50"
      >
        <span>Bảng chia thể ({rows.length})</span>
        <ChevronDown size={16} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <dl className="mt-2 divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white px-4">
          {rows.map((k) => (
            <div key={k} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <dt className="text-neutral-400">{CONJUGATION_LABELS[k]}</dt>
              <dd className="font-medium text-neutral-800">{conjugations[k]}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

function WordWithKanjiLinks({ word, onOpenKanji }: { word: string; onOpenKanji: (kanjiId: string) => void }) {
  return (
    <>
      {[...word].map((ch, i) => {
        const kanjiId = kanjiIdForChar(ch);
        return kanjiId ? (
          <span
            key={i}
            className="cursor-pointer decoration-dotted decoration-2 underline-offset-4 hover:underline"
            onClick={() => onOpenKanji(kanjiId)}
          >
            {ch}
          </span>
        ) : (
          <span key={i}>{ch}</span>
        );
      })}
    </>
  );
}

async function getFilteredList(state: VocabViewerState): Promise<VocabCard[]> {
  const map = await loadProgressMap();
  return groupVocabCardsBySpelling(filterByProgress(getOrderedList(state), map, state.progressFilter));
}

export function VocabScreen({
  onOpenKanji,
  onOpenKanjiVocabMap,
  onOpenReading,
  onOpenQuizBook,
  onOpenQuiz,
  onOpenVocab,
  onOpenOnomatopoeia,
  jumpToId,
  jumpToReading,
  onCurrentItemChange,
}: {
  onOpenKanji: (kanjiId: string) => void;
  onOpenKanjiVocabMap: (kanjiId: string) => void;
  onOpenReading: (passageId: string) => void;
  onOpenQuizBook: (questionId: string) => void;
  onOpenQuiz: () => void;
  onOpenVocab: (vocabId: string) => void;
  onOpenOnomatopoeia?: () => void;
  jumpToId?: string;
  jumpToReading?: string;
  onCurrentItemChange?: (id: string | undefined, text?: string, senseId?: string, reading?: string) => void;
}) {
  const [state, setState] = useState<VocabViewerState | null>(null);
  const [list, setList] = useState<VocabCard[]>([]);
  const [progress, setProgress] = useState<ItemProgress | null>(null);
  const [gridMap, setGridMap] = useState<ProgressMap | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrections, setCorrections] = useState<DataCorrectionEntry[]>([]);
  const [goiBookExpanded, setGoiBookExpanded] = useState(false);
  const [furiganaCardId, setFuriganaCardId] = useState<string | null>(null);
  const [readingTab, setReadingTab] = useState<{ cardId: string; reading: string } | null>(null);
  const [floatingNavVisible, setFloatingNavVisible] = useState(false);
  // See KanjiScreen.tsx's identical field for why this is local/display-only
  // instead of living in state.progressFilter.
  const [bucketFilter, setBucketFilter] = useState<ProgressBucket | null>(null);
  const currentListCard = state && state.viewMode !== "grid" ? list[state.index] : undefined;
  const routeTargetCard = useMemo(
    () => jumpToId ? ALL_VOCAB.find((card) => card.id === jumpToId || card.word === jumpToId) : undefined,
    [jumpToId],
  );
  const routeCardId = routeTargetCard?.id;
  const selectedReadingValue = currentListCard
    ? readingTab?.cardId === currentListCard.id
      ? readingTab.reading
      : routeTargetCard?.word === currentListCard.word
        ? jumpToReading ?? routeTargetCard.reading ?? currentListCard.reading ?? ""
        : currentListCard.reading ?? ""
    : "";
  const selectedReading = currentListCard
    ? defaultVocabReading(currentListCard.word, selectedReadingValue)
    : "";
  const readingVariants = currentListCard ? getVocabReadingVariants(currentListCard) : [];
  const selectedReadingVariant = readingVariants.find((variant) => variant.reading === selectedReading);
  const activeCard = selectedReadingVariant?.appCard ?? currentListCard;
  const progressCardId = currentListCard
    ? selectedReadingVariant?.appCard?.id ??
      (selectedReadingVariant ? vocabReadingProgressId(currentListCard.word, selectedReadingVariant.reading) : currentListCard.id)
    : undefined;
  // An alternate reading from JMdict has no app example or mnemonic yet.
  // Keep the shared word card visible, but never attach another explicitly
  // recorded reading's examples or memory hint to this tab. Cards without a
  // reading field still own their meaning/examples (kana-only words may omit
  // the redundant reading), so keep them available when no alternate reading
  // has been selected.
  const contentCard = selectedReadingVariant?.appCard ??
    (currentListCard && (
      currentListCard.reading === selectedReading ||
      (!currentListCard.reading && !selectedReading)
    ) ? currentListCard : undefined);
  // Voice availability can change after mount (voice list loads
  // asynchronously on some browsers, or the device finishes downloading a
  // Japanese TTS voice pack while this screen is still open), so keep
  // listening instead of only checking once.

  // While a jump view is open, holds the source/level/book selection,
  // progress filter and view mode that were persisted BEFORE
  // resolveJumpState overrode them for display -- mutate() below keeps
  // saving these instead of the jump-view ones (refreshing progressFilter/
  // viewMode here as the user changes them, see mutate()), so e.g. opening
  // a search result that happens to also live in another bộ never
  // permanently changes the study filter or clears "Đến hạn ôn lại" used
  // elsewhere (Quiz, reminders). Cleared (null) outside a jump view, or once
  // the user explicitly edits the source/level filter themselves.
  const baseFilterRef = useRef<Pick<VocabViewerState, "selectedSources" | "selectedLevels" | "progressFilter" | "viewMode" | "mimikaraGoiN2LessonId"> | null>(null);

  useEffect(() => {
    setReadingTab(routeCardId && jumpToReading ? { cardId: routeCardId, reading: jumpToReading } : null);
  }, [routeCardId, jumpToReading]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      let s = await loadViewerState();
      let l: VocabCard[];
      // Computed locally and only committed to the ref once this effect run
      // is confirmed to still be the latest one (after the `cancelled`
      // check below) -- otherwise a slower, already-superseded jump (e.g.
      // two jump links clicked in quick succession) could resolve after a
      // newer one and clobber the ref with its stale base filter.
      let nextBase: typeof baseFilterRef.current = null;
      const material = parseMaterialTarget(jumpToId);
      if (material?.kind === "vocab") {
        const source = AVAILABLE_SOURCES.find(s => s === material.source);
        if (source) {
          s = { ...s, selectedSources: [source], selectedLevels: sourceBookLevel(material.source) === material.level ? [...AVAILABLE_LEVELS] : [material.level as VocabViewerState["selectedLevels"][number]], mimikaraGoiN2LessonId: null, progressFilter: "all", index: 0, viewMode: "grid" };
        }
        l = await getFilteredList(s);
      } else if (jumpToId) {
        const jumpTarget = ALL_VOCAB.find((v) => v.id === jumpToId || v.word === jumpToId);
        const jumpTargetId = jumpTarget?.id ?? jumpToId;
        const jumped = resolveJumpState(s, jumpTargetId);
        if (jumped) {
          nextBase = {
            selectedSources: s.selectedSources,
            selectedLevels: s.selectedLevels,
            progressFilter: s.progressFilter,
            viewMode: s.viewMode,
            mimikaraGoiN2LessonId: s.mimikaraGoiN2LessonId,
          };
          s = jumped;
          l = groupVocabCardsBySpelling(getOrderedList(s));
          const targetIndex = l.findIndex((card) => card.word === jumpTarget?.word);
          s = { ...s, index: targetIndex >= 0 ? targetIndex : 0 };
        } else {
          l = await getFilteredList(s);
          s = { ...s, index: Math.min(s.index, Math.max(l.length - 1, 0)) };
          await saveViewerState(s);
        }
      } else {
        // Entering the screen fresh (not via a jump link) always lands on
        // the overview grid, regardless of whatever mode was last saved --
        // mirrors KanjiScreen.tsx's viewMode reset.
        l = await getFilteredList(s);
        s = { ...s, index: Math.min(s.index, Math.max(l.length - 1, 0)), viewMode: "grid" };
        await saveViewerState(s);
      }
      if (cancelled) return;
      baseFilterRef.current = nextBase;
      setState(s);
      setList(l);
    })();
    return () => {
      cancelled = true;
    };
  }, [jumpToId]);

  useEffect(() => {
    let cancelled = false;
    if (!state) return;
    if (state.viewMode === "grid") {
      loadProgressMap().then((m) => {
        if (!cancelled) setGridMap(m);
      });
      setProgress(null);
    } else if (progressCardId) {
      getProgress(progressCardId).then((p) => {
        if (!cancelled) setProgress(p);
      });
      // Fire-and-forget -- looking at a card's detail is itself "studying"
      // it today, independent of whether the user also flags/masters it.
      void markViewed(progressCardId);
      setGridMap(null);
    } else {
      setProgress(null);
      setGridMap(null);
    }
    return () => {
      cancelled = true;
    };
  }, [state, list, progressCardId]);

  async function mutate(partial: Partial<VocabViewerState>, recomputeList = true) {
    if (!state) return;
    const next: VocabViewerState = { ...state, ...partial };
    // Restore the pre-jump base for these filter/view fields, then re-apply `partial`
    // on top -- so an explicit change made THIS call (e.g. toggling "Đến
    // hạn ôn lại" or the grid/card button while a jump view is open) always
    // wins over the stale base, instead of resolveJumpState's display-only
    // override (still sitting in `next` via `state`) silently overwriting
    // the user's real saved filter.
    const toPersist = baseFilterRef.current ? { ...next, ...baseFilterRef.current, ...partial } : next;
    await saveViewerState(toPersist);
    // Keep the ref's progressFilter/viewMode/book selection in sync with whatever just got
    // persisted, so the NEXT mutate() call (one that doesn't touch these
    // fields) preserves this call's explicit change instead of reverting to
    // the original pre-jump value.
    if (baseFilterRef.current) {
      baseFilterRef.current = {
        ...baseFilterRef.current,
        progressFilter: toPersist.progressFilter,
        viewMode: toPersist.viewMode,
        mimikaraGoiN2LessonId: toPersist.mimikaraGoiN2LessonId,
      };
    }
    const newList = recomputeList ? await getFilteredList(next) : list;
    setState(next);
    setList(newList);
  }

  async function applySourceSelection(newSources: VocabSource[]) {
    if (newSources.length === 0) return;
    // The user is now explicitly choosing a filter -- it should stick,
    // overriding whatever pre-jump filter mutate() would otherwise keep
    // persisting instead.
    baseFilterRef.current = null;
    await mutate({ selectedSources: newSources, mimikaraGoiN2LessonId: null, index: 0 });
  }

  // Gộp các nguồn đang chọn theo SOURCE_GROUPS để hiển thị active-filter
  // chip: cả nhóm được chọn đủ (vd cả 2 bộ "Từ đồng nghĩa N3") thì gộp 1
  // chip, còn chọn dở dang (vd chỉ Tango N3 trong nhóm 5 bộ Tango) thì vẫn
  // hiện riêng từng nguồn như cũ.
  function sourceFilterChips(selectedSources: VocabSource[]) {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    for (const group of SOURCE_GROUPS) {
      const selectedMembers = group.sources.filter((s) => selectedSources.includes(s));
      if (selectedMembers.length === 0) continue;
      if (group.sources.length > 1 && selectedMembers.length === group.sources.length) {
        chips.push({
          key: group.id,
          label: group.label,
          onRemove: () => applySourceSelection(selectedSources.filter((s) => !group.sources.includes(s))),
        });
      } else {
        for (const s of selectedMembers) {
          chips.push({ key: s, label: SOURCE_LABELS[s], onRemove: () => applySourceSelection(selectedSources.filter((x) => x !== s)) });
        }
      }
    }
    return chips;
  }

  // Cấp độ điều khiển Nguồn, cùng cơ chế pruneToggle với màn Ngữ pháp: đổi
  // cấp độ thì loại khỏi selectedSources những nguồn không còn từ nào ở
  // (các) cấp độ mới, giữ nguyên các nguồn vẫn còn hợp lệ -- tránh tình
  // trạng chọn N3 mà nguồn "Tango N1" vẫn ở trạng thái đang chọn dù 0 từ
  // khớp. Nếu prune hết sạch thì rơi về "mọi nguồn có dữ liệu ở cấp mới".
  async function applyLevelSelection(newLevels: JlptLevel[]) {
    if (newLevels.length === 0) return;
    baseFilterRef.current = null;
    const nextSources = pruneToggle(state!.selectedSources, AVAILABLE_SOURCES, (source) =>
      ALL_VOCAB.some((v) => v.sources.includes(source) && newLevels.includes(v.level)),
    );
    await mutate({ selectedLevels: newLevels, selectedSources: nextSources, mimikaraGoiN2LessonId: null, index: 0 });
  }

  async function refreshProgress() {
    if (!progressCardId) return;
    const p = await getProgress(progressCardId);
    setProgress(p);
  }



  useEffect(() => {
    let hideTimer: number | undefined;
    function handleScroll() {
      setFloatingNavVisible(true);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setFloatingNavVisible(false), 1000);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
    };
  }, []);

  const floatingNavBottom = useFloatingNav(!!state && state.viewMode !== "grid", floatingNavVisible);

  // A book lesson is a study sequence, not a one-card deep link. Keep its
  // selected lesson in persisted viewer state and leave the route at /vocab,
  // so refresh/back from Quiz restores the full book sequence instead of
  // reopening only the current card as a jump view.
  const inMimikaraGoiN2BookView = Boolean(state?.mimikaraGoiN2LessonId);
  const currentId = inMimikaraGoiN2BookView ? undefined : currentListCard?.id;
  const currentText = inMimikaraGoiN2BookView ? undefined : currentListCard?.word;
  useEffect(() => {
    onCurrentItemChange?.(currentId, currentText, undefined, currentListCard ? selectedReading : undefined);
  }, [currentId, currentText, selectedReading, currentListCard, onCurrentItemChange]);

  useEffect(() => {
    let cancelled = false;
    if (!progressCardId) {
      setCorrections([]);
      return;
    }
    void loadCorrectionsForEntity(progressCardId).then((entries) => {
      if (!cancelled) setCorrections(entries);
    });
    return () => {
      cancelled = true;
    };
  }, [progressCardId]);

  if (!state) {
    return <LoadingScreen variant="study" title="Từ vựng" />;
  }

  const v = list[state.index];
  const displayedCard = activeCard ?? v!;
  const kanjiVocabMapLinks = [...new Set([...displayedCard.word])].flatMap((character) => {
    const kanjiId = kanjiIdForChar(character);
    return kanjiId ? [{ character, kanjiId }] : [];
  });
  const sourceMeaning = state.selectedSources.length === 1 && state.selectedSources[0] === "tettei-n1"
    ? getTetteiN1Meaning(displayedCard.word, selectedReading || displayedCard.reading) : undefined;
  const displayedMeaning = sourceMeaning || selectedReadingVariant?.meaningVi || contentCard?.meaningVi || (selectedReading === v?.reading ? v?.meaningVi : "Chưa có nghĩa cho cách đọc này.") || "—";
  const displayedEnglish = selectedReadingVariant?.jmdictEnglish ?? contentCard?.english ?? displayedCard?.english;
  const vocabExamples = selectedReadingVariant?.examples ?? (contentCard ? getVocabExamples(contentCard) : []);
  const readingContextId = currentListCard && selectedReading
    ? vocabReadingProgressId(currentListCard.word, selectedReading)
    : contentCard?.id;
  const showExampleFurigana = !!readingContextId && furiganaCardId === readingContextId;
  const vocabMnemonics = selectedReadingVariant?.mnemonic ??
    (contentCard ? getVocabMnemonic(contentCard, selectedReading) : displayedCard ? getVocabMnemonic(displayedCard, selectedReading) : []);
  const totalSelected = list.length;
  const isGrid = state.viewMode === "grid";
  const bucketCounts = gridMap ? countBuckets(list, gridMap) : null;
  const allChecked = state.selectedSources.length === AVAILABLE_SOURCES.length;
  const allLevelsChecked = state.selectedLevels.length === AVAILABLE_LEVELS.length;
  const readingMatches = contentCard ? findMatchingReadingPassages(contentCard) : [];
  const quizBookMatches = contentCard ? findMatchingQuizBookQuestions(contentCard) : [];
  const goiBookSelected = state.mimikaraGoiN2LessonId !== null;
  const goiBookActiveLesson = MIMIKARA_N2_GOI_LESSONS.find((lesson) => lesson.id === state.mimikaraGoiN2LessonId);
  const goiBookWordCount = mimikaraGoiN2LessonTermCount("all");
  const goiBookMatchedCount = mimikaraGoiN2LessonMatchedTermCount("all");
  const goiBookSummary = state.mimikaraGoiN2LessonId === "all"
    ? `Đang học toàn bộ sách · ${goiBookMatchedCount}/${goiBookWordCount} từ đã liên kết`
    : goiBookActiveLesson
      ? `Đang học ${goiBookActiveLesson.titleJa} · ${mimikaraGoiN2LessonMatchedTermCount(goiBookActiveLesson.id)}/${mimikaraGoiN2LessonTermCount(goiBookActiveLesson.id)} từ đã liên kết`
      : `Mimi Kara · ${goiBookMatchedCount}/${goiBookWordCount} từ đã liên kết với thẻ vocab`;

  return (
    <div className="mx-auto max-w-6xl px-2.5 py-2 md:px-8 md:py-6">
      <PageHeader
        title="Từ vựng"
        subtitle={isGrid ? `${list.length} thẻ` : `${list.length > 0 ? state.index + 1 : 0} / ${totalSelected}`}
        icon={{ img: "icon-vocab.png", bg: "#ffedd5" }}
        action={
          <Button variant="outline" size="icon" onClick={() => mutate({ viewMode: isGrid ? "card" : "grid" }, false)}>
            {isGrid ? <Layers size={16} /> : <Grid2x2 size={16} />}
          </Button>
        }
      />

      <section className="mb-3 overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50/90 via-white to-white">
        <button
          type="button"
          aria-expanded={goiBookExpanded}
          onClick={() => setGoiBookExpanded((open) => !open)}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-amber-50/50 sm:px-4"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><BookOpenText size={18} /></span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-neutral-800">Học GoI N2 theo sách</span>
              <span className="mt-0.5 block text-xs text-neutral-500">{goiBookSummary}</span>
            </span>
          </span>
          <ChevronDown size={17} className={`shrink-0 text-neutral-400 transition-transform ${goiBookExpanded ? "rotate-180" : ""}`} />
        </button>

        {goiBookExpanded ? (
          <div className="border-t border-amber-100 px-3 py-3 sm:px-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <button
                type="button"
                disabled={goiBookMatchedCount === 0}
                onClick={() => {
                  baseFilterRef.current = null;
                  setGoiBookExpanded(false);
                  void mutate({
                    selectedSources: ["mimikara-n2-goi"],
                    selectedLevels: ["N2"],
                    mimikaraGoiN2LessonId: "all",
                    progressFilter: "all",
                    randomOrder: false,
                    index: 0,
                    viewMode: "card",
                  });
                }}
                className={`rounded-xl border bg-white p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${state.mimikaraGoiN2LessonId === "all" ? "border-amber-400 ring-2 ring-amber-100" : "border-amber-200 hover:border-amber-300"}`}
              >
                <span className="block text-sm font-bold text-amber-800">Tất cả bài</span>
                <span className="mt-1 block text-xs text-neutral-500">{goiBookMatchedCount}/{goiBookWordCount} từ · theo thứ tự sách</span>
              </button>
              {MIMIKARA_N2_GOI_LESSONS.map((lesson) => {
                const total = mimikaraGoiN2LessonTermCount(lesson.id);
                const linked = mimikaraGoiN2LessonMatchedTermCount(lesson.id);
                const active = state.mimikaraGoiN2LessonId === lesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    disabled={linked === 0}
                    onClick={() => {
                      baseFilterRef.current = null;
                      setGoiBookExpanded(false);
                      void mutate({
                        selectedSources: ["mimikara-n2-goi"],
                        selectedLevels: ["N2"],
                        mimikaraGoiN2LessonId: lesson.id,
                        progressFilter: "all",
                        randomOrder: false,
                        index: 0,
                        viewMode: "card",
                      });
                    }}
                    className={`rounded-xl border bg-white p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${active ? "border-amber-400 ring-2 ring-amber-100" : "border-neutral-200 hover:border-amber-200"}`}
                  >
                    <span className="block text-sm font-bold text-neutral-800">{lesson.titleJa}</span>
                    <span className="mt-0.5 block text-xs text-neutral-500">{lesson.titleVi} · tr. {lesson.pageStart}–{lesson.pageEnd}</span>
                    <span className="mt-1 block text-[11px] font-medium text-amber-700">{linked}/{total} từ đã có thẻ</span>
                  </button>
                );
              })}
            </div>
            {goiBookSelected ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 text-xs text-neutral-600 ring-1 ring-amber-100">
                <span>Đang học theo thứ tự trong sách; thẻ cũ giữ nghĩa, ví dụ và tiến độ, từ mới đã có nghĩa tiếng Việt.</span>
                <span className="flex shrink-0 items-center gap-3">
                  <button type="button" onClick={onOpenQuiz} className="font-semibold text-amber-800 underline underline-offset-2">Làm quiz</button>
                  <button
                    type="button"
                    onClick={() => {
                      baseFilterRef.current = null;
                      void mutate({
                        selectedSources: defaultViewerState().selectedSources,
                        selectedLevels: defaultViewerState().selectedLevels,
                        mimikaraGoiN2LessonId: null,
                        progressFilter: "all",
                        index: 0,
                        viewMode: "grid",
                      });
                    }}
                    className="font-semibold text-neutral-500 underline underline-offset-2"
                  >
                    Bỏ lọc sách
                  </button>
                </span>
              </div>
            ) : null}
            {MIMIKARA_N2_GOI_WORDS.length < 1160 ? (
              <p className="mt-2 text-[11px] text-amber-800">Danh mục sách đang được kiểm tra và bổ sung ({MIMIKARA_N2_GOI_WORDS.length}/1.160 mục đã rà).</p>
            ) : null}
          </div>
        ) : null}
      </section>

      <FilterBar>
        <FilterTrigger
          count={(allChecked ? 0 : state.selectedSources.length) + (allLevelsChecked ? 0 : state.selectedLevels.length)}
          onClick={() => setFilterOpen(true)}
        />
        <button
          title="Đến hạn ôn lại"
          onClick={() => mutate({ progressFilter: state.progressFilter === "due" ? "all" : "due", index: 0 })}
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${
            state.progressFilter === "due" ? "border-rose-300 bg-rose-50 text-rose-600" : "border-neutral-200 text-neutral-500 hover:bg-neutral-50"
          }`}
        >
          <Clock size={13} /> Đến hạn ôn lại
        </button>
        <button
          title="Ngẫu nhiên"
          onClick={() => {
            const randomOrder = !state.randomOrder;
            mutate({ randomOrder, shuffleSeed: randomOrder ? Date.now() : state.shuffleSeed, index: 0 });
          }}
          className={`flex shrink-0 items-center justify-center rounded-full border p-1.5 ${
            state.randomOrder ? "border-rose-300 bg-rose-50 text-rose-600" : "border-neutral-200 text-neutral-500 hover:bg-neutral-50"
          }`}
        >
          <Shuffle size={14} />
        </button>
      </FilterBar>

      {onOpenOnomatopoeia && !allChecked && state.selectedSources.includes("tu-lay") ? (
        <button type="button" onClick={onOpenOnomatopoeia} className="mb-2 min-h-10 rounded-xl border border-sky-200 bg-sky-50 px-3 text-sm font-semibold text-sky-800">
          Bảng ôn nhanh từ láy
        </button>
      ) : null}

      <ActiveFilters
        chips={[
          ...(allLevelsChecked
            ? []
            : state.selectedLevels.map((l) => ({
                key: `level-${l}`,
                label: l,
                onRemove: () => applyLevelSelection(state.selectedLevels.filter((x) => x !== l)),
              }))),
          ...(allChecked ? [] : sourceFilterChips(state.selectedSources)),
          ...(state.progressFilter === "due"
            ? [
                {
                  key: "progress",
                  label: "Đến hạn ôn lại",
                  onRemove: () => mutate({ progressFilter: "all", index: 0 }),
                },
              ]
            : []),
        ]}
      />

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Bộ lọc từ vựng"
        onReset={() => {
          applyLevelSelection([...AVAILABLE_LEVELS]);
          applySourceSelection([...AVAILABLE_SOURCES]);
        }}
      >
        <FilterGroup title="Cấp độ">
          <FilterChipOption
            label={`Tất cả cấp độ (${new Set(ALL_VOCAB.map((v) => v.word)).size})`}
            active={allLevelsChecked}
            onClick={() => applyLevelSelection(allLevelsChecked ? state.selectedLevels : [...AVAILABLE_LEVELS])}
          />
          {AVAILABLE_LEVELS.map((level) => {
            const checked = state.selectedLevels.includes(level);
            return (
              <FilterChipOption
                key={level}
                label={`${level} (${countForLevel(level)})`}
                active={checked}
                onClick={() => {
                  const next = checked ? state.selectedLevels.filter((l) => l !== level) : [...new Set([...state.selectedLevels, level])];
                  applyLevelSelection(next);
                }}
              />
            );
          })}
        </FilterGroup>
        <FilterGroup title="Nguồn">
          <FilterChipOption
            label={`Tất cả (${new Set(ALL_VOCAB.filter((v) => state.selectedLevels.includes(v.level)).map((v) => v.word)).size})`}
            active={allChecked}
            onClick={() =>
              applySourceSelection(
                allChecked
                  ? state.selectedSources
                  : AVAILABLE_SOURCES.filter((source) => ALL_VOCAB.some((v) => v.sources.includes(source) && state.selectedLevels.includes(v.level))),
              )
            }
          />
          {SOURCE_GROUPS.map((group) => {
            const checked = group.sources.every((s) => state.selectedSources.includes(s));
            const count = new Set(ALL_VOCAB.filter((v) => group.sources.some((s) => v.sources.includes(s)) && state.selectedLevels.includes(v.level)).map((v) => v.word)).size;
            return (
              <FilterChipOption
                key={group.id}
                label={`${group.label} (${count})`}
                active={checked}
                onClick={() => {
                  const next = checked
                    ? state.selectedSources.filter((s) => !group.sources.includes(s))
                    : [...new Set([...state.selectedSources, ...group.sources])];
                  applySourceSelection(next);
                }}
              />
            );
          })}
        </FilterGroup>
      </FilterSheet>

      {isGrid ? null : (
        <div className="mt-3 hidden items-center gap-2 md:flex">
          <Button variant="outline" disabled={state.index === 0} onClick={() => mutate({ index: state.index - 1 }, false)}>
            <ChevronLeft size={16} /> Trước
          </Button>
          <Button
            variant="outline"
            size="icon"
            title="Nhảy tới 1 thẻ bất kỳ"
            onClick={() => {
              if (list.length === 0) return;
              mutate({ index: Math.floor(Math.random() * list.length) }, false);
            }}
          >
            <Shuffle size={16} />
          </Button>
          <Button
            variant="outline"
            className="ml-auto"
            disabled={state.index >= list.length - 1}
            onClick={() => mutate({ index: state.index + 1 }, false)}
          >
            Tiếp <ChevronRight size={16} />
          </Button>
        </div>
      )}

      {isGrid || state.index === 0 ? null : (
        <button
          onClick={() => mutate({ index: state.index - 1 }, false)}
          aria-label="Trước"
          aria-hidden={!floatingNavVisible}
          tabIndex={floatingNavVisible ? 0 : -1}
          className={`fixed ${floatingNavBottom} left-4 z-20 floating-action-button bg-white text-neutral-600 shadow-lg ring-1 ring-neutral-200 transition-opacity duration-200 active:bg-neutral-50 md:hidden ${floatingNavVisible ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <ChevronLeft size={18} />
        </button>
      )}
      {isGrid || state.index >= list.length - 1 ? null : (
        <button
          onClick={() => mutate({ index: state.index + 1 }, false)}
          aria-label="Tiếp"
          aria-hidden={!floatingNavVisible}
          tabIndex={floatingNavVisible ? 0 : -1}
          className={`fixed right-4 ${floatingNavBottom} z-20 floating-action-button bg-rose-600 text-white shadow-lg transition-opacity duration-200 active:bg-rose-700 md:hidden ${floatingNavVisible ? "opacity-100" : "pointer-events-none opacity-0"}`}
        >
          <ChevronRight size={18} />
        </button>
      )}

      {isGrid ? (
        bucketCounts && gridMap ? (
          <div className="mt-6">
            <div className="grid grid-cols-2 gap-3">
              {BUCKET_ORDER.map((b) => (
                <button
                  key={b}
                  onClick={() => setBucketFilter(bucketFilter === b ? null : b)}
                  className={`rounded-2xl border border-t-4 bg-white p-4 text-left transition-colors ${BUCKET_STAT_COLOR[b]} ${
                    bucketFilter === b ? BUCKET_ACTIVE_RING[b] : "border-neutral-200"
                  }`}
                >
                  <div className="text-xl font-bold">{bucketCounts[b]}</div>
                  <div className="text-xs font-semibold">{BUCKET_LABEL[b]}</div>
                </button>
              ))}
            </div>
            {list.length === 0 ? (
              <p className="mt-6 text-neutral-400">Không có từ vựng nào ở bộ lọc này.</p>
            ) : list.every((item) => bucketFilter !== null && bucketFor(gridMap[item.id]) !== bucketFilter) ? (
              <p className="mt-6 text-neutral-400">Không có thẻ nào ở trạng thái "{BUCKET_LABEL[bucketFilter!]}".</p>
            ) : (
              <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
                {list.map((item, i) => {
                  const bucket = bucketFor(gridMap[item.id]);
                  if (bucketFilter !== null && bucket !== bucketFilter) return null;
                  return (
                    <button
                      key={item.id}
                      title={`${item.word} · ${BUCKET_LABEL[bucket]}`}
                      onClick={() => mutate({ index: i, viewMode: "card" }, false)}
                      className={`truncate rounded-lg px-2 py-2 text-sm font-medium transition-colors ${BUCKET_TILE_COLOR[bucket]}`}
                    >
                      {item.word}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : null
      ) : !v ? (
        <p className="mt-6 text-neutral-400">Không có từ vựng nào ở bộ lọc này.</p>
      ) : (
        <Card className="mt-3 gap-0 rounded-2xl border-neutral-200 p-6 ring-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Badge style={levelBadgeStyle(displayedCard.level)}>{displayedCard.level}</Badge>
              <Badge variant="secondary">{displayedCard.sources.map((s) => SOURCE_LABELS[s]).join(" · ")}</Badge>
              {isDueForReview(progress ?? undefined) ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                  <Clock size={13} /> Đến hạn ôn lại
                </span>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={() => speakJapanese(selectedReading || v.word)}
                aria-label="Phát âm"
                title="Phát âm tiếng Nhật"
                className="flex h-7.5 w-7.5 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-rose-500"
              >
                <Volume2 size={17} />
              </button>
              <button
                onClick={() => setCorrectionOpen(true)}
                aria-label="Góp ý dữ liệu"
                title="Góp ý nghĩa hoặc dữ liệu chưa chính xác"
                className={`relative flex h-7.5 w-7.5 items-center justify-center rounded-full hover:bg-amber-50 hover:text-amber-600 ${
                  corrections.length > 0 ? "text-amber-600" : "text-neutral-300"
                }`}
              >
                <MessageSquarePlus size={17} />
                {corrections.length > 0 ? (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold text-white">
                    {corrections.length}
                  </span>
                ) : null}
              </button>
              <button
                title={isFlagged(progress) ? "Bỏ đánh dấu khó" : "Đánh dấu khó, cần học lại"}
                onClick={async () => {
                  await toggleFlag(progressCardId ?? displayedCard.id);
                  await refreshProgress();
                }}
                className={`flex h-7.5 w-7.5 items-center justify-center rounded-full ${
                  isFlagged(progress) ? "text-rose-500" : "text-neutral-300 hover:text-neutral-400"
                }`}
              >
                <Flag size={17} fill={isFlagged(progress) ? "currentColor" : "none"} />
              </button>
              <button
                title={progress?.mastered ? "Đã thuộc" : "Đánh dấu đã thuộc"}
                onClick={async () => {
                  await toggleMastered(progressCardId ?? displayedCard.id);
                  await refreshProgress();
                }}
                className={`flex h-7.5 w-7.5 items-center justify-center rounded-full ${
                  progress?.mastered ? "bg-emerald-50 text-emerald-600" : "text-neutral-300 hover:text-neutral-400"
                }`}
              >
                <CheckCircle2 size={17} />
              </button>
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-[#e8b96e] bg-[#fff5dc] px-4 py-5 text-center dark:border-[#70552e] dark:bg-[#302719]">
            {readingVariants.length > 1 ? (
              <div role="tablist" aria-label={`Cách đọc của ${v.word}`} className="mb-3 flex flex-wrap justify-center gap-2">
                {readingVariants.map((variant) => (
                  <button
                    key={variant.reading}
                    type="button"
                    role="tab"
                    aria-selected={selectedReading === variant.reading}
                    onClick={() => setReadingTab({ cardId: v.id, reading: variant.reading })}
                    className={`rounded-full border px-3 py-1 text-sm font-medium transition-colors ${
                      selectedReading === variant.reading
                        ? "border-sky-500 bg-sky-600 text-white shadow-sm"
                        : "border-[#d5c8ad] bg-white/80 text-[#31566f] hover:border-sky-400 hover:bg-sky-50 dark:border-[#70552e] dark:bg-[#29251d] dark:text-[#c3e2ff]"
                    }`}
                  >
                    {variant.reading}
                  </button>
                ))}
              </div>
            ) : selectedReading ? <div className="text-sm text-[#675d51] dark:text-[#c4b9aa]">{selectedReading}</div> : null}
            <div className="mt-1 break-words font-serif text-4xl font-bold text-[#194e75] sm:text-5xl dark:text-[#c3e2ff]">
              <WordWithKanjiLinks word={v.word} onOpenKanji={onOpenKanji} />
            </div>
            <div className="mx-auto mt-3 h-px max-w-[280px] bg-[#dfc796] dark:bg-[#70552e]" />
            <div className="mt-3 text-base font-semibold text-[#125b86] italic dark:text-[#a9d6f5]">{displayedMeaning}</div>
            {selectedReadingVariant?.jmdictId ? (
              <div className="mt-1 text-[11px] text-[#746a5d] dark:text-[#b7a990]">Nghĩa tham khảo từ JMdict</div>
            ) : null}
          </div>

          {displayedCard.hanViet.length > 0 ? (
            <section className="mt-3 rounded-xl border-l-4 border-[#e86916] bg-[#fff0e5] px-3 py-2.5 text-sm dark:bg-[#39281f]">
              <span className="font-semibold text-[#bd4a0c] dark:text-[#fdba8c]">Hán Việt:</span>{" "}
              <span className="font-bold text-[#ad470e] dark:text-[#fdba8c]">{formatHanViet(displayedCard.hanViet)}</span>
            </section>
          ) : null}
          {kanjiVocabMapLinks.length > 0 ? (
            <section className="mt-3 rounded-xl border border-violet-200 bg-violet-50/70 px-3 py-2.5 dark:border-violet-900 dark:bg-violet-950/30">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-violet-800 dark:text-violet-200">
                <Network size={14} /> Sơ đồ từ vựng theo Kanji
              </div>
              <div className="flex flex-wrap gap-2">
                {kanjiVocabMapLinks.map(({ character, kanjiId }) => (
                  <button
                    key={character}
                    type="button"
                    onClick={() => onOpenKanjiVocabMap(kanjiId)}
                    aria-label={`Mở sơ đồ từ vựng cho Kanji ${character}`}
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-left text-xs font-semibold text-violet-800 shadow-sm transition-colors hover:border-violet-400 hover:bg-violet-100 dark:border-violet-800 dark:bg-neutral-900 dark:text-violet-200 dark:hover:bg-violet-950"
                  >
                    <span className="font-serif text-lg leading-none">{character}</span>
                    <span>Xem Goi</span>
                  </button>
                ))}
              </div>
            </section>
          ) : null}
          {contentCard && ((displayedCard.partOfSpeech && displayedCard.partOfSpeech !== "Khác") || displayedCard.verbGroup || displayedCard.transitivity || (displayedCard.verbForms?.length ?? 0) > 0) ? (
            <section className="mt-2 rounded-xl border-l-4 border-[#8b43b0] bg-[#fbf6ff] px-3 py-2.5 text-sm dark:bg-[#2a2440]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#8238a7] dark:text-[#d0b8f5]">
                  <span aria-hidden="true" className="text-[#359fe5] dark:text-[#60a5fa]">▣</span>
                  Từ loại:
                </span>
                <VocabPartOfSpeechTag
                  word={displayedCard.word}
                  partOfSpeech={displayedCard.partOfSpeech}
                  verbGroup={displayedCard.verbGroup}
                  transitivity={displayedCard.transitivity}
                />
              </div>
              <VocabVerbMetadata forms={displayedCard.verbForms} />
            </section>
          ) : null}

          {displayedEnglish ? (
            <section className="mt-3 rounded-xl border-l-4 border-[#8a786b] bg-[#f7f5f3] px-3 py-2.5 text-sm dark:bg-[#292a2c]">
              <span className="font-semibold text-[#756558] dark:text-[#c4b9aa]">{selectedReadingVariant?.jmdictEnglish ? "English · JMdict:" : "English:"}</span>{" "}
              <span className="italic text-neutral-700">{displayedEnglish}</span>
            </section>
          ) : null}

          {vocabMnemonics.length > 0 ? (
            <div className="mt-3 rounded-xl border-l-4 border-amber-500 bg-amber-50 p-3 text-sm text-amber-900">
              <span className="font-semibold">Mẹo nhớ:</span> {vocabMnemonics.join(" / ")}
            </div>
          ) : null}

          {vocabExamples.length > 0 ? (
            <div className="mt-3 rounded-xl border-l-4 border-sky-600 bg-sky-50 p-3 text-sm">
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="font-semibold text-sky-700">Ví dụ</div>
                <button
                  type="button"
                  aria-pressed={showExampleFurigana}
                  onClick={() => setFuriganaCardId(showExampleFurigana ? null : readingContextId!)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${showExampleFurigana ? "bg-sky-100 text-sky-800" : "text-sky-700 hover:bg-sky-100"}`}
                >
                  <BookOpenText size={13} /> {showExampleFurigana ? "Ẩn furigana" : "Hiện furigana"}
                </button>
              </div>
              <div className="space-y-3">
                {vocabExamples.map((example, index) => (
                  <div key={example.jp + index}>
                    <div className="flex items-start justify-between gap-2">
                      {showExampleFurigana ? (
                        <FuriganaText
                          text={example.jp}
                          annotations={getVocabFuriganaAnnotations(example.jp, {
                            word: currentListCard?.word ?? displayedCard.word,
                            reading: selectedReading || displayedCard.reading,
                          })}
                          className="text-neutral-800"
                        />
                      ) : (
                        <div className="text-neutral-800">{example.jp}</div>
                      )}
                      <button
                        onClick={() => speakJapanese(example.jp)}
                        aria-label={`Phát âm ví dụ ${index + 1}`}
                        className="shrink-0 text-sky-600 hover:text-sky-800"
                      >
                        <Volume2 size={16} />
                      </button>
                    </div>
                    {example.vi ? <div className="mt-1 text-sky-800">{example.vi}</div> : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <CorrectionEditorSheet
            open={correctionOpen}
            onClose={() => setCorrectionOpen(false)}
            entityId={progressCardId ?? displayedCard.id}
            snapshot={{
              word: v.word,
              reading: selectedReading || displayedCard.reading,
              meaningVi: displayedMeaning,
              sources: displayedCard.sources.map((source) => SOURCE_LABELS[source]),
            }}
            onSaved={(saved) => setCorrections((current) => [saved, ...current.filter((entry) => entry.id !== saved.id)])}
          />

          {readingMatches.length > 0 || quizBookMatches.length > 0 ? (
            <details className="mt-2.5 rounded-xl border border-neutral-200 bg-white text-sm">
              <summary className="cursor-pointer px-3 py-2.5 font-semibold text-neutral-600">
                Xuất hiện trong tài liệu <span className="ml-2 font-normal text-neutral-400">{readingMatches.length} bài đọc · {quizBookMatches.length} đề thi</span>
              </summary>
              <div className="border-t border-neutral-100 px-3 pb-3">
          {readingMatches.length > 0 ? (
            <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
                <BookOpenText size={14} /> Xuất hiện trong bài đọc
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {readingMatches.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => onOpenReading(p.id)}
                    className="rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-xs text-sky-800 hover:bg-sky-100"
                  >
                    {p.title}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {quizBookMatches.length > 0 ? (
            <div className="mt-3 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-800">
                <GraduationCap size={14} /> Xuất hiện trong luyện đề
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {quizBookMatches.map((qq) => (
                  <button
                    key={qq.id}
                    onClick={() => onOpenQuizBook(qq.id)}
                    className="rounded-lg border border-violet-200 bg-white px-2.5 py-1 text-xs text-violet-800 hover:bg-violet-100"
                  >
                    {qq.question.slice(0, 24)}
                    {qq.question.length > 24 ? "…" : ""}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
              </div>
            </details>
          ) : null}
          {progress ? (
            <details className="mt-2.5 rounded-xl border border-neutral-200 bg-white text-sm">
              <summary className="cursor-pointer px-3 py-2.5 font-semibold text-neutral-600">
                Tiến độ học <span className="ml-2 font-normal text-neutral-400">{VOCAB_MASTERY_DIRECTIONS.length} dạng</span>
              </summary>
              <div className="flex flex-wrap gap-1.5 border-t border-neutral-100 px-3 py-2.5">
                {VOCAB_MASTERY_DIRECTIONS.map((dir) => {
                  const streak = progress.directionStreaks?.[dir] ?? 0;
                  const done = streak >= MASTERY_STREAK_THRESHOLD;
                  return (
                    <span
                      key={dir}
                      title={VOCAB_MODE_LABELS[dir]}
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        done ? "border-emerald-300 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"
                      }`}
                    >
                      {done ? "✓" : `${streak}/${MASTERY_STREAK_THRESHOLD}`} {VOCAB_MODE_SHORT_LABELS[dir]}
                    </span>
                  );
                })}
              </div>
            </details>
          ) : null}
          {(contentCard?.synonym || contentCard?.pairVerb || corrections.length > 0 || contentCard?.conjugations) ? (
            <details className="mt-2.5 rounded-xl border border-neutral-200 bg-white text-sm">
              <summary className="cursor-pointer px-3 py-2.5 font-semibold text-neutral-600">
                Thông tin bổ sung <span className="ml-2 font-normal text-neutral-400">{[
                  (contentCard?.synonym || contentCard?.pairVerb) && "Từ liên quan",
                  contentCard?.conjugations && "Chia thể",
                  corrections.length > 0 && `${corrections.length} góp ý`,
                ].filter(Boolean).join(" · ")}</span>
              </summary>
              <div className="border-t border-neutral-100 px-3 pb-3">

          {contentCard?.synonym || contentCard?.pairVerb ? <dl className="mt-3 grid grid-cols-[100px_1fr] gap-y-2 rounded-xl border-l-4 border-[#38856b] bg-[#eff9f4] px-3 py-2.5 text-sm">
            {contentCard.synonym ? (
              <>
                <dt className="text-neutral-400">Đồng nghĩa</dt>
                <dd className="text-neutral-800">
                  {contentCard.synonym.word}
                  {contentCard.synonym.reading ? ` (${contentCard.synonym.reading})` : ""}
                </dd>
              </>
            ) : null}
            {contentCard.pairVerb
              ? (() => {
                  const target = findVocabByWordReading(contentCard.pairVerb.word, contentCard.pairVerb.reading);
                  return (
                    <>
                      <dt className="text-neutral-400">
                        {contentCard.transitivity === "Tự động từ" ? "Tha động từ" : contentCard.transitivity === "Tha động từ" ? "Tự động từ" : "Cặp tự/tha động từ"}
                      </dt>
                      <dd className="text-neutral-800">
                        {target ? (
                          <button
                            onClick={() => onOpenVocab(target.id)}
                            className="cursor-pointer font-medium text-rose-600 decoration-dotted decoration-2 underline-offset-4 hover:underline"
                          >
                            {contentCard.pairVerb.word}
                            {contentCard.pairVerb.reading ? ` (${contentCard.pairVerb.reading})` : ""}
                          </button>
                        ) : (
                          <>
                            {contentCard.pairVerb.word}
                            {contentCard.pairVerb.reading ? ` (${contentCard.pairVerb.reading})` : ""}
                          </>
                        )}
                      </dd>
                    </>
                  );
                })()
              : null}
          </dl> : null}

          {corrections.length > 0 ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-900">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Góp ý dữ liệu của bạn ({corrections.length})</span>
                <button onClick={() => setCorrectionOpen(true)} className="text-xs font-semibold text-amber-700 hover:underline">
                  Thêm góp ý
                </button>
              </div>
              <div className="mt-2 space-y-2">
                {corrections.slice(0, 3).map((entry) => (
                  <div key={entry.id} className="rounded-lg bg-white/70 px-3 py-2">
                    <div className="text-xs font-semibold text-amber-700">{CORRECTION_ISSUE_LABELS[entry.issueType]}</div>
                    <div className="mt-0.5 whitespace-pre-wrap text-neutral-700">{entry.suggestedValue}</div>
                  </div>
                ))}
              </div>
              {corrections.length > 3 ? <div className="mt-2 text-xs text-amber-700">Còn {corrections.length - 3} góp ý trong Cài đặt.</div> : null}
            </div>
          ) : null}

          {v.conjugations ? <VerbConjugationTable conjugations={v.conjugations} /> : null}
              </div>
            </details>
          ) : null}

        </Card>
      )}
    </div>
  );
}
