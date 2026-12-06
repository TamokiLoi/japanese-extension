import { useEffect, useMemo, useState } from "react";
import { BookOpenText, Info } from "lucide-react";
import { PageHeader } from "../components/PageHeader.tsx";
import { Card } from "../components/ui/card.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.tsx";
import { JLPT_PREDICTION_ARCHIVE, type PredictionEntry, type PredictionLevel, type PredictionMonth, type PredictionSection } from "../data/jlptPredictionArchive.ts";
import { JLPT_KEIGO_GUIDE_URL, JLPT_KEIGO_ROWS } from "../data/jlptPredictionKeigo.ts";
import { OnomatopoeiaReference } from "../components/OnomatopoeiaReference.tsx";
import { N3ConnectorReference } from "../components/N3ConnectorReference.tsx";
import { sliceReadingBody } from "../../lib/passageParagraphs.ts";
import type { ReadingBodySegment } from "../../types/reading.ts";
import { annotatePredictionExplanation, parsePredictionFurigana, predictionAnswerRange, predictionReadingGlossary } from "../lib/jlptPredictionText.ts";

const LEVELS: PredictionLevel[] = ["N5", "N4", "N3", "N2", "N1"];
const YEARS = [...new Set(JLPT_PREDICTION_ARCHIVE.map((edition) => edition.year))].sort((a, b) => b - a);
const SECTIONS = [
  { id: "goi", label: "Kanji / Goi" },
  { id: "bunpo", label: "Bunpo" },
  { id: "reading", label: "Đọc hiểu" },
  { id: "listening", label: "Nghe hiểu" },
] as const;

function PredictionRuby({ segments }: { segments: readonly ReadingBodySegment[] }) {
  return <>{segments.map(({ text, furigana }, index) => (
    furigana ? <ruby key={index} lang="ja">{text}<rt className="text-[10px] font-normal text-neutral-500">{furigana}</rt></ruby> : text
  ))}</>;
}

function PredictionItem({ entry, section, editionId, markup, showFurigana, glossary }: {
  entry: PredictionEntry;
  section: PredictionSection;
  editionId: string;
  markup?: string;
  showFurigana: boolean;
  glossary: ReadonlyMap<string, string | null>;
}) {
  const needsVerification = entry.answerNeedsVerification;
  const answer = predictionAnswerRange(section, entry, editionId);
  const segments = parsePredictionFurigana(entry.ja, showFurigana ? markup : undefined);
  const explanation = showFurigana
    ? annotatePredictionExplanation(entry.explanation, glossary, segments, entry.explanationReadings)
    : [{ text: entry.explanation, furigana: null }];
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 border-b border-neutral-100 py-3 last:border-b-0 sm:gap-x-4">
      <span className="min-w-7 self-start rounded-md bg-neutral-100 px-1.5 py-0.5 text-center text-xs font-semibold text-neutral-600">{entry.number}</span>
      <div className="min-w-0 space-y-1">
        {entry.ja ? (
          <p lang="ja" className="break-words font-medium leading-relaxed text-neutral-800">
            {answer ? (
              <>
                <PredictionRuby segments={sliceReadingBody(segments, 0, answer.start)} />
                <strong className={`font-extrabold ${needsVerification ? "text-amber-800" : "text-rose-700"}`}><PredictionRuby segments={sliceReadingBody(segments, answer.start, answer.end)} /></strong>
                <PredictionRuby segments={sliceReadingBody(segments, answer.end, entry.ja.length)} />
              </>
            ) : <PredictionRuby segments={segments} />}
          </p>
        ) : <p className="text-sm text-neutral-500">Nội dung tiếng Nhật chưa rõ</p>}
        {entry.answer !== undefined ? (
          <p className={`text-xs font-medium ${needsVerification ? "text-amber-800" : "text-neutral-500"}`}>
            Lựa chọn {entry.answer}{needsVerification ? " · Cần đối chiếu" : ""}
          </p>
        ) : null}
        {entry.vi ? <p className="text-sm leading-relaxed text-neutral-700">{entry.vi}</p> : null}
        <p className="text-sm leading-relaxed text-neutral-500"><strong>Giải thích</strong> · <PredictionRuby segments={explanation} /></p>
        {entry.note ? <p className="text-xs leading-relaxed text-amber-800">{entry.note}</p> : null}
      </div>
    </li>
  );
}

