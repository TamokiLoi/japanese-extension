import { useEffect, useMemo, useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { ALL_VOCAB, AVAILABLE_SOURCES as vocabSources, SOURCE_LABELS as vocabLabels } from "../../popup/vocabState.ts";
import { ALL_BUNPO_SENSES, AVAILABLE_SOURCES as grammarSources, SOURCE_LABELS as grammarLabels } from "../../popup/bunpoState.ts";
import { ALL_QUIZBOOK, BOOK_LABELS, BOOK_LEVELS } from "../../popup/quizBookState.ts";
import { ALL_KANJI } from "../../popup/kanjiState.ts";
import { ALL_EXAMS } from "../../popup/dethiCatalog.ts";
import { BOOK_LABELS as readingLabels, ALL_READING } from "../../popup/readingState.ts";
import { BOOK_LABELS as listeningLabels, ALL_LISTENING } from "../../popup/listeningState.ts";
import { KANJI_STUDY_SETS } from "../../data/kanjiStudySets.ts";
import gokakuSections from "../../data/gokaku-n1-sections.json";
import textbookLinksRaw from "../../data/textbook-book-links.json";
import type { Screen } from "../../popup/screens.ts";
import { materialTarget, sourceBookLevel } from "../lib/materialLinks.ts";
import { materialCover } from "../lib/materialCovers.ts";

type Action = { label: string; screen: Screen; target: string };
type Material = { id: string; searchText: string; title: string; level: string; category: string; count: number; unit: string; actions: Action[] };
const levels = ["N5", "N4", "N3", "N2", "N1"];
const textbookLinks: Record<string, string> = textbookLinksRaw;
function catalog(): Material[] {
  const result: Material[] = [];
  function add(title: string, level: string, category: string, source: string, count: number, unit: string, destinations: [string, Screen, string][]) {
    if (!count) return;
    const aliases: Record<string, string> = {
      "tango-n1": "語彙 たんご 単語", "tango-n2": "語彙 たんご 単語", "tango-n3": "語彙 たんご 単語",
      "tango-n4": "語彙 たんご 単語", "tango-n5": "語彙 たんご 単語",
      "shinkanzen": "Shin Kanzen Master 新完全マスター", "try-n3": "TRY! 文法",
    };
    result.push({ id: [category, source, level].join("~"), searchText: [title, source, level, category, aliases[source] || ""].join(" "), title, level, category, count, unit,
      actions: destinations.map(([label, screen, kind]) => ({ label, screen, target: materialTarget(kind, source, level) })) });
  }
  for (const level of levels) {
    add("Kanji theo cấp JLPT", level, "Kanji", level, ALL_KANJI.filter(k => k.level === level).length, "chữ", [["Kanji","kanji","kanji"],["Flashcard","flashcards","kanji"]]);
    for (const source of vocabSources) {
      const bookLevel = sourceBookLevel(source);
      if (bookLevel && bookLevel !== level) continue;
      const count = ALL_VOCAB.filter(v => (bookLevel || v.level === level) && v.sources.includes(source)).length;
      add(vocabLabels[source], level, "Goi", source, count, "từ", [["Từ vựng","vocab","vocab"],["Flashcard","flashcards","vocab"]]);
    }
    for (const source of grammarSources) {
      const bookLevel = sourceBookLevel(source);
      if (bookLevel && bookLevel !== level) continue;
      const count = ALL_BUNPO_SENSES.filter(g => (bookLevel || g.levels.includes(level as never)) && g.sources.includes(source)).length;
      add(grammarLabels[source], level, "Bunpo", source, count, "mẫu", [["Ngữ pháp","bunpo","bunpo"],["Flashcard","flashcards","bunpo"]]);
    }
    for (const [source, title] of Object.entries(BOOK_LABELS)) {
      if (BOOK_LEVELS[source] !== level) continue;
      add(title, level, "Luyện đề", source, ALL_QUIZBOOK.filter(q => q.book === source).length, "câu", [["Luyện đề","quizBook","quiz"]]);
    }
    for (const book of new Set(ALL_READING.filter(p => p.level === level).map(p => p.book))) {
      const passages = ALL_READING.filter(p => p.level === level && p.book === book);
      add(readingLabels[book] || book, level, "Đọc hiểu", book, passages.length, "bài", [["Luyện đọc","reading","reading"]]);
    }
    for (const book of new Set(ALL_LISTENING.filter(q => q.level === level).map(q => q.book))) {
      const questions = ALL_LISTENING.filter(q => q.level === level && q.book === book);
      add(listeningLabels[book] || book, level, "Nghe hiểu", book, questions.length, "câu", [["Luyện nghe","listening","listening"]]);
    }
    for (const exam of ALL_EXAMS.filter(e => e.level === level)) {
      const count = exam.papers.reduce((sum, paper) => sum + paper.questions.length, 0);
      result.push({ id: "exam~" + exam.id, searchText: [exam.examLabel, exam.id, level, "JLPT đề thi"].join(" "),
        title: exam.examLabel, level, category: "Đề JLPT", count, unit: "câu",
        actions: [{ label: "Mở đề", screen: "exams", target: exam.id }] });
    }
  }
  for (const [source, set] of Object.entries(KANJI_STUDY_SETS)) {
    if (source.startsWith("Soumatome-N1-") && source !== "Soumatome-N1-index") continue;
    add(set.label + " · nhiều cấp JLPT", set.level, "Kanji", source, set.ids.length, "chữ", [["Kanji","kanji","kanji"],["Flashcard","flashcards","kanji"]]);
  }
  result.push({ id: "gokaku-n1", searchText: "Gokaku Dekiru N1 合格できる luyện đề",
    title: "Gokaku Dekiru N1 · luyện theo trang", level: "N1", category: "Luyện đề",
    count: gokakuSections.reduce((n, s) => n + s.answers.length, 0), unit: "câu",
    actions: [{ label: "Luyện theo trang", screen: "quizBook", target: materialTarget("quiz", "gokaku-n1", "N1") }] });
  for (const material of result) {
    const study = material.actions.map(action => textbookLinks[action.target]).find(Boolean);
    if (study) material.actions.unshift({ label: "Học theo bài", screen: "textbookStudy", target: study });
  }
  return result;
}
function normalize(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
}
export function MaterialLibraryScreen({ onOpen }: { onOpen: (screen: Screen, target: string) => void }) {
  const materials = useMemo(catalog, []);
  const [filters] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("material-library-filters") || "{}") as { level?: string; category?: string; query?: string }; }
    catch { return {}; }
  });
  const [level, setLevel] = useState(filters.level ?? "Tất cả");
  const [category, setCategory] = useState(filters.category ?? "Tất cả");
  const [query, setQuery] = useState(filters.query ?? "");
  useEffect(() => {
    try { sessionStorage.setItem("material-library-filters", JSON.stringify({ level, category, query })); } catch { /* Storage may be unavailable. */ }
  }, [level, category, query]);
  const filtered = materials.filter(m => (level === "Tất cả" || m.level === level) && (category === "Tất cả" || m.category === category) && normalize(m.searchText).includes(normalize(query.trim())));
  const chip = "rounded-full border border-border px-3 py-1.5 text-sm";
  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-5">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold"><BookOpen /> Thư viện tài liệu</h1><p className="text-sm text-muted-foreground">Tìm bộ sách theo cấp độ và mở chức năng học.</p></header>
    <label className="relative block"><Search className="absolute left-3 top-3 text-muted-foreground" size={18}/><input className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3" placeholder="Tìm tên sách, ví dụ Tango N1" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="flex flex-wrap gap-2">{["Tất cả", ...levels].map(l => <button key={l} className={chip + (level === l ? " bg-primary text-primary-foreground" : "")} aria-pressed={level === l} onClick={() => setLevel(l)}>{l}</button>)}</div>
    <div className="flex flex-wrap gap-2">{["Tất cả","Goi","Kanji","Bunpo","Luyện đề","Đọc hiểu","Nghe hiểu","Đề JLPT"].map(c => <button key={c} className={chip + (category === c ? " bg-primary text-primary-foreground" : "")} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}</div>
    {(level === "Tất cả" || level === "N1") && <aside className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      Một số dữ liệu N1 còn cần đối chiếu với sách. Gokaku có trang gốc, kịch bản và đáp án nghe. Audio CD chưa có trong ứng dụng.
    </aside>}
    <p className="text-sm text-muted-foreground">{filtered.length} bộ tài liệu</p>
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(m => {
      const cover = materialCover(m.id);
      return <article key={m.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-card p-4">
        <div className="min-w-0 flex-1 space-y-3">
          <div className="text-xs font-semibold text-primary">{m.level} · {m.category}</div><h2 className="break-words font-semibold">{m.title}</h2><p className="text-sm text-muted-foreground">{m.count.toLocaleString("vi-VN")} {m.unit}</p>
          <div className="flex flex-wrap gap-2">{m.actions.map(a => <button key={a.label} className={chip + " text-primary"} onClick={() => onOpen(a.screen, a.target)}>{a.label} →</button>)}</div>
        </div>
        {cover && <img src={cover} alt="" loading="lazy" width={300} height={420} className="aspect-[5/7] w-[68px] shrink-0 rounded-md border border-border object-contain shadow-sm sm:w-[76px]" />}
      </article>;
    })}</section>
    {!filtered.length && <p>Không tìm thấy tài liệu phù hợp.</p>}
  </main>;
}
