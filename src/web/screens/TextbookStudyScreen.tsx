import { useMemo, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Check } from "lucide-react";
import tettei from "../../data/vocab-tettei-n1.json";
import soumatome from "../../data/soumatome-n1-kanji-index.json";
import { findKanjiById } from "../../popup/kanjiState.ts";
import type { Screen } from "../../popup/screens.ts";
import { GokakuN1Study } from "./GokakuN1Study.tsx";
import { additionalBooks, AdditionalTextbookStudy, extraBookTarget } from "./AdditionalTextbookStudy.tsx";

type Book = "tettei" | "soumatome" | "gokaku";
const levels = ["N5", "N4", "N3", "N2", "N1"] as const;
type Level = (typeof levels)[number];
const bookLevels: Record<Book, Level> = { tettei: "N1", soumatome: "N1", gokaku: "N1" };
type Progress = Record<string, number[]>;
const books: Record<Book, string> = { tettei: "Tettei N1", soumatome: "Sou Matome Kanji N1", gokaku: "Gokaku Dekiru N1" };
const covers: Record<Book, string> = { tettei: "tettei-n1", soumatome: "soumatome-n1-kanji", gokaku: "gokaku-n1" };
const words = tettei.words;
const entries = soumatome.entries;
const lessons = [...new Set(words.map(word => word.lesson))].sort((a, b) => a - b);
const storageKey = "nihongo-textbook-study-v1";

function readProgress(): Progress {
  try {
    return JSON.parse(localStorage.getItem(storageKey) || "{}") as Progress;
  } catch {
    return {};
  }
}