function PredictionAnswers() {
  const initial = JLPT_PREDICTION_ARCHIVE[0];
  const [level, setLevel] = useState<PredictionLevel>(initial.level);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState<PredictionMonth>(initial.month);
  const [section, setSection] = useState<PredictionSection>("goi");
  const [showFurigana, setShowFurigana] = useState(false);
  const edition = JLPT_PREDICTION_ARCHIVE.find((item) => item.level === level && item.year === year && item.month === month);
  const entries = edition?.sections[section] ?? [];
  const sectionNote = edition?.sectionNotes?.[section];
  const groups = [...new Set(entries.map((entry) => entry.group))];
  const editionFurigana = edition?.furigana;
  const glossary = useMemo(() => predictionReadingGlossary(
    Object.values(editionFurigana ?? {}).flatMap((items) => Object.values(items).filter((text): text is string => !!text)),
  ), [editionFurigana]);

  return (
    <>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <div>
          <label htmlFor="prediction-level" className="mb-1 block text-xs font-semibold text-neutral-600">Cấp độ</label>
          <Select value={level} onValueChange={(value) => setLevel(value as PredictionLevel)}>
            <SelectTrigger id="prediction-level" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{LEVELS.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div>
          <label htmlFor="prediction-month" className="mb-1 block text-xs font-semibold text-neutral-600">Tháng thi</label>
          <Select value={String(month)} onValueChange={(value) => setMonth(value === "7" ? 7 : 12)}>
            <SelectTrigger id="prediction-month" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="7">Tháng 7</SelectItem><SelectItem value="12">Tháng 12</SelectItem></SelectContent>
          </Select>
        </div>
        <div>
          <label htmlFor="prediction-year" className="mb-1 block text-xs font-semibold text-neutral-600">Năm</label>
          <Select value={String(year)} onValueChange={(value) => setYear(Number(value))}>
            <SelectTrigger id="prediction-year" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{YEARS.map((item) => <SelectItem key={item} value={String(item)}>{item}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      {edition ? (
        <>
          <div className="mt-4 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">{level} · {String(month).padStart(2, "0")}/{year} · Tham khảo</p>
              <p className="mt-1">{edition.source} Ảnh chỉ ghi lại một phần nội dung. Các số lựa chọn chưa được xác minh.</p>
            </div>
          </div>
          <div role="group" aria-label="Phần ôn" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SECTIONS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={section === id}
                onClick={() => setSection(id)}
                className={`min-h-10 rounded-xl border px-2 py-2 text-sm font-semibold ${section === id ? "border-rose-300 bg-rose-50 text-rose-700" : "border-neutral-200 text-neutral-700 hover:bg-neutral-100"}`}
              >
                {label} <span className="ml-0.5 text-xs font-normal">{edition.sections[id].length}</span>
              </button>
            ))}
          </div>
          {editionFurigana ? (
            <button type="button" aria-pressed={showFurigana} onClick={() => setShowFurigana((visible) => !visible)}
              className={`mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold ${showFurigana ? "border-rose-300 bg-rose-50 text-rose-700" : "border-neutral-200 text-neutral-700 hover:bg-neutral-100"}`}>
              <BookOpenText size={16} aria-hidden="true" /> {showFurigana ? "Ẩn furigana" : "Hiện furigana"}
            </button>
          ) : null}
          {sectionNote ? (
            <p className="mt-3 text-xs leading-relaxed text-neutral-500">{sectionNote}</p>
          ) : null}
          <div className="mt-4 space-y-3">
            {groups.map((group) => (
              <Card key={`${section}-${group}`} className="gap-0 rounded-2xl border-neutral-200 px-3 py-2 ring-0 sm:px-5">
                <h2 className="border-b border-neutral-100 py-2 text-sm font-semibold text-neutral-700">
                  <span lang="ja">問題{group}</span>{edition.groupLabels[section][group] ? ` · ${edition.groupLabels[section][group]}` : ""}
                </h2>
                <ol className="m-0 list-none p-0">
                  {entries.filter((entry) => entry.group === group).map((entry) => (
                    <PredictionItem key={entry.number} entry={entry} section={section} editionId={edition.id}
                      markup={editionFurigana?.[section][section === "listening" ? `${entry.group}-${entry.number}` : String(entry.number)]}
                      showFurigana={showFurigana} glossary={glossary} />
                  ))}
                </ol>
              </Card>
            ))}
            {entries.length === 0 ? <p className="text-sm text-neutral-500">Chưa có nội dung cho phần này.</p> : null}
          </div>
        </>
      ) : (
        <Card className="mt-4 rounded-2xl border-neutral-200 p-5 text-sm text-neutral-600 ring-0">
          Chưa có tài liệu dự đoán {level} tháng {month}/{year}.
        </Card>
      )}
    </>
  );
}

