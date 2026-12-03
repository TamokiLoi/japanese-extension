import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { BookOpenCheck, ChevronDown, ChevronLeft, ChevronRight, Eraser, Eye, EyeOff, LoaderCircle, Pause, Play, RotateCcw } from "lucide-react";
import type { Kanji } from "../../types/kanji.ts";

type Stroke = { number: number; d: string };
type StrokeStatus = "idle" | "loading" | "ready" | "error";
type Props = { kanji: Kanji };
type DrawnStroke = { pointerId: number; points: string };
type StrokeShard = Record<string, string[]>;

const loadedStrokeShards = new Map<string, StrokeShard>();
const pendingStrokeShards = new Map<string, Promise<StrokeShard>>();

function loadStrokeShard(level: string): Promise<StrokeShard> {
  const cached = loadedStrokeShards.get(level);
  if (cached) return Promise.resolve(cached);
  const pending = pendingStrokeShards.get(level);
  if (pending) return pending;

  const url = `${import.meta.env.BASE_URL}kanji-strokes/${level.toLowerCase()}.json`;
  const request = fetch(url)
    .then(async (response) => {
      if (!response.ok) throw new Error(`Stroke data request failed (${response.status})`);
      return response.json() as Promise<StrokeShard>;
    })
    .then((shard) => {
      loadedStrokeShards.set(level, shard);
      return shard;
    })
    .finally(() => pendingStrokeShards.delete(level));
  pendingStrokeShards.set(level, request);
  return request;
}

