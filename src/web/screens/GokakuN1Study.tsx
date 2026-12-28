import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import rawSections from "../../data/gokaku-n1-sections.json";
import listeningSections from "../../data/gokaku-n1-listening.json";
import { recordAnswer } from "../../popup/progressState.ts";

type Section = { mode: string; section: number; startPage: number; endPage: number; firstNumber: number; answers: number[]; labels?: string[] };
const writtenSections: Section[] = rawSections;
const audioNotesSections: Section[] = listeningSections.map(s => ({ ...s, firstNumber: 1 }));
const labels = ["漢字の読み", "文脈規定", "言い換え類義", "用法", "文法形式", "文の組み立て", "文章の文法", "短文", "中文", "長文", "統合理解", "主張理解", "情報検索"];
const tips = [
  "Đọc từ được gạch dưới trong ngữ cảnh, chú ý âm dài và âm đục.",
  "Dựa vào cả câu để chọn từ phù hợp về nghĩa và cách kết hợp.",
  "Tìm cách diễn đạt có nghĩa gần nhất với phần được gạch dưới.",
  "So sánh cách dùng từ trong từng câu, chú ý chủ thể và ngữ cảnh.",
  "Xét cấu trúc trước và sau chỗ trống để chọn mẫu ngữ pháp.",
  "Sắp xếp các mảnh thành câu hoàn chỉnh rồi xác định vị trí ★.",
  "Đọc cả đoạn để xác định liên kết và mẫu ngữ pháp phù hợp.",
  "Tìm ý chính hoặc lý do trong đoạn ngắn.",
  "Theo dõi lập luận và các từ nối giữa các đoạn.",
  "Đọc bố cục toàn bài và xác định quan điểm tác giả.",
  "Đối chiếu các văn bản trước khi chọn đáp án.",
  "Phân biệt ý kiến chính của tác giả với ví dụ minh họa.",
  "Đối chiếu điều kiện trong bảng hoặc thông báo với câu hỏi.",
];

