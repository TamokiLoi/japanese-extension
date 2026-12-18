import { useId, useState } from "react";
import { ChevronLeft, ChevronRight, Languages } from "lucide-react";
import tabiniExercises from "../../data/translation-tabini-n3.json";
import { PageHeader } from "../components/PageHeader.tsx";
import { Button } from "../components/ui/button.tsx";
import { Card } from "../components/ui/card.tsx";

const SETS = [{
  id: "n3-tabini",
  level: "N3",
  pattern: "〜たびに",
  meaning: "Mỗi khi… lại…",
  exercises: tabiniExercises,
  author: "Phương Dung (Học cùng Dung)",
  sourceUrl: "https://www.facebook.com/groups/vuatiengnhat/permalink/3530712540440473/",
}];

type TranslationSet = (typeof SETS)[number];
type Direction = "ja-vi" | "vi-ja";

export function TranslationPracticeScreen({
  targetId,
  onOpenSet,
}: {
  targetId?: string;
  onOpenSet: (id?: string) => void;
}) {
  const set = SETS.find((item) => item.id === targetId);
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-5 sm:px-6">
      {set ? (
        <TranslationSetView key={set.id} set={set} onBack={() => onOpenSet()} />
      ) : (
        <>
          <PageHeader title="Luyện dịch" subtitle="Tự dịch từng câu rồi đối chiếu với bản dịch mẫu." />
          {SETS.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => onOpenSet(item.id)}
              className="flex min-h-20 w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left text-card-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Languages size={20} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{item.level} · <span lang="ja">{item.pattern}</span></span>
                <span className="block text-sm text-muted-foreground">{item.meaning} · {item.exercises.length} câu</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          ))}
        </>
      )}
    </main>
  );
}

function TranslationSetView({ set, onBack }: { set: TranslationSet; onBack: () => void }) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<Direction>("vi-ja");
  const [revealed, setRevealed] = useState(false);
  const answerId = useId();
  const exercise = set.exercises[index];
  const fromJapanese = direction === "ja-vi";

  function moveTo(next: number) {
    setIndex(next);
    setRevealed(false);
  }

  return (
    <>
      <Button variant="ghost" onClick={onBack}><ChevronLeft /> Luyện dịch</Button>
      <PageHeader title={`${set.level} · ${set.pattern}`} subtitle={set.meaning} />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Chiều luyện dịch">
        {(["ja-vi", "vi-ja"] as const).map((option) => (
          <Button
            key={option}
            variant={direction === option ? "default" : "outline"}
            aria-pressed={direction === option}
            className="min-h-10"
            onClick={() => {
              if (direction === option) return;
              setDirection(option);
              setRevealed(false);
            }}
          >
            {option === "ja-vi" ? "Nhật → Việt" : "Việt → Nhật"}
          </Button>
        ))}
      </div>
      <Card className="gap-4 rounded-2xl p-4 sm:p-6">
        <div aria-live="polite">
          <p className="text-sm font-medium text-muted-foreground">Câu {index + 1}/{set.exercises.length}</p>
          <p className="mt-2 text-lg font-semibold leading-relaxed sm:text-xl" lang={fromJapanese ? "ja" : "vi"}>
            {fromJapanese ? exercise.japanese : exercise.vietnamese}
          </p>
        </div>
        <Button
          variant="outline"
          className="min-h-11 w-full sm:w-fit"
          aria-controls={answerId}
          aria-expanded={revealed}
          onClick={() => setRevealed(!revealed)}
        >
          {revealed ? "Ẩn bản dịch mẫu" : "Xem bản dịch mẫu"}
        </Button>
        <div id={answerId} hidden={!revealed} className="rounded-xl bg-muted p-4">
          {revealed ? (
            <p className="text-base leading-relaxed" lang={fromJapanese ? "vi" : "ja"}>
              {fromJapanese ? exercise.vietnamese : exercise.japanese}
            </p>
          ) : null}
        </div>
      </Card>
      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" className="min-h-11" disabled={index === 0} onClick={() => moveTo(index - 1)}>
          <ChevronLeft /> Câu trước
        </Button>
        {index + 1 < set.exercises.length ? (
          <Button className="min-h-11" onClick={() => moveTo(index + 1)}>Câu sau <ChevronRight /></Button>
        ) : (
          <Button className="min-h-11" onClick={() => moveTo(0)}>Về câu đầu</Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Tài liệu của <a href={set.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{set.author}</a>
      </p>
    </>
  );
}
