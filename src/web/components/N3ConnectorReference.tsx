import { N3_CONNECTOR_GROUPS } from "../data/n3Connectors.ts";

export function N3ConnectorReference({ onOpenVocab }: { onOpenVocab?: (vocabId: string) => void }) {
  return (
    <section className="mt-4 space-y-3" aria-labelledby="n3-connectors-heading">
      <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm leading-relaxed text-sky-900">
        <h2 id="n3-connectors-heading" className="font-bold">Ôn nhanh liên từ và cụm nối câu N3</h2>
        <p className="mt-1">Khi gặp chỗ trống, đọc câu trước và câu sau rồi xác định quan hệ giữa chúng. Ý sau là bước kế tiếp, ý bổ sung hay một lưu ý? Chọn theo chức năng đó.</p>
      </div>
      {N3_CONNECTOR_GROUPS.map((group, index) => (
        <details key={group.title} open={index === 0} className="rounded-xl border border-neutral-200 px-3">
          <summary className="cursor-pointer py-3 text-sm font-semibold text-neutral-800">{group.title}</summary>
          <p className="mb-2 text-sm text-neutral-600">{group.tip}</p>
          <ul>
            {group.rows.map((row) => (
              <li key={row.word} className="grid gap-2 border-t border-neutral-100 py-3 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] sm:gap-4">
                <div className="min-w-0 space-y-1">
                  <p className="font-bold text-sky-800" lang="ja">{row.word}{row.reading ? <span className="ml-2 text-xs font-normal text-neutral-600">{row.reading}</span> : null}</p>
                  <p className="text-sm font-semibold text-neutral-800">{row.meaning}</p>
                  <p className="text-xs leading-relaxed text-neutral-600">{row.tip}</p>
                </div>
                <div className="min-w-0 space-y-1 rounded-lg bg-neutral-50 px-2.5 py-1.5">
                  <p lang="ja" className="text-sm leading-relaxed text-neutral-800">{row.exampleBefore}<strong className="text-sky-800">{row.word}</strong>{row.exampleAfter}</p>
                  <p className="text-xs leading-relaxed text-neutral-600">{row.exampleVi}</p>
                  {row.vocabId && onOpenVocab ? (
                    <button type="button" onClick={() => onOpenVocab(row.vocabId!)} className="min-h-8 text-xs font-semibold text-sky-700 underline">
                      Mở thẻ từ vựng
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </details>
      ))}
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-sky-700">
        <a href="https://www.facebook.com/groups/864614342722253/posts/1161324396384578/" target="_blank" rel="noopener noreferrer" className="underline">Danh sách trong bài Facebook</a>
        <a href="https://www.jpf.go.jp/j/project/japanese/teach/tsushin/research/200908.html" target="_blank" rel="noopener noreferrer" className="underline">Tham khảo cách dùng từ nối</a>
      </p>
    </section>
  );
}
