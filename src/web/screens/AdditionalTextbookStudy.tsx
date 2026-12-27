import { useState } from "react";
import rawCatalog from "../../data/textbook-catalog.json";
import type { Screen } from "../../popup/screens.ts";
import { ALL_VOCAB, MIMIKARA_N2_GOI_LESSONS, mimikaraGoiN2LessonCards } from "../../popup/vocabState.ts";
import { BUNPO_N2_BOOKS, findBunpoSense, TRY_N3_CHAPTERS } from "../../popup/bunpoState.ts";

type Item = { id: string; title: string; detail: string; reading?: string; senseId?: string; unavailable?: boolean };
type Open = (screen: Screen, id?: string, options?: { senseId?: string }) => void;
type Book = { id: string; title: string; level: string; levels?: string[]; screen: Screen; target: string; sections: { label: string; items: Item[] }[] };
const indexedBooks = (rawCatalog as Book[]).map(book => book.target === "lib~bunpo~try-n3~N3" ? {
  ...book,
  sections: TRY_N3_CHAPTERS.map(chapter => ({
    label: `Bài ${chapter.chapter} · ${chapter.titleVi}`,
    items: (chapter.grammarRefs ?? []).flatMap(ref => {
      const found = findBunpoSense(ref.grammarId, ref.senseId);
      return found ? [{ id: found.grammar.id, senseId: found.sense.id, title: found.grammar.pattern, detail: found.sense.meaningVi }] : [];
    }),
  })).filter(chapter => chapter.items.length > 0),
} : book);
export const additionalBooks: Book[] = [
  ...indexedBooks,
  {
    id: "mimikara-n2-goi", title: "Mimi Kara Oboeru · Goi N2", level: "N2", screen: "vocab",
    target: "lib~vocab~mimikara-n2-goi~N2",
    sections: MIMIKARA_N2_GOI_LESSONS.map(lesson => ({
      label: lesson.titleJa + " · " + lesson.titleVi,
      items: mimikaraGoiN2LessonCards(lesson.id).map(card => ({
        id: card.id, title: card.word, reading: card.reading ?? undefined, detail: card.meaningVi,
      })),
    })),
  },
  ...BUNPO_N2_BOOKS.map(book => ({
    id: book.id, title: book.label, level: "N2", screen: "bunpo" as const,
    target: "lib~bunpo~" + book.id + "~N2",
    sections: book.lessons.map(lesson => ({
      label: lesson.titleJa + " · " + lesson.titleVi,
      items: (lesson.grammarRefs ?? []).flatMap(ref => {
        const found = findBunpoSense(ref.grammarId, ref.senseId);
        return found ? [{ id: found.grammar.id, senseId: found.sense.id, title: found.grammar.pattern, detail: found.sense.meaningVi }] : [];
      }),
    })),
  })),
];
export const extraBookTarget = (id: string) => "extra-book~" + id;
export const extraSectionTarget = (id: string, index: number) => ["extra", id, index].join("~");
const kind: Partial<Record<Screen, string>> = { vocab: "Từ vựng", kanji: "Kanji", bunpo: "Ngữ pháp", reading: "Đọc hiểu", listening: "Nghe hiểu", quizBook: "Luyện đề" };
const button = "rounded-lg border border-border px-3 py-2 text-sm text-primary disabled:opacity-40";

