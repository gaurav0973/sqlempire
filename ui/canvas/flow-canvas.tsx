"use client";
import {
  Fragment,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate } from "framer-motion";
import { FLOW_MAX_ROWS, resolveFlow, type Flow, type ViewCard } from "@/visualizer/flow";
import type { Range } from "@/visualizer/types";
import { Cell, formatValue } from "../cell";
import { Expand, Fit, Keyboard, Minus, Plus, Restart, Shrink } from "../icons";
import { Kbd } from "../primitives";

export interface FlowCanvasHandle {
  /** Start over from the bare input tables and add the clauses one by one. */
  replay: () => void;
}

interface Props {
  flow: Flow;
  /** Why the picture is not following the editor right now (half-typed SQL). */
  note: string | null;
  /** The learner's SQL, shown over the canvas in full screen so the picture keeps its context. */
  sql?: string;
  reducedMotion: boolean;
  /** Called with a clause's source range while the pointer is over its table. */
  onHighlight: (range: Range | null) => void;
  /**
   * Whether a plain scroll zooms. Off where the canvas sits in a scrolling page (the homepage demo):
   * the page scrolls, and Ctrl or Cmd plus scroll (or a trackpad pinch) zooms. Full screen always zooms.
   */
  scrollZoom?: boolean;
  ref?: Ref<FlowCanvasHandle>;
}