export function TextbookStudyScreen({ initialBook, onOpen, onSelectBook }: {
  initialBook?: string;
  onOpen: (screen: Screen, target?: string, options?: { senseId?: string }) => void;
  onSelectBook?: (target: string) => void;
}) {
  const [book, setBook] = useState<Book>(() => {
    const name = initialBook?.split("~")[0];
    return name === "soumatome" || name === "gokaku" ? name : "tettei";
  });
  const [extraId, setExtraId] = useState<string | undefined>(() => initialBook?.startsWith("extra-book~") ? initialBook.split("~")[1] : undefined);
  const [level, setLevel] = useState<Level | "all">(() => {
    const extra = additionalBooks.find(b => extraBookTarget(b.id) === initialBook);
    return extra?.level as Level | undefined ?? "all";
  });
  const visibleBooks = (Object.keys(books) as Book[]).filter(b => level === "all" || bookLevels[b] === level);
  const visibleExtra = additionalBooks.filter(b => level === "all" || (b.levels ?? [b.level]).includes(level));
  const extra = visibleExtra.find(b => b.id === extraId);
  const [progress, setProgress] = useState<Progress>(readProgress);
  const [page, setPage] = useState(0);
  const [showMeaning, setShowMeaning] = useState(true);
  const sections = useMemo(() => {
    if (book !== "soumatome") return lessons.map(n => ({ label: `Bài ${n}`, number: n, day: 0 }));
    const result: { label: string; number: number; day: number }[] = [];
    for (let week = 1; week <= 8; week++) {
      const days = [...new Set(entries.filter(e => "week" in e && e.week === week)
        .map(e => "day" in e ? e.day ?? 0 : 0))].sort((a, b) => (a || 99) - (b || 99));
      for (const day of days) result.push({ label: `Tuần ${week} · ${day ? `Ngày ${day}` : "Ôn tập"}`, number: week, day });
    }
    result.push({ label: "Chưa xác định tuần", number: 0, day: 0 });
    return result;
  }, [book]);
  const [section, setSection] = useState(() => {
    const [, number, day] = initialBook?.split("~") ?? [];
    if (number === undefined) return 0;
    return Math.max(0, sections.findIndex(s => s.number === Number(number) && s.day === Number(day)));
  });
  const current = sections[section] ?? sections[0];
  const kanji = book === "soumatome" ? entries.filter(e => {
    const week = "week" in e ? e.week : 0;
    const day = "day" in e ? e.day : 0;
    return week === current.number && day === current.day;
  }).map(e => findKanjiById(e.id)).filter(k => k !== undefined) : [];
  const vocab = book === "tettei" ? words.filter(w => w.lesson === current.number) : [];
  const count = book === "tettei" ? vocab.length : kanji.length;
  const pageSize = 20;
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const completed = progress[book] ?? [];
  function selectBook(next: Book) {
    setExtraId(undefined);
    onSelectBook?.(next);
    setBook(next);
    const last = progress[next]?.at(-1) ?? 0;
    setSection(next === "tettei" ? Math.max(0, lessons.indexOf(last)) : 0);
    setPage(0);
  }
  function selectSection(index: number) {
    setSection(index);
    setPage(0);
  }
  function markComplete() {
    const next = { ...progress, [book]: [...new Set([...completed, section])] };
    setProgress(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Storage unavailable */ }
  }
  const button = "rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40";
  return <main className="mx-auto max-w-5xl space-y-4 px-3 py-4 md:px-6">
    <header><h1 className="flex items-center gap-2 text-2xl font-bold"><BookOpen /> Học theo giáo trình</h1></header>
    <div className="flex flex-wrap gap-2" aria-label="Lọc cấp độ">
      {(["all", ...levels] as const).map(l => <button key={l} type="button" aria-pressed={level === l}
        className={`rounded-full border px-3 py-1.5 text-sm ${level === l ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
        onClick={() => { setLevel(l); setPage(0); setExtraId(undefined); }}>
        {l === "all" ? "Tất cả" : l}
      </button>)}
    </div>
    {visibleBooks.length === 0 && visibleExtra.length === 0 && <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">Chưa có giáo trình {level} trong mục này.</p>}
    <div className="grid gap-2 sm:grid-cols-2">
      {visibleBooks.map(b => <button key={b} onClick={() => selectBook(b)} aria-pressed={!extra && book === b}
        className={`flex items-center gap-3 rounded-xl border p-3 text-left ${!extra && book === b ? "border-primary bg-primary/5" : "border-border bg-card"}`}>
        <img className="h-16 w-11 rounded object-contain" alt="" src={`${import.meta.env.BASE_URL}book-covers/${covers[b]}.webp`} />
        <span><strong className="block">{books[b]}</strong><span className="text-sm text-muted-foreground">N1 · {b === "tettei" ? "Từ vựng" : b === "soumatome" ? "Kanji" : "Luyện đề"}</span></span>
      </button>)}
    </div>
    {visibleExtra.length > 0 && <label className="block rounded-xl border border-border bg-card p-3 text-sm">
      Giáo trình khác · {visibleExtra.length} bộ
      <select className="mt-2 block w-full rounded-lg border border-border bg-background p-2" value={extra?.id ?? ""}
        onChange={e => {
          setExtraId(e.target.value || undefined);
          if (e.target.value) onSelectBook?.(extraBookTarget(e.target.value));
        }}>
        <option value="">Chọn giáo trình</option>
        {visibleExtra.map(b => <option key={b.id} value={b.id}>{b.level} · {b.title}</option>)}
      </select>
    </label>}
    {extra && <AdditionalTextbookStudy key={extra.id} book={extra} onOpen={(screen, id) => {
      if (id?.startsWith("extra~")) onOpen(screen, id);
      else onOpen(screen, id);
    }} />}
    {!extra && visibleBooks.includes(book) && book === "gokaku" && <GokakuN1Study key={initialBook} sectionTarget={initialBook?.startsWith("gokaku~") ? initialBook.replace(/^gokaku~/, "gokaku-section~") : undefined} onOpenSection={target => onOpen("quizBook", target)} />}
    {!extra && visibleBooks.includes(book) && book !== "gokaku" && <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">{books[book]}</h2>
        <span className="text-sm text-muted-foreground">{completed.length}/{sections.length} phần đã học</span>
      </div>
      <label className="block text-sm">Chọn bài
        <select className="mt-1 block w-full rounded-lg border border-border bg-background p-2" value={section}
          onChange={e => selectSection(Number(e.target.value))}>
          {sections.map((s, i) => <option key={i} value={i}>{s.label}{completed.includes(i) ? " ✓" : ""}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button className={button} disabled={section === 0} onClick={() => selectSection(section - 1)}><ChevronLeft size={16} className="inline"/> Trước</button>
        <button className={button} disabled={section === sections.length - 1} onClick={() => selectSection(section + 1)}>Tiếp <ChevronRight size={16} className="inline"/></button>
        <button className={button} onClick={() => setShowMeaning(v => !v)}>{showMeaning ? "Ẩn nghĩa" : "Hiện nghĩa"}</button>
      </div>
      <h3 className="font-semibold">{current.label} · {count} mục</h3>
      <button className={button + " text-primary"} onClick={() => onOpen(
        book === "tettei" ? "vocab" : "kanji",
        ["study", book, current.number, current.day].join("~")
      )}>Mở {book === "tettei" ? "Từ vựng" : "Kanji"} của bài →</button>
      {book === "soumatome" && <p className="text-sm text-muted-foreground">Một số chữ được xếp theo tuần tham chiếu hoặc xuất hiện trong ví dụ. Các chữ chưa xác định tuần nằm ở cuối danh sách.</p>}
      <div className="grid gap-2 sm:grid-cols-2">
        {vocab.slice(page * pageSize, (page + 1) * pageSize).map(w => <div key={w.id} className="rounded-xl border border-border p-3">
          <div className="text-lg font-semibold">{w.word} <span className="text-sm font-normal text-muted-foreground">{w.reading}</span></div>
          {showMeaning && <p className="text-sm">{w.meaningVi}</p>}
          {w.example && <p className="mt-2 text-sm">{w.example}</p>}
          {showMeaning && w.exampleVi && <p className="text-sm text-muted-foreground">{w.exampleVi}</p>}
          <button className="mt-2 text-xs text-primary" onClick={() => onOpen("vocab", w.id)}>Mở thẻ →</button>
        </div>)}
        {kanji.slice(page * pageSize, (page + 1) * pageSize).map(k => <div key={k.id} className="rounded-xl border border-border p-3">
          <div className="text-2xl font-semibold">{k.character} <span className="text-sm text-primary">{k.hanViet.join(" · ")}</span></div>
          <p className="text-sm text-muted-foreground">On {k.readings.on.join("、")} · Kun {k.readings.kun.join("、")}</p>
          {showMeaning && <p className="text-sm">{k.meanings.vi.join(", ")}</p>}
          <button className="mt-2 text-xs text-primary" onClick={() => onOpen("kanji", k.id)}>Mở thẻ →</button>
        </div>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={button} disabled={!page} onClick={() => setPage(p => p - 1)}>Trang trước</button>
        <span className="text-sm">{page + 1}/{pageCount}</span>
        <button className={button} disabled={page + 1 >= pageCount} onClick={() => setPage(p => p + 1)}>Trang sau</button>
        <button className={button} onClick={markComplete}><Check size={16} className="inline"/> {completed.includes(section) ? "Đã học" : "Đánh dấu đã học"}</button>
      </div>
    </section>}
  </main>;
}