export function AdditionalTextbookStudy({ book, section, onOpen }: {
  book: Book; section?: number; onOpen: Open;
}) {
  const [index, setIndex] = useState(section ?? 0);
  const [page, setPage] = useState(0);
  const [meaning, setMeaning] = useState(true);
  const [completed, setCompleted] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem("textbook-completed-" + book.id) || "[]") as number[]; }
    catch { return []; }
  });
  const current = book.sections[index];
  if (!current) return <p>Chưa có nội dung cho bài này.</p>;
  const pageSize = 20;
  function choose(next: number) { setIndex(next); setPage(0); }
  function openItem(item: Item) {
    if (book.screen === "vocab") {
      const card = ALL_VOCAB.find(v => v.id === item.id) ?? ALL_VOCAB.find(v =>
        v.word === item.title && (!item.reading || v.reading === item.reading) && v.sources.includes(book.target.split("~")[2] as never));
      onOpen("vocab", card?.id ?? book.target);
    } else {
      onOpen(book.screen, item.id, item.senseId ? { senseId: item.senseId } : undefined);
    }
  }
  return <main className={section === undefined ? "space-y-3 rounded-2xl border border-border bg-card p-4" : "mx-auto max-w-5xl space-y-4 p-4"}>
    <div>
      {section === undefined ? <h2 className="text-xl font-semibold">{book.title}</h2> : <h1 className="text-2xl font-bold">{book.title}</h1>}
      <p className="text-sm text-muted-foreground">{book.level} · {kind[book.screen]} · {book.sections.length} phần</p>
    </div>
    <label className="block text-sm">Chọn bài
      <select className="mt-1 block w-full rounded-lg border border-border bg-background p-2" value={index} onChange={e => choose(Number(e.target.value))}>
        {book.sections.map((s, i) => <option value={i} key={i}>{s.label} · {s.items.length} mục {completed.includes(i) ? "✓" : ""}</option>)}
      </select>
    </label>
    <div className="flex flex-wrap gap-2">
      <button className={button} disabled={!index} onClick={() => choose(index - 1)}>Trước</button>
      <button className={button} disabled={index + 1 >= book.sections.length} onClick={() => choose(index + 1)}>Tiếp</button>
      <button className={button} onClick={() => setMeaning(v => !v)}>{meaning ? "Ẩn nghĩa" : "Hiện nghĩa"}</button>
      <button className={button} onClick={() => {
        const next = completed.includes(index) ? completed.filter(i => i !== index) : [...completed, index];
        setCompleted(next);
        try { localStorage.setItem("textbook-completed-" + book.id, JSON.stringify(next)); } catch { /* Storage unavailable */ }
      }}>{completed.includes(index) ? "✓ Đã học" : "Đánh dấu đã học"}</button>
      {section === undefined && <button className={button} onClick={() => onOpen(book.screen, extraSectionTarget(book.id, index))}>Mở nội dung bài →</button>}
      <button className={button} onClick={() => onOpen(book.screen, book.target)}>Mở toàn bộ sách →</button>
    </div>
    <h3 className="font-semibold">{current.label} · {current.items.length} mục</h3>
    {current.label.startsWith("Nhóm ") && <p className="text-sm text-muted-foreground">Nhóm được chia theo thứ tự dữ liệu để ôn tập. Mục này chưa có số bài gốc đã đối chiếu.</p>}
    <div className="grid gap-2 sm:grid-cols-2">
      {current.items.slice(page * pageSize, (page + 1) * pageSize).map((item, i) => <article key={item.id + i} className="rounded-xl border border-border bg-card p-3">
        <strong className="break-words">{item.title}</strong>{item.reading && <span className="ml-2 text-sm text-muted-foreground">{item.reading}</span>}
        {meaning && item.detail && <p className="mt-1 text-sm text-muted-foreground">{item.detail}</p>}
        {!item.unavailable && <button className="mt-2 text-sm text-primary" onClick={() => openItem(item)}>Mở mục học →</button>}
      </article>)}
    </div>
    <div className="flex items-center gap-2">
      <button className={button} disabled={!page} onClick={() => setPage(p => p - 1)}>Trang trước</button>
      <span className="text-sm">{page + 1}/{Math.max(1, Math.ceil(current.items.length / pageSize))}</span>
      <button className={button} disabled={(page + 1) * pageSize >= current.items.length} onClick={() => setPage(p => p + 1)}>Trang sau</button>
    </div>
  </main>;
}

export function AdditionalTextbookSection({ target, onOpen }: { target: string; onOpen: Open }) {
  const [, id, rawIndex] = target.split("~");
  const book = additionalBooks.find(b => b.id === id);
  const index = Number(rawIndex);
  if (!book || !Number.isInteger(index) || !book.sections[index]) return <p className="p-4">Không tìm thấy bài học.</p>;
  return <AdditionalTextbookStudy key={target} book={book} section={index} onOpen={onOpen} />;
}