type Saved = { section: number; page: number; question: number; answers: Record<string, number> };
function readSaved(sections: Section[], storageKey: string): Saved {
  const initial: Saved = { section: 0, page: sections[0].startPage, question: 0, answers: {} };
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || "null") as Saved | null;
    if (!value || !sections[value.section]) return initial;
    const s = sections[value.section];
    return { ...value, page: Math.max(s.startPage, Math.min(s.endPage, value.page)), question: Math.max(0, Math.min(s.answers.length - 1, value.question)), answers: value.answers || {} };
  } catch { return initial; }
}
export function GokakuN1Study({ sectionTarget, onOpenSection }: {
  sectionTarget?: string;
  onOpenSection?: (target: string) => void;
}) {
  const [, requestedView, requestedIndex] = sectionTarget?.split("~") ?? [];
  const [view, setView] = useState<"written" | "listening">(requestedView === "listening" ? "listening" : "written");
  return <div className="mx-auto max-w-5xl px-4 pt-4 md:px-6">
    <nav aria-label="Phần sách Gokaku" className="flex flex-wrap gap-2">
      {(["written", "listening"] as const).map(v => <button key={v} type="button" aria-pressed={view === v}
        onClick={() => setView(v)} className={"rounded-xl border px-4 py-2 text-sm font-semibold " + (view === v ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card")}>
        {v === "written" ? "Chữ và đọc" : "Transcript nghe"}
      </button>)}
    </nav>
    <GokakuPageStudy key={view} listening={view === "listening"}
      initialSection={requestedView === view ? Number(requestedIndex) : undefined} onOpenSection={onOpenSection} />
  </div>;
}
function GokakuPageStudy({ listening, initialSection, onOpenSection }: {
  listening: boolean;
  initialSection?: number;
  onOpenSection?: (target: string) => void;
}) {
  const sections = listening ? audioNotesSections : writtenSections;
  const storageKey = listening ? "gokaku-n1-listening-v1" : "gokaku-n1-study-v1";
  const [state, setState] = useState<Saved>(() => {
    const saved = readSaved(sections, storageKey);
    if (initialSection === undefined || !sections[initialSection]) return saved;
    return { ...saved, section: initialSection, page: sections[initialSection].startPage, question: 0 };
  });
  const [expanded, setExpanded] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const section = sections[state.section];
  const number = section.labels?.[state.question] ?? String(section.firstNumber + state.question);
  const key = section.mode + "-" + section.section + "-" + number;
  const selected = state.answers[key];
  const correct = section.answers[state.question];
  const image = import.meta.env.BASE_URL + "study/gokaku-n1/page-" + String(state.page).padStart(3, "0") + ".webp";
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { setSaveError(true); }
  }, [state]);
  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setExpanded(false); setZoomed(false); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);
  function selectSection(index: number) {
    setState(s => ({ ...s, section: index, page: sections[index].startPage, question: 0 }));
  }
  function movePage(delta: number) {
    setState(s => ({ ...s, page: Math.max(section.startPage, Math.min(section.endPage, s.page + delta)) }));
  }
  function answer(value: number) {
    if (selected !== undefined) return;
    setState(s => ({ ...s, answers: { ...s.answers, [key]: value } }));
    void recordAnswer("gokaku-n1-" + (listening ? "listening-" : "") + key, value === correct, "quiz", ["quiz"]).catch(() => setSaveError(true));
  }
  const button = "rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-40";
  function answerControls() {
    return <>
      <div className="mt-2 grid grid-cols-4 gap-2">{[1,2,3,4].map(n => <button key={n} type="button" aria-label={"Chọn đáp án " + n} disabled={selected !== undefined} onClick={() => answer(n)}
        className={"rounded-lg border py-2 font-semibold " + (selected !== undefined && n === correct ? "border-emerald-500 bg-emerald-100 text-emerald-900" : selected === n ? "border-rose-500 bg-rose-100 text-rose-900" : "border-border")}>{n}</button>)}</div>
      {selected !== undefined && <div className="mt-2 space-y-1 rounded-xl bg-muted p-3 text-sm">
        <p className="font-semibold">{selected === correct ? "Chính xác" : "Chưa đúng"} · Đáp án {correct}</p>
        <p className="text-muted-foreground">Đối chiếu đáp án cuối sách. Chưa có giải thích tiếng Việt cho câu này.</p>
        <button className={button} onClick={() => setState(s => { const answers = { ...s.answers }; delete answers[key]; return { ...s, answers }; })}>Làm lại</button>
      </div>}
    </>;
  }
  return <main className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
    {onOpenSection && <button className="rounded-lg border border-border px-3 py-2 text-sm text-primary"
      onClick={() => onOpenSection(["gokaku-section", listening ? "listening" : "written", state.section].join("~"))}>
      {listening ? "Mở phần nghe đang chọn" : "Mở bài luyện đề đang chọn"} →
    </button>}
    <header><h1 className="text-2xl font-bold">Gokaku Dekiru N1</h1>
      <p className="text-sm text-muted-foreground">{listening ? "Transcript và đáp án nghe · 120 mục" : "Luyện theo trang sách · 289 câu luyện tập và 71 câu tổng ôn"}</p></header>
    <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">{listening ? "Xem kịch bản nghe theo trang và đối chiếu đáp án cuối sách. Chưa có audio CD tương ứng." : "Đọc trang gốc, chọn số câu in trên trang rồi chọn đáp án. Đáp án lấy từ cuối sách."}</p>
    <label className="block text-sm font-medium">Phần và dạng câu
      <select className="mt-1 block w-full rounded-xl border border-border bg-background p-3" value={state.section} onChange={e => selectSection(Number(e.target.value))}>
        {sections.map((s, i) => <option key={i} value={i}>{s.mode === "practice" ? "Luyện tập" : "Tổng ôn"} · 問題{s.section} · {listening ? "聴解" : labels[s.section - 1]}</option>)}
      </select>
    </label>
    {!listening && <p className="text-sm text-muted-foreground">Gợi ý dạng câu · {tips[section.section - 1]}</p>}
    <section className="sticky top-14 z-10 rounded-xl border border-border bg-card p-3 shadow-sm md:hidden">
      <label className="flex items-center justify-between gap-2 text-sm font-semibold">Câu trên trang
        <select className="rounded-lg border border-border bg-background p-2" value={state.question}
          onChange={e => setState(s => ({ ...s, question: Number(e.target.value) }))}>
          {section.answers.map((_, i) => <option key={i} value={i}>Câu {section.labels?.[i] ?? section.firstNumber + i}</option>)}
        </select>
      </label>
      {answerControls()}
    </section>
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_270px]">
      <section className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className={button} disabled={state.page === section.startPage} onClick={() => movePage(-1)}><ChevronLeft size={16} className="inline"/> Trang trước</button>
          <select aria-label="Chọn trang sách" className="rounded-lg border border-border bg-background p-2 text-sm" value={state.page} onChange={e => setState(s => ({ ...s, page: Number(e.target.value) }))}>
            {Array.from({ length: section.endPage - section.startPage + 1 }, (_, i) => section.startPage + i).map(p => <option key={p} value={p}>PDF trang {p}</option>)}
          </select>
          <button className={button} disabled={state.page === section.endPage} onClick={() => movePage(1)}>Trang sau <ChevronRight size={16} className="inline"/></button>
        </div>
        <button type="button" className="relative block w-full overflow-hidden rounded-xl border border-border bg-white" onClick={() => setExpanded(true)} aria-label="Phóng to trang sách">
          <img src={image} alt={"Trang sách Gokaku N1 " + state.page} className="block h-auto w-full" />
          <span className="absolute right-2 top-2 rounded-lg bg-black/65 p-2 text-white"><Expand size={16}/></span>
        </button>
      </section>
      <aside className="hidden space-y-4 rounded-2xl border border-border bg-card p-4 md:block">
        <div><h2 className="font-semibold">Chọn câu trên trang</h2><p className="text-xs text-muted-foreground">Số câu theo đúng trang sách.</p></div>
        <div className="grid grid-cols-6 gap-1.5">
          {section.answers.map((_, i) => {
            const n = section.labels?.[i] ?? String(section.firstNumber + i);
            const done = state.answers[section.mode + "-" + section.section + "-" + n];
            return <button key={n} type="button" aria-pressed={i === state.question}
              className={"rounded-md border py-1.5 text-sm " + (i === state.question ? "border-primary bg-primary text-primary-foreground" : done !== undefined ? "border-emerald-400 bg-emerald-50 text-emerald-900" : "border-border")}
              onClick={() => setState(s => ({ ...s, question: i }))}>{n}</button>;
          })}
        </div>
        <div><h2 className="font-semibold">Câu {number} · Chọn đáp án</h2>
          {answerControls()}
        </div>
        {saveError && <p className="text-sm text-rose-600">Không lưu được một phần tiến độ trên thiết bị.</p>}
      </aside>
    </div>
    {expanded && <div role="dialog" aria-modal="true" aria-label="Trang sách phóng to" className="fixed inset-0 z-50 overflow-auto bg-neutral-950/95 p-3">
      <div className="sticky top-0 z-10 flex justify-end gap-2"><button className="rounded-lg bg-white px-3 py-2 text-black" onClick={() => setZoomed(v => !v)}>{zoomed ? "Thu nhỏ" : "Phóng to"}</button>
        <button className="rounded-lg bg-white p-2 text-black" onClick={() => { setExpanded(false); setZoomed(false); }} aria-label="Đóng"><X size={20}/></button></div>
      <img src={image} alt={"Trang sách " + state.page} className={zoomed ? "h-auto w-[max(100%,900px)] max-w-none bg-white" : "mx-auto h-auto w-full max-w-6xl bg-white"} />
    </div>}
  </main>;
}