function KeigoReference() {
  return (
    <section className="mt-4 space-y-3" aria-labelledby="prediction-keigo-heading">
      <div className="space-y-2">
        <h2 id="prediction-keigo-heading" className="text-base font-bold text-neutral-800">Phân biệt tôn kính ngữ và khiêm nhường ngữ</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm leading-relaxed text-sky-900">
            <h3 className="font-semibold">Tôn kính ngữ <span lang="ja">尊敬語（そんけいご）</span></h3>
            <p className="mt-1">Dùng khi nói về hành động hoặc trạng thái của người mình cần thể hiện sự kính trọng.</p>
            <p lang="ja" className="mt-2 font-semibold">先生が資料をご覧になります。</p>
            <p>Thầy cô xem tài liệu. Người xem là thầy cô.</p>
          </div>
          <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-sm leading-relaxed text-violet-900">
            <h3 className="font-semibold">Khiêm nhường ngữ <span lang="ja">謙譲語（けんじょうご）</span></h3>
            <p className="mt-1">Thường dùng cho hành động của mình hoặc phía mình để bày tỏ sự kính trọng với người liên quan hoặc người nghe.</p>
            <p lang="ja" className="mt-2 font-semibold">先生の資料を拝見します。</p>
            <p>Tôi xin xem tài liệu của thầy cô. Người xem là tôi.</p>
          </div>
        </div>
        <p className="rounded-lg bg-neutral-100 px-3 py-2 text-sm text-neutral-700"><strong>Mẹo chọn</strong> · Xác định ai làm hành động và hành động hướng đến ai. Đuôi <span lang="ja">ます</span> chỉ thể hiện sự lịch sự, có thể xuất hiện ở cả hai dạng.</p>
      </div>
      <h3 className="text-sm font-bold text-neutral-800">Bảng đối chiếu kính ngữ</h3>
      <ul className="space-y-2">
        {JLPT_KEIGO_ROWS.map(({ verb, vi, respectful, humble, note }) => (
          <li key={verb}>
            <Card className="gap-2 rounded-xl border-neutral-200 p-3 ring-0">
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-[minmax(0,0.65fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-xs font-semibold text-neutral-500">Động từ gốc</dt>
                  <dd className="mt-0.5 text-sm text-neutral-700"><strong lang="ja">{verb}</strong> · {vi}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-semibold text-sky-700">Tôn kính ngữ</dt>
                  <dd lang={respectful ? "ja" : undefined} className="mt-0.5 break-words text-sm font-medium text-neutral-800">{respectful ?? "—"}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-xs font-semibold text-violet-700">Khiêm nhường ngữ</dt>
                  <dd lang={humble ? "ja" : undefined} className="mt-0.5 break-words text-sm font-medium text-neutral-800">{humble ?? "—"}</dd>
                </div>
              </dl>
              <p className="border-t border-neutral-100 pt-2 text-xs leading-relaxed text-neutral-600">{note}</p>
            </Card>
          </li>
        ))}
      </ul>
      <a href={JLPT_KEIGO_GUIDE_URL} target="_blank" rel="noopener noreferrer" className="inline-block text-xs font-medium text-sky-700 underline">
        Hướng dẫn kính ngữ của Cơ quan Văn hóa Nhật Bản
      </a>
    </section>
  );
}

const PREDICTION_VIEWS = [
  { id: "answers", target: undefined, label: "Đáp án theo kỳ" },
  { id: "keigo", target: "kinh-ngu", label: "Kính ngữ" },
  { id: "onomatopoeia", target: "tu-lay", label: "Từ láy" },
  { id: "connectors", target: "lien-tu", label: "Liên từ N3" },
] as const;

export function JlptPredictionScreen({ targetId, onOpenVocab, onCurrentItemChange }: {
  targetId?: string;
  onOpenVocab?: (vocabId: string) => void;
  onCurrentItemChange?: (targetId: string | undefined) => void;
}) {
  const [view, setView] = useState<(typeof PREDICTION_VIEWS)[number]["id"]>(
    () => PREDICTION_VIEWS.find((item) => item.target === targetId)?.id ?? "answers",
  );
  useEffect(() => {
    onCurrentItemChange?.(PREDICTION_VIEWS.find((item) => item.id === view)?.target);
  }, [view, onCurrentItemChange]);
  return (
    <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-6">
      <PageHeader title="Dự đoán đề JLPT" icon={{ img: "icon-jlpt.png", bg: "#fef3c7" }} />
      <div role="group" aria-label="Nội dung dự đoán" className="mt-4 flex flex-wrap gap-2">
        {PREDICTION_VIEWS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}
            className={`min-h-10 rounded-xl border px-3 py-2 text-sm font-semibold ${view === id ? "border-rose-300 bg-rose-50 text-rose-700" : "border-neutral-200 text-neutral-700 hover:bg-neutral-100"}`}>
            {label}
          </button>
        ))}
      </div>
      <div hidden={view !== "answers"}><PredictionAnswers /></div>
      {view === "keigo" ? <KeigoReference /> : null}
      {view === "onomatopoeia" ? <OnomatopoeiaReference /> : null}
      {view === "connectors" ? <N3ConnectorReference onOpenVocab={onOpenVocab} /> : null}
    </div>
  );
}