export function KanjiStrokeWritingPoc({ kanji }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<"watch" | "practice">("watch");
  const [activeStroke, setActiveStroke] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [drawnStrokes, setDrawnStrokes] = useState<DrawnStroke[]>([]);
  const [strokeStatus, setStrokeStatus] = useState<StrokeStatus>("idle");
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const practiceSvgRef = useRef<SVGSVGElement>(null);
  const panelId = `kanji-stroke-panel-${encodeURIComponent(kanji.id)}`;
  const meaning = kanji.meanings.vi[0] ?? kanji.meanings.viDraft?.[0] ?? "";

  useEffect(() => {
    if (!expanded) return;
    const character = kanji.character;
    let cancelled = false;
    setStrokeStatus("loading");
    setStrokes([]);

    void loadStrokeShard(kanji.level)
      .then((shard) => {
        if (cancelled) return;
        const pathData = shard[character];
        if (!Array.isArray(pathData) || pathData.length === 0 || pathData.some((path) => typeof path !== "string")) {
          throw new Error(`No stroke data for ${character}`);
        }
        const loaded = pathData.map((d, index) => ({ number: index + 1, d }));
        setStrokes(loaded);
        setActiveStroke(-1);
        setMode("watch");
        setPlaying(true);
        setStrokeStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setStrokeStatus("error");
      });

    return () => { cancelled = true; };
  }, [expanded, kanji.character, kanji.level, loadAttempt]);

  useEffect(() => {
    if (!playing || strokes.length === 0) return;
    const completedCycle = activeStroke >= strokes.length - 1;
    const timer = window.setTimeout(
      () => setActiveStroke((previous) => completedCycle ? 0 : previous + 1),
      620,
    );
    return () => window.clearTimeout(timer);
  }, [activeStroke, playing, strokes.length]);

  function startAnimation() {
    if (activeStroke >= strokes.length - 1) setActiveStroke(-1);
    setPlaying(true);
  }

  function moveToStroke(next: number) {
    setPlaying(false);
    setActiveStroke(Math.max(-1, Math.min(strokes.length - 1, next)));
  }

  function pointFromEvent(event: PointerEvent<SVGSVGElement>) {
    const svg = practiceSvgRef.current;
    if (!svg) return null;
    const matrix = svg.getScreenCTM()?.inverse();
    if (!matrix) return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const local = point.matrixTransform(matrix);
    return `${Math.max(0, Math.min(109, local.x)).toFixed(1)},${Math.max(0, Math.min(109, local.y)).toFixed(1)}`;
  }

  function beginDrawing(event: PointerEvent<SVGSVGElement>) {
    const point = pointFromEvent(event);
    if (!point) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrawnStrokes((previous) => [...previous, { pointerId: event.pointerId, points: point }]);
  }

  function continueDrawing(event: PointerEvent<SVGSVGElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const point = pointFromEvent(event);
    if (!point) return;
    setDrawnStrokes((previous) => previous.map((line, index) => index === previous.length - 1
      ? { ...line, points: `${line.points} ${point}` }
      : line));
  }

  return (
    <section className="kanji-info-block kanji-stroke-poc">
      <button
        type="button"
        className="kanji-stroke-toggle"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => {
          if (expanded) setPlaying(false);
          setExpanded(!expanded);
        }}
      >
        <span className="kanji-stroke-toggle-icon"><BookOpenCheck size={16} /></span>
        <span className="kanji-stroke-toggle-copy">
          <strong>Cách viết Kanji</strong>
          <small>{kanji.strokeCount ? `${kanji.strokeCount} nét` : "Xem thứ tự nét và tập viết"} · tự chạy lặp lại</small>
        </span>
        <ChevronDown className={expanded ? "is-expanded" : ""} size={18} />
      </button>

      {expanded ? (
        <div id={panelId} className="kanji-stroke-panel">
          {strokeStatus === "loading" ? (
            <div className="kanji-stroke-loading"><LoaderCircle size={17} /> Đang tải thứ tự nét…</div>
          ) : strokeStatus === "error" ? (
            <div className="kanji-stroke-error" role="status">
              <span>Không tải được thứ tự nét. Hãy kiểm tra kết nối rồi thử lại.</span>
              <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Thử lại</button>
            </div>
          ) : strokeStatus === "ready" ? (
            <>
              <div className="kanji-stroke-title-row">
                <div><strong>{kanji.character}</strong><span>{meaning} · {strokes.length} nét</span></div>
                <div className="kanji-stroke-mode" role="tablist" aria-label="Chế độ cách viết">
                  <button type="button" role="tab" aria-selected={mode === "watch"} className={mode === "watch" ? "is-active" : ""} onClick={() => setMode("watch")}><Eye size={13} /> Xem mẫu</button>
                  <button type="button" role="tab" aria-selected={mode === "practice"} className={mode === "practice" ? "is-active" : ""} onClick={() => setMode("practice")}><BookOpenCheck size={13} /> Tập viết</button>
                </div>
              </div>
              {kanji.strokeCount != null && kanji.strokeCount !== strokes.length ? (
                <p className="kanji-stroke-count-note">Dữ liệu thẻ ghi {kanji.strokeCount} nét; đường nét KanjiVG có {strokes.length} nét.</p>
              ) : null}

              {mode === "watch" ? (
                <>
                  <div className="kanji-stroke-canvas-wrap">
                    <svg key={`${kanji.character}-${activeStroke}`} className="kanji-stroke-glyph" viewBox="0 0 109 109" role="img" aria-label={activeStroke < 0 ? `${kanji.character}: sẵn sàng, ${strokes.length} nét` : `${kanji.character}: nét ${activeStroke + 1} trong ${strokes.length}`}>
                      {strokes.map((item, index) => {
                        const completed = index < activeStroke;
                        const current = index === activeStroke;
                        return (
                          <path
                            key={item.number}
                            d={item.d}
                            pathLength="100"
                            className={current ? "kanji-stroke-drawing" : ""}
                            style={{
                              fill: "none",
                              stroke: completed ? "#2563a6" : current ? "#e23c67" : "#cbd5e1",
                              strokeWidth: 4,
                              strokeLinecap: "round",
                              strokeLinejoin: "round",
                              strokeDasharray: current ? 100 : undefined,
                              strokeDashoffset: current ? 100 : undefined,
                              opacity: index > activeStroke ? 0.48 : 1,
                            }}
                          />
                        );
                      })}
                    </svg>
                  </div>
                  <div className="kanji-stroke-progress-row">
                    <span>{activeStroke < 0 ? "Sẵn sàng" : `Nét ${activeStroke + 1} / ${strokes.length}`}</span>
                    <div aria-label={`Tiến độ ${Math.max(0, activeStroke + 1)} trên ${strokes.length} nét`}>
                      {strokes.map((item, index) => <i key={item.number} className={index <= activeStroke ? "is-done" : ""} />)}
                    </div>
                  </div>
                  <div className="kanji-stroke-controls">
                    <button type="button" onClick={() => moveToStroke(activeStroke - 1)} disabled={activeStroke < 0}><ChevronLeft size={15} /> Nét trước</button>
                    <button type="button" className="is-primary" onClick={() => playing ? setPlaying(false) : startAnimation()}>{playing ? <Pause size={14} /> : <Play size={14} />} {playing ? "Tạm dừng" : activeStroke >= strokes.length - 1 ? "Phát lại" : "Phát thứ tự nét"}</button>
                    <button type="button" onClick={() => moveToStroke(activeStroke + 1)} disabled={activeStroke >= strokes.length - 1}>Nét tiếp <ChevronRight size={15} /></button>
                    <button type="button" className="is-icon" aria-label="Đặt lại thứ tự nét" title="Đặt lại" onClick={() => { setPlaying(false); setActiveStroke(-1); }}><RotateCcw size={14} /></button>
                  </div>
                </>
              ) : (
                <>
                  <div className="kanji-practice-canvas-wrap">
                    <svg
                      ref={practiceSvgRef}
                      className="kanji-practice-glyph"
                      viewBox="0 0 109 109"
                      role="img"
                      aria-label={`Vùng tập viết chữ ${kanji.character}`}
                      onPointerDown={beginDrawing}
                      onPointerMove={continueDrawing}
                      style={{ touchAction: "none" }}
                    >
                      {showGuide ? strokes.map((item) => <path key={item.number} d={item.d} fill="none" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />) : null}
                      {drawnStrokes.map((line, index) => <polyline key={`${line.pointerId}-${index}`} points={line.points} fill="none" stroke="#087f67" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />)}
                    </svg>
                    {drawnStrokes.length === 0 ? <span className="kanji-practice-hint">{showGuide ? "Tô theo nét mờ" : "Chạm và kéo để viết"}</span> : null}
                  </div>
                  <div className="kanji-practice-controls">
                    <button type="button" onClick={() => setShowGuide((visible) => !visible)}>{showGuide ? <EyeOff size={14} /> : <Eye size={14} />}{showGuide ? "Ẩn chữ gợi ý" : "Hiện chữ gợi ý"}</button>
                    <button type="button" onClick={() => setDrawnStrokes([])}><Eraser size={14} /> Xóa nét vẽ</button>
                    <span>{drawnStrokes.length} nét đã viết</span>
                  </div>
                </>
              )}
              <p className="kanji-stroke-attribution">Dữ liệu thứ tự nét: KanjiVG · CC BY-SA 3.0</p>
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
