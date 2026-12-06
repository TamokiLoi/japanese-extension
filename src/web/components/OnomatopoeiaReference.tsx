import { useState } from "react";
import source from "../../data/vocab-tu-lay.json";
import { ONOMATOPOEIA_REVIEW_GROUPS } from "../data/onomatopoeiaReview.ts";
import { Card } from "./ui/card.tsx";

const words = new Map(source.words.map((word) => [word.id, word]));
const reviewRows = new Map(ONOMATOPOEIA_REVIEW_GROUPS.flatMap((group) => group.rows.map((row) => [row.id as string, row] as const)));
const PAGE_SIZE = 24;

function normalizeQuery(value: string) {
  return value.normalize("NFKC")
    .replace(/[ァ-ヶ]/gu, (char) => String.fromCharCode(char.charCodeAt(0) - 96))
    .normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase().replace(/đ/gu, "d").trim();
}

export function OnomatopoeiaReference() {
  const [view, setView] = useState<"groups" | "lookup">("groups");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const normalizedQuery = normalizeQuery(query);
  const matches = source.words.filter((word) => {
    const reviewMeaning = reviewRows.get(word.id)?.meaning;
    return [word.word, word.reading, word.meaningVi, reviewMeaning].some((value) => value && normalizeQuery(value).includes(normalizedQuery));
  });

  return (
    <section className="mt-4 space-y-3" aria-labelledby="onomatopoeia-heading">
      <div>
        <h2 id="onomatopoeia-heading" className="text-base font-bold text-neutral-800">Ôn nhanh từ láy</h2>
        <p className="mt-1 text-sm leading-relaxed text-neutral-600">
          Từ tượng thanh gợi âm thanh, như <span lang="ja">ざあざあ</span> gợi tiếng mưa lớn. Từ tượng thái gợi trạng thái hoặc cảm giác, như <span lang="ja">わくわく</span> khi háo hức.
        </p>
      </div>
      <div role="group" aria-label="Cách ôn từ láy" className="flex flex-wrap gap-2">
        {([{ id: "groups", label: "So sánh theo nhóm" }, { id: "lookup", label: `Tra ${source.words.length} từ` }] as const).map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
            className={`min-h-10 rounded-lg border px-3 text-sm font-medium ${view === id ? "border-sky-300 bg-sky-50 text-sky-800" : "border-neutral-200 text-neutral-600 hover:bg-neutral-100"}`}>
            {label}
          </button>
        ))}
      </div>
      {view === "groups" ? ONOMATOPOEIA_REVIEW_GROUPS.map((group, index) => (
        <details key={group.title} open={index === 0} className="rounded-xl border border-neutral-200 px-3">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-neutral-800">{group.title}</summary>
          <ul>
            {group.rows.map((row) => {
              const word = words.get(row.id);
              if (!word) return null;
              return (
                <li key={row.id} className="grid gap-1.5 border-t border-neutral-100 py-3 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] sm:gap-4">
                  <div>
                    <p lang="ja" className="font-bold text-sky-800">{word.word}</p>
                    <p className="text-sm font-semibold text-neutral-800">{row.meaning}</p>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-600">{row.note}</p>
                  </div>
                  <div className="rounded-lg bg-neutral-50 px-2.5 py-1.5">
                    <p lang="ja" className="text-sm leading-relaxed text-neutral-800">{row.example}</p>
                    <p className="text-xs leading-relaxed text-neutral-600">{row.translation}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      )) : (
        <Card className="gap-2 rounded-xl border-neutral-200 p-3 ring-0">
          <label htmlFor="onomatopoeia-query" className="text-xs font-semibold text-neutral-600">Tìm từ, cách đọc hoặc nghĩa</label>
          <input id="onomatopoeia-query" type="search" value={query}
            onChange={(event) => { setQuery(event.target.value); setLimit(PAGE_SIZE); }}
            className="min-h-10 w-full rounded-lg border border-neutral-200 bg-transparent px-3 text-sm text-neutral-800"
            placeholder="Ví dụ: ドキドキ, いろいろ, hoi hop" />
          <p className="text-xs text-neutral-500" role="status">{matches.length ? `Hiện ${Math.min(limit, matches.length)}/${matches.length} từ` : "Không tìm thấy từ phù hợp."}</p>
          <ul className="divide-y divide-neutral-100">
            {matches.slice(0, limit).map((word) => (
              <li key={word.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-2 text-sm">
                <strong lang="ja" className="text-sky-800">{word.word}</strong>
                {word.reading && word.reading !== word.word ? <span lang="ja" className="text-xs text-neutral-500">{word.reading}</span> : null}
                <span className="text-neutral-700">{reviewRows.get(word.id)?.meaning ?? word.meaningVi}</span>
              </li>
            ))}
          </ul>
          {limit < matches.length ? (
            <button type="button" onClick={() => setLimit((count) => count + PAGE_SIZE)} className="min-h-10 self-start rounded-lg border border-neutral-200 px-3 text-sm font-semibold text-neutral-700">Xem thêm</button>
          ) : null}
        </Card>
      )}
      <a href="https://www2.ninjal.ac.jp/Onomatope/column/nihongo_1.html" target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-medium text-sky-700 underline">
        Tham khảo về từ tượng thanh và tượng thái
      </a>
    </section>
  );
}
