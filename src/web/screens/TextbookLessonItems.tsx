import tettei from "../../data/vocab-tettei-n1.json";
import soumatome from "../../data/soumatome-n1-kanji-index.json";
import { findKanjiById } from "../../popup/kanjiState.ts";
import type { Screen } from "../../popup/screens.ts";

export function TextbookLessonItems({ target, onOpen }: {
  target: string;
  onOpen: (screen: Screen, id?: string) => void;
}) {
  const [, book, rawNumber, rawDay] = target.split("~");
  const number = Number(rawNumber);
  const day = Number(rawDay);
  const words = book === "tettei" ? tettei.words.filter(w => w.lesson === number) : [];
  const kanji = book === "soumatome" ? soumatome.entries.filter(e =>
    ("week" in e ? e.week : 0) === number && ("day" in e ? e.day : 0) === day
  ).map(e => findKanjiById(e.id)).filter(k => k !== undefined) : [];
  const title = book === "tettei" ? "Tettei N1 · Bài " + number
    : number ? `Sou Matome N1 · Tuần ${number} · ${day ? "Ngày " + day : "Ôn tập"}`
    : "Sou Matome N1 · Chưa xác định tuần";
  return <main className="mx-auto max-w-5xl space-y-4 p-4">
    <h1 className="text-2xl font-bold">{title}</h1>
    <p className="text-sm text-muted-foreground">{words.length + kanji.length} mục trong bài</p>
    <div className="grid gap-2 sm:grid-cols-2">
      {words.map(w => <article key={w.id} className="rounded-xl border border-border bg-card p-3">
        <strong className="text-lg">{w.word}</strong> <span>{w.reading}</span>
        <p className="text-sm">{w.meaningVi}</p>
        <button className="mt-2 text-sm text-primary" onClick={() => onOpen("vocab", w.id)}>Mở thẻ từ vựng →</button>
      </article>)}
      {kanji.map(k => <article key={k.id} className="rounded-xl border border-border bg-card p-3">
        <strong className="text-2xl">{k.character}</strong> {k.hanViet.join(" · ")}
        <p className="text-sm">On {k.readings.on.join("、")} · Kun {k.readings.kun.join("、")}</p>
        <p className="text-sm">{k.meanings.vi.join(", ")}</p>
        <button className="mt-2 text-sm text-primary" onClick={() => onOpen("kanji", k.id)}>Mở thẻ Kanji →</button>
      </article>)}
    </div>
  </main>;
}