const MIN_ZOOM = 0.2;
/** The smallest zoom at which the whole chain still reads comfortably once a replay ends. */
const READABLE_FIT = 0.6;
const MAX_ZOOM = 2.5;
/** Room kept free at the bottom of the canvas for the caption. */
const CAPTION_H = 76;
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Position of an element inside `root`, ignoring transforms (so mid-flight rows measure correctly). */
function offsetIn(el: HTMLElement, root: HTMLElement) {
  let x = 0;
  let y = 0;
  let e: HTMLElement | null = el;
  while (e && e !== root) {
    x += e.offsetLeft;
    y += e.offsetTop;
    e = e.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

type Column =
  { kind: "card"; card: ViewCard } | { kind: "lanes"; key: string; lanes: ViewCard[][] };

/** Cards in chain order, with each run of UNION part cards gathered into one block of lanes. */
function layoutColumns(cards: ViewCard[]): Column[] {
  const out: Column[] = [];
  for (const card of cards) {
    if (card.lane === undefined) {
      out.push({ kind: "card", card });
      continue;
    }
    const last = out[out.length - 1];
    const block =
      last && last.kind === "lanes"
        ? last
        : (out[out.push({ kind: "lanes", key: `lanes-${card.id}`, lanes: [] }) - 1] as Extract<
            Column,
            { kind: "lanes" }
          >);
    (block.lanes[card.lane] ??= []).push(card);
  }
  return out;
}

export function FlowCanvas({
  flow,
  note,
  sql,
  reducedMotion,
  onHighlight,
  scrollZoom = true,
  ref,
}: Props) {
  const scrollZoomRef = useRef(scrollZoom);
  useEffect(() => {
    scrollZoomRef.current = scrollZoom;
  }, [scrollZoom]);
  // null = everything is shown; a number = replaying, with that many clauses visible so far.
  const [shown, setShown] = useState<number | null>(null);
  const [hoverStep, setHoverStep] = useState<string | null>(null);
  const [nativeFull, setNativeFull] = useState(false);
  /** Fallback for browsers without the Fullscreen API: cover the window instead. */
  const [overlayFull, setOverlayFull] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const isFull = nativeFull || overlayFull;
  const view = useMemo(() => resolveFlow(flow, shown), [flow, shown]);

  const containerRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const linksRef = useRef<SVGSVGElement>(null);
  const rowEls = useRef(new Map<string, HTMLElement>());
  const prevSigs = useRef(new Map<string, string>());
  const drawLinksRef = useRef<() => void>(() => {});
  const timers = useRef<number[]>([]);

  /* ───── camera (pan and zoom) ───── */
  const [cam, setCam] = useState({ x: 0, y: 0, k: 1 });
  const camRef = useRef(cam);
  /** While true the camera keeps the whole chain in view; any manual pan or zoom turns it off. */
  const auto = useRef(true);
  /** True while a replay is steering the camera, so a resize does not refit over it. */
  const following = useRef(false);
  const commit = useCallback((c: { x: number; y: number; k: number }) => {
    camRef.current = c;
    setCam(c);
  }, []);

  const fitTarget = useCallback(() => {
    const c = containerRef.current;
    const w = worldRef.current;
    if (!c || !w) return null;
    const cw = c.clientWidth;
    const ch = c.clientHeight - CAPTION_H;
    const ww = w.offsetWidth;
    const wh = w.offsetHeight;
    if (!ww || !wh || ch <= 0) return null;
    const k = clamp(Math.min(cw / ww, ch / wh), MIN_ZOOM, 1.15);
    return { k, x: (cw - ww * k) / 2, y: Math.max(8, (ch - wh * k) / 2) };
  }, []);

  const fit = useCallback(() => {
    const t = fitTarget();
    if (t) commit(t);
  }, [fitTarget, commit]);

  /** Glide the camera to a target. Any manual pan or zoom (auto turns false) cancels the glide. */
  const tween = useRef(0);
  const glideTo = useCallback(
    (to: { x: number; y: number; k: number }) => {
      const id = ++tween.current;
      if (reducedMotion) return commit(to);
      const from = camRef.current;
      const t0 = performance.now();
      const DUR = 700;
      const frame = (now: number) => {
        if (id !== tween.current || !auto.current) return;
        const t = Math.min(1, (now - t0) / DUR);
        const e = 1 - Math.pow(1 - t, 3);
        commit({
          x: from.x + (to.x - from.x) * e,
          y: from.y + (to.y - from.y) * e,
          k: from.k + (to.k - from.k) * e,
        });
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    [commit, reducedMotion],
  );

  /** Bring the given cards into view, as large as they can be while still fitting. */
  const followCards = useCallback(
    (ids: string[]) => {
      const c = containerRef.current;
      const w = worldRef.current;
      if (!c || !w) return;
      const boxes = ids
        .map((id) => w.querySelector<HTMLElement>(`[data-card="${id}"]:not(path)`))
        .filter((e): e is HTMLElement => !!e)
        .map((e) => offsetIn(e, w));
      if (!boxes.length) return;
      const x0 = Math.min(...boxes.map((b) => b.x));
      const y0 = Math.min(...boxes.map((b) => b.y));
      const x1 = Math.max(...boxes.map((b) => b.x + b.w));
      const y1 = Math.max(...boxes.map((b) => b.y + b.h));
      const pad = 48;
      const cw = c.clientWidth;
      const ch = c.clientHeight - CAPTION_H;
      const k = clamp(Math.min(cw / (x1 - x0 + pad * 2), ch / (y1 - y0 + pad * 2)), MIN_ZOOM, 1.1);
      glideTo({ k, x: cw / 2 - ((x0 + x1) / 2) * k, y: ch / 2 - ((y0 + y1) / 2) * k });
    },
    [glideTo],
  );

  const refit = useCallback(() => {
    // Fit ends any replay that is still steering the camera.
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    auto.current = true;
    following.current = false;
    tween.current++;
    fit();
  }, [fit]);

  const zoomBy = useCallback(
    (factor: number) => {
      const c = containerRef.current;
      if (!c) return;
      auto.current = false;
      const cur = camRef.current;
      const k = clamp(cur.k * factor, MIN_ZOOM, MAX_ZOOM);
      const f = k / cur.k;
      const mx = c.clientWidth / 2;
      const my = (c.clientHeight - CAPTION_H) / 2;
      commit({ k, x: mx - (mx - cur.x) * f, y: my - (my - cur.y) * f });
    },
    [commit],
  );

  useEffect(() => {
    const el = containerRef.current;
    const world = worldRef.current;
    if (!el || !world) return;
    const ro = new ResizeObserver(() => {
      if (auto.current && !following.current) fit();
      drawLinksRef.current();
    });
    ro.observe(el);
    ro.observe(world);
    // Scroll to zoom around the pointer. Needs a non-passive listener so the page does not scroll.
    // Without scrollZoom, a plain scroll is left to the page and only Ctrl/Cmd (or a pinch) zooms.
    const onWheel = (e: WheelEvent) => {
      const zoomable =
        scrollZoomRef.current || e.ctrlKey || e.metaKey || document.fullscreenElement !== null;
      if (!zoomable) return;
      e.preventDefault();
      auto.current = false;
      const r = el.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      const cur = camRef.current;
      const k = clamp(cur.k * Math.exp(-e.deltaY * 0.0015), MIN_ZOOM, MAX_ZOOM);
      const f = k / cur.k;
      commit({ k, x: mx - (mx - cur.x) * f, y: my - (my - cur.y) * f });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  }, [fit, commit]);

  const pan = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    pan.current = { x: e.clientX, y: e.clientY, cx: camRef.current.x, cy: camRef.current.y };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = pan.current;
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (Math.hypot(dx, dy) < 3) return;
    auto.current = false;
    commit({ ...camRef.current, x: p.cx + dx, y: p.cy + dy });
  };
  const endPan = () => {
    pan.current = null;
  };

  /* ───── replay ───── */
  const replay = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    const n = flow.steps.length;
    // A long chain (a union of several parts) speeds up so a replay never takes much over 12 seconds.
    const gap = clamp(12000 / Math.max(n, 1), 700, 1700);
    setShown(0);
    // The camera follows the query: the inputs first, then each clause's source and result together.
    auto.current = true;
    following.current = true;
    followCards(flow.inputs.map((c) => c.id));
    for (let i = 1; i <= n; i++) {
      timers.current.push(
        window.setTimeout(() => setShown(i === n ? null : i), 500 + (i - 1) * gap),
      );
      const step = flow.steps[i - 1]!;
      const ids = step.cardId ? [step.cardId] : step.uses.slice(0, 1);
      timers.current.push(
        window.setTimeout(
          () => {
            if (auto.current && ids.length) followCards(ids);
          },
          500 + (i - 1) * gap + 150,
        ),
      );
    }
    // Finish on the whole chain.
    timers.current.push(
      window.setTimeout(
        () => {
          following.current = false;
          if (!auto.current) return;
          // Rest on the whole chain when it is still easy to read, so the source table is not left out of
          // view. A long chain would be too small, so then rest on the result, which is what the learner
          // checks. Fit (0) always shows the whole chain.
          const whole = fitTarget();
          if (whole && whole.k >= READABLE_FIT) glideTo(whole);
          else if (flow.finalId) followCards([flow.finalId]);
        },
        500 + n * gap,
      ),
    );
  }, [flow, followCards, fitTarget, glideTo]);
  useImperativeHandle(ref, () => ({ replay }), [replay]);
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
    },
    [],
  );

  /* ───── links and flight animation ───── */
  useLayoutEffect(() => {
    const world = worldRef.current;
    if (!world) return;
    const cards = [...view.inputs, ...view.cards];

    const drawLinks = () => {
      const svg = linksRef.current;
      if (!svg) return;
      const parts: string[] = [];
      for (const card of view.cards) {
        card.rows.forEach((row, i) => {
          const dst = rowEls.current.get(`${card.id}:${i}`);
          if (!dst) return;
          const d = offsetIn(dst, world);
          for (const f of row.from) {
            const src = rowEls.current.get(`${f.card}:${f.row}`);
            if (!src) continue;
            const s = offsetIn(src, world);
            const x1 = s.x + s.w;
            const y1 = s.y + s.h / 2;
            const x2 = d.x;
            const y2 = d.y + d.h / 2;
            const dx = Math.max(24, (x2 - x1) / 2);
            parts.push(
              `<path data-card="${card.id}" d="M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}"/>`,
            );
          }
        });
      }
      svg.innerHTML = parts.join("");
    };
    drawLinksRef.current = drawLinks;
    drawLinks();

    // A card is "fresh" when it is new or its contents changed: that is what animates.
    const prev = prevSigs.current;
    const next = new Map(cards.map((c) => [c.id, c.sig]));
    prevSigs.current = next;
    if (reducedMotion) return;
    const fresh = view.cards.filter((c) => prev.get(c.id) !== c.sig);
    const anims: Animation[] = [];

    fresh.forEach((card, n) => {
      const base = n * 700;
      const k = camRef.current.k;
      const cardEl = world.querySelector<HTMLElement>(`[data-card="${card.id}"]:not(path)`);
      if (cardEl)
        anims.push(
          cardEl.animate(
            [
              { opacity: 0, transform: "translateY(10px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 320, delay: base, easing: EASE, fill: "backwards" },
          ),
        );
      card.rows.forEach((row, i) => {
        const dst = rowEls.current.get(`${card.id}:${i}`);
        if (!dst) return;
        const delay = base + 260 + Math.min(i * 45, 450);
        const src = row.from.map((f) => rowEls.current.get(`${f.card}:${f.row}`)).find(Boolean);
        if (src) {
          const a = src.getBoundingClientRect();
          const b = dst.getBoundingClientRect();
          const dx = (a.left - b.left) / k;
          const dy = (a.top - b.top) / k;
          anims.push(
            dst.animate(
              [
                { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 },
                { opacity: 1, offset: 0.2 },
                { transform: "translate(0, 0)", opacity: 1 },
              ],
              { duration: 720, delay, easing: EASE, fill: "backwards" },
            ),
          );
        } else {
          anims.push(
            dst.animate(
              [
                { opacity: 0, transform: "scale(0.96)" },
                { opacity: 1, transform: "none" },
              ],
              { duration: 320, delay, easing: EASE, fill: "backwards" },
            ),
          );
        }
        // Aggregates count up from zero once the row has arrived.
        for (const j of card.aggregateColumns) {
          const value = row.cells[j];
          const text = dst.querySelector<HTMLElement>(`[data-col="${j}"] > span`)?.firstChild;
          if (typeof value !== "number" || !text) continue;
          const decimals = Number.isInteger(value) ? 0 : 2;
          const finalText = text.nodeValue;
          text.nodeValue = formatValue(0);
          const c = animate(0, value, {
            duration: 0.7,
            delay: (delay + 500) / 1000,
            ease: "easeOut",
            onUpdate: (v) => (text.nodeValue = v.toFixed(decimals)),
            onComplete: () => (text.nodeValue = finalText),
          });
          anims.push({
            // Cancelling must leave the real number behind, not whatever the count had reached.
            cancel: () => {
              c.stop();
              text.nodeValue = finalText;
            },
          } as Animation);
        }
      });
      // Draw this card's links in once its rows are on their way.
      linksRef.current
        ?.querySelectorAll<SVGPathElement>(`path[data-card="${card.id}"]`)
        .forEach((p) =>
          anims.push(
            p.animate([{ opacity: 0 }, { opacity: 1 }], {
              duration: 500,
              delay: base + 360,
              easing: EASE,
              fill: "backwards",
            }),
          ),
        );
    });

    return () => {
      for (const a of anims) a.cancel();
    };
  }, [view, reducedMotion]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onChange = () => setNativeFull(document.fullscreenElement === el);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFull = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) void document.exitFullscreen();
    else if (overlayFull) setOverlayFull(false);
    else if (el.requestFullscreen) void el.requestFullscreen().catch(() => setOverlayFull(true));
    else setOverlayFull(true);
  }, [overlayFull]);

  const registerRow = (key: string) => (el: HTMLElement | null) => {
    if (el) rowEls.current.set(key, el);
    else rowEls.current.delete(key);
  };

  const lastStep = view.steps[view.steps.length - 1];
  const active = view.steps.find((s) => s.id === hoverStep) ?? lastStep;
  const hasOutput = view.cards.some((c) => c.final);
  const renderCard = (card: ViewCard) => (
    <CardView
      key={card.id}
      card={card}
      register={registerRow}
      onEnter={onEnterCard}
      onLeave={onLeaveCard}
      focused={!!hoverStep && active?.cardId === card.id}
    />
  );

  const onEnterCard = (card: ViewCard) => {
    const step = view.steps.find((s) => s.cardId === card.id);
    setHoverStep(step?.id ?? null);
    onHighlight(step?.range ?? null);
  };
  const onLeaveCard = () => {
    setHoverStep(null);
    onHighlight(null);
  };

  /** Keyboard: move to the previous or next clause, show its explanation and bring its table into view. */
  const stepBy = (dir: -1 | 1) => {
    const steps = view.steps;
    if (!steps.length) return;
    const at = hoverStep ? steps.findIndex((s) => s.id === hoverStep) : steps.length;
    const step = steps[clamp(at + dir, 0, steps.length - 1)]!;
    setHoverStep(step.id);
    onHighlight(step.range ?? null);
    const world = worldRef.current;
    const container = containerRef.current;
    const cardId = step.cardId ?? step.uses[0];
    const el = cardId
      ? world?.querySelector<HTMLElement>(`[data-card="${cardId}"]:not(path)`)
      : null;
    // While the camera is fitting everything, the table is already in view.
    if (el && world && container && !auto.current) {
      const o = offsetIn(el, world);
      const { k } = camRef.current;
      commit({
        k,
        x: container.clientWidth / 2 - (o.x + o.w / 2) * k,
        y: (container.clientHeight - CAPTION_H) / 2 - (o.y + o.h / 2) * k,
      });
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const move = (dx: number, dy: number) => {
      auto.current = false;
      const c = camRef.current;
      commit({ ...c, x: c.x + dx, y: c.y + dy });
    };
    const d = e.shiftKey ? 240 : 80;
    switch (e.key) {
      case "ArrowLeft":
        move(d, 0);
        break;
      case "ArrowRight":
        move(-d, 0);
        break;
      case "ArrowUp":
        move(0, d);
        break;
      case "ArrowDown":
        move(0, -d);
        break;
      case "+":
      case "=":
        zoomBy(1.2);
        break;
      case "-":
      case "_":
        zoomBy(1 / 1.2);
        break;
      case "0":
        refit();
        break;
      case "[":
        stepBy(-1);
        break;
      case "]":
        stepBy(1);
        break;
      case "r":
      case "R":
        replay();
        break;
      case "f":
      case "F":
        toggleFull();
        break;
      case "?":
        setHelpOpen((v) => !v);
        break;
      case "Escape":
        if (helpOpen) setHelpOpen(false);
        else if (overlayFull) setOverlayFull(false);
        else if (hoverStep) onLeaveCard();
        else return;
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  return (
    <div
      ref={containerRef}
      role="group"
      aria-label="Query canvas. Arrow keys pan, plus and minus zoom, zero fits, F for full screen, question mark lists all shortcuts."
      aria-keyshortcuts="Alt+2"
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPan}
      onPointerLeave={endPan}
      onDoubleClick={refit}
      onKeyDown={onKeyDown}
      className={`flow-grid min-h-0 flex-1 ${overlayFull ? "fixed inset-0 z-[60] bg-[var(--background)]" : "relative"} cursor-grab touch-none overflow-hidden outline-none select-none focus-visible:ring-1 focus-visible:ring-[var(--focus)] focus-visible:ring-inset active:cursor-grabbing`}
      data-testid="flow-canvas"
      data-full={isFull}
    >
      <div
        ref={worldRef}
        className="absolute top-0 left-0 flex w-max items-start gap-[140px] p-8"
        style={{
          transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`,
          transformOrigin: "0 0",
        }}
      >
        <svg
          ref={linksRef}
          className="flow-links pointer-events-none absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        />
        <div className="flex flex-col gap-6">
          {view.inputs.map((card) => (
            <CardView
              key={card.id}
              card={card}
              register={registerRow}
              focused={!!hoverStep && !!active?.uses.includes(card.id)}
            />
          ))}
        </div>
        {layoutColumns(view.cards).map((col) =>
          col.kind === "card" ? (
            renderCard(col.card)
          ) : (
            // The parts of a UNION run side by side as lanes, one chain per part.
            <div key={col.key} className="flex flex-col gap-10">
              {col.lanes.map((lane, li) => (
                <div key={li} className="flex items-start gap-[140px]">
                  {lane.map(renderCard)}
                </div>
              ))}
            </div>
          ),
        )}
        {!hasOutput ? (
          <div className="flow-card flow-card-empty w-56" data-final="true">
            <p className="text-sm font-medium">Output</p>
            <p className="text-ink-muted mt-1 text-xs">The result of your query appears here.</p>
          </div>
        ) : null}
      </div>

      {isFull && sql ? (
        <pre className="card-chai pointer-events-none absolute top-3 left-3 max-w-[min(48rem,70%)] truncate px-3 py-2 font-mono text-xs">
          {sql.replace(/\s+/g, " ")}
        </pre>
      ) : null}
      {helpOpen ? <ShortcutHelp onClose={() => setHelpOpen(false)} /> : null}

      <div className="@container pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-stretch gap-2 p-3 @lg:flex-row @lg:items-end @lg:gap-3">
        <div
          className="card-chai pointer-events-auto min-w-0 px-3 py-2 @lg:flex-1"
          aria-live="polite"
          data-testid="flow-caption"
        >
          {active ? (
            <p className="text-sm leading-snug">
              <span className="border-line-strong text-ink-muted mr-2 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
                {active.clause}
              </span>
              {active.explanation}
            </p>
          ) : (
            <p className="text-ink-muted text-sm">Type a query. Each clause adds a table here.</p>
          )}
          {note ? <p className="text-ink-muted mt-1 truncate text-xs">Waiting: {note}</p> : null}
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center justify-end gap-1">
          <ToolButton label="Replay from the start" onClick={replay}>
            <Restart size={14} />
          </ToolButton>
          <ToolButton label="Zoom out" onClick={() => zoomBy(1 / 1.25)}>
            <Minus size={14} />
          </ToolButton>
          <ToolButton label="Zoom in" onClick={() => zoomBy(1.25)}>
            <Plus size={14} />
          </ToolButton>
          <ToolButton label="Fit to screen" onClick={refit}>
            <Fit size={14} />
          </ToolButton>
          <ToolButton label="Keyboard shortcuts" onClick={() => setHelpOpen((v) => !v)}>
            <Keyboard size={14} />
          </ToolButton>
          <ToolButton label={isFull ? "Exit full screen" : "Full screen"} onClick={toggleFull}>
            {isFull ? <Shrink size={14} /> : <Expand size={14} />}
          </ToolButton>
        </div>
      </div>
    </div>
  );
}

function ToolButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="card-chai text-ink-muted hover:text-foreground inline-flex size-8 cursor-pointer items-center justify-center transition-colors"
    >
      {children}
    </button>
  );
}

function CardView({
  card,
  register,
  onEnter,
  onLeave,
  focused = false,
}: {
  card: ViewCard;
  register: (key: string) => (el: HTMLElement | null) => void;
  onEnter?: (card: ViewCard) => void;
  onLeave?: () => void;
  /** The clause being explained (by hover or keyboard) reads or produced this table. */
  focused?: boolean;
}) {
  const template = card.colPx.map((px) => `${px}px`).join(" ");
  const tinted = card.kind === "step" || card.used;
  const hidden = card.total - card.rows.length;
  return (
    <section
      data-card={card.id}
      data-used={card.used}
      data-final={card.final}
      data-focused={focused}
      className="flow-card"
      aria-label={`${card.title}, ${card.total} rows`}
      onPointerEnter={onEnter ? () => onEnter(card) : undefined}
      onPointerLeave={onLeave}
    >
      <div className="mb-1 flex items-center gap-2">
        <span className="border-line-strong text-ink-muted rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
          {card.final ? "OUTPUT" : card.clause}
        </span>
        <h3 className="truncate text-sm font-medium">{card.final ? card.title : card.title}</h3>
        <span className="text-ink-muted ml-auto pl-3 text-[11px] tabular-nums">
          {card.total} {card.total === 1 ? "row" : "rows"}
        </span>
      </div>
      {card.subtitle ? (
        <p className="text-ink-muted mb-1.5 max-w-[34rem] truncate font-mono text-[11px]">
          {card.subtitle}
        </p>
      ) : null}
      <div className="flow-head" style={{ gridTemplateColumns: template }}>
        {card.columns.map((c, j) => (
          <span
            key={j}
            className="truncate"
            style={
              card.colTone
                ? { borderBottom: `2px solid var(--b${card.colTone[j]}e)`, paddingBottom: 2 }
                : undefined
            }
          >
            {c}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        {card.rows.map((row, i) => {
          const tone = row.bucket ?? card.tone;
          return (
            <Fragment key={i}>
              {row.groupHeader ? (
                <div className="flow-group" style={{ color: `var(--b${(row.bucket ?? 0) % 8}e)` }}>
                  {row.groupHeader}
                </div>
              ) : null}
              <div
                ref={register(`${card.id}:${i}`)}
                className="flow-row"
                data-tint={tinted}
                data-out={row.out}
                data-unmatched={row.unmatched ?? false}
                style={
                  {
                    gridTemplateColumns: template,
                    "--tone": `var(--b${tone % 8})`,
                    "--tone-edge": `var(--b${tone % 8}e)`,
                  } as CSSProperties
                }
              >
                {row.cells.map((v, j) => (
                  <span key={j} data-col={j} className="truncate">
                    <Cell value={v} />
                  </span>
                ))}
                {row.verdict ? (
                  <span
                    className="flow-verdict"
                    data-pass={row.verdict.pass}
                    title={row.verdict.text}
                  >
                    {row.verdict.label}
                  </span>
                ) : null}
              </div>
            </Fragment>
          );
        })}
      </div>
      {hidden > 0 ? (
        <p className="text-ink-muted mt-1.5 text-[11px]">
          +{hidden} more {hidden === 1 ? "row" : "rows"} (first {FLOW_MAX_ROWS} shown)
        </p>
      ) : null}
    </section>
  );
}

const SHORTCUTS: ReadonlyArray<readonly [keys: string[], what: string]> = [
  [["←", "↑", "→", "↓"], "Pan (hold Shift to go faster)"],
  [["+", "-"], "Zoom in and out"],
  [["0"], "Fit everything on screen"],
  [["["], "Previous clause"],
  [["]"], "Next clause"],
  [["R"], "Replay from the start"],
  [["F"], "Full screen (Esc to leave)"],
  [["?"], "Show or hide this list"],
  [["Alt", "1"], "Jump to the problem"],
  [["Alt", "2"], "Jump to the canvas"],
  [["Alt", "3"], "Jump to the query editor"],
];

function ShortcutHelp({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="region"
      aria-label="Keyboard shortcuts"
      className="card-chai absolute top-3 right-3 w-72 p-3"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="mb-2 flex items-center">
        <h3 className="text-sm font-medium">Keyboard shortcuts</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-ink-muted hover:text-foreground ml-auto cursor-pointer text-xs"
        >
          Close
        </button>
      </div>
      <ul className="flex flex-col gap-1.5 text-xs">
        {SHORTCUTS.map(([keys, what]) => (
          <li key={what} className="flex items-center gap-2">
            <span className="flex w-24 shrink-0 gap-1">
              {keys.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </span>
            <span className="text-ink-muted">{what}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
