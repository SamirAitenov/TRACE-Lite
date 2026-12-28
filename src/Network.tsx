import { t } from "./language";
import { useState, useLayoutEffect, useRef } from "react";
import { imageOf } from "./report";
import { useEffect, useId } from "react";
import type { Transfer } from "./engine";
import { money, ids, shade, useTrace } from "./shared";
import { Maximize, Download, Minus, Plus, Scan } from "lucide-react";
function layout(rows: Transfer[], root: string) {
  const nodes = ids(rows);
  const incoming = new Map<string, number>();
  for (const r of rows) incoming.set(r.r, (incoming.get(r.r) || 0) + 1);
  const origin = root || rows[0].s;
  const hub = nodes.find(
    (v) => (incoming.get(v) || 0) >= 5 && rows.some((x) => x.s === v),
  );
  const depths = new Map([[origin, 0]]);
  for (let hop = 1; hop < nodes.length; hop++) {
    let changed = false;
    for (const { s, r } of rows) {
      if (depths.get(s) === hop - 1 && !depths.has(r)) {
        depths.set(r, hop);
        changed = true;
      }
      if (depths.get(r) === hop - 1 && !depths.has(s)) {
        depths.set(s, hop);
        changed = true;
      }
    }
    if (!changed) break;
  }
  const levels = Array.from(
    { length: 1 + Math.max(...depths.values()) },
    (_, i) => nodes.filter((v) => depths.get(v) === i),
  );
  if (hub && !root) {
    const end = rows.find((x) => x.s === hub)!.r;
    if (rows.every((x) => x.r === hub || x.s === hub))
      levels.splice(
        0,
        levels.length,
        nodes.filter((v) => v !== hub && v !== end),
        [hub],
        [end],
      );
  }
  const width = Math.max(1000, levels.length * 320),
    height = Math.max(310, ...levels.map((col) => col.length * 82));
  const pos = new Map<string, number[]>();
  levels.forEach((col, i) =>
    col.forEach((id, j) =>
      pos.set(id, [
        95 + (i * (width - 190)) / (levels.length - 1 || 1),
        (height * (j + 0.5)) / col.length,
      ]),
    ),
  );
  if (nodes.length === 1) pos.set(nodes[0], [width / 2, height / 2]);
  if (
    !root &&
    rows.length === nodes.length &&
    rows.at(-1)!.r === rows[0].s &&
    nodes.length >= 3
  ) {
    nodes.forEach((v, i) => {
      const angle = (2 * Math.PI * i) / nodes.length;
      pos.set(v, [
        width / 2 - (width / 2 - 110) * Math.cos(angle),
        height / 2 - 117 * Math.sin(angle),
      ]);
    });
  }
  return { width, height, nodes, pos };
}
export function Network({
  rows,
  root = "",
  mini = false,
  selected,
  pick,
}: {
  rows: Transfer[];
  root?: string;
  mini?: boolean;
  selected?: number;
  pick?: (i: number) => void;
}) {
  const { data, go } = useTrace(),
    [zoom, set] = useState(1);
  const { width, height, nodes, pos } = layout(rows, root);
  const marker = useId().replace(/[^a-z0-9]/gi, "") + "arrow";
  const [offsets, change] = useState<Record<string, number[]>>({});
  const [hover, setHover] = useState("");
  const [wide, expand] = useState(false);
  const [frame, update] = useState([0, 0, 1, 1]);
  const drag = useRef<{
    x: number;
    y: number;
    id: string;
    moved: boolean;
  } | null>(null);
  const biggest = Math.max(...rows.map((x) => x.a));
  for (const v of nodes) if (Array.isArray(offsets[v])) pos.set(v, offsets[v]);
  const adjacent = new Set(
    rows
      .filter((x) => x.s === hover || x.r === hover)
      .flatMap((x) => [x.s, x.r]),
  );
  const visible = new Set(
    rows.slice(0, (selected ?? rows.length) + 1).flatMap((x) => [x.s, x.r]),
  );
  const viewport = useRef<HTMLDivElement>(null);
  function bounds() {
    const el = viewport.current;
    if (el)
      update([
        el.scrollLeft / el.scrollWidth,
        el.scrollTop / el.scrollHeight,
        el.clientWidth / el.scrollWidth,
        el.clientHeight / el.scrollHeight,
      ]);
  }
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      set((v) => Math.min(3, Math.max(0.35, v - e.deltaY * 0.002)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", escape);
    const observer = new ResizeObserver(bounds);
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", escape);
    };
  }, []);
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const target = root || rows[selected ?? 0].s;
    const [x, y] = pos.get(target)!;
    el.scrollTop = (y / height) * el.scrollHeight - el.clientHeight / 2;
    el.scrollLeft = (x / width) * el.scrollWidth - el.clientWidth / 2;
    bounds();
  }, [root, zoom, selected, wide]);
  const counts = new Map<string, number>();
  const key = (x: Transfer) => [x.s, x.r].sort().join(":");
  rows.forEach((x) => counts.set(key(x), (counts.get(key(x)) || 0) + 1));
  const order = new Map<string, number>();
  const svg = (
    <svg
      className={mini ? "mini" : "net"}
      viewBox={"0 0 " + width + " " + height}
      preserveAspectRatio={mini ? "none" : "xMidYMid meet"}
      style={
        mini ? {} : { width: zoom * 100 + "%", minWidth: width * 0.68 * zoom }
      }
    >
      {!mini && (
        <defs>
          <marker
            id={marker}
            markerUnits="userSpaceOnUse"
            markerWidth="12"
            markerHeight="12"
            refX="10"
            refY="6"
            orient="auto"
          >
            <path d="M0 0L11 6L0 12Z" fill="#222" />
          </marker>
        </defs>
      )}
      {rows.map((x, i) => {
        const [a, b] = pos.get(x.s)!,
          [c, d] = pos.get(x.r)!,
          k = key(x),
          j = order.get(k) || 0;
        order.set(k, j + 1);
        const curve =
          (j - (counts.get(k)! - 1) / 2) * Math.min(74, 430 / counts.get(k)!);
        const cx =
            (a + c) / 2 +
            (a === c ? (a > width / 2 ? -1 : 1) * (120 + curve) : 0),
          cy = (b + d) / 2 + (a === c ? 0 : curve);
        const h = 1 / Math.max(Math.abs(c - cx) / 76, Math.abs(d - cy) / 22);
        const active = selected === i;
        return (
          <g
            key={x.id}
            opacity={
              hover && x.s !== hover && x.r !== hover
                ? 0.08
                : selected !== undefined && i > selected
                  ? 0
                  : 1
            }
            style={{
              pointerEvents:
                selected !== undefined && i > selected ? "none" : undefined,
            }}
            onClick={() => (pick ? pick(i) : go(x))}
            className={active ? "edge flowing" : "edge"}
          >
            <title>
              {x.id} · {x.s} → {x.r} · {money(x.a)}
            </title>
            <path
              d={
                "M" +
                a +
                " " +
                b +
                " Q" +
                cx +
                " " +
                cy +
                " " +
                (mini ? c : c - (c - cx) * h) +
                " " +
                (mini ? d : d - (d - cy) * h)
              }
              fill="none"
              stroke={active ? "#df4519" : "#343630"}
              strokeWidth={
                mini ? 12 : (active ? 2.8 : 1) + Math.sqrt(x.a / biggest) * 2.6
              }
              markerEnd={mini ? undefined : "url(#" + marker + ")"}
            />
            {!mini && (active || (!root && rows.length <= 8 && a !== c)) && (
              <g
                transform={
                  "translate(" +
                  (a + 2 * cx + c) / 4 +
                  " " +
                  (b + 2 * cy + d) / 4 +
                  ")"
                }
              >
                <rect
                  x="-59"
                  y="-14"
                  width="118"
                  height="28"
                  rx="14"
                  fill={active ? "#ff7950" : "#fffdf8"}
                  stroke="#222"
                />
                <text textAnchor="middle" y="5" fontSize="14" fontWeight="700">
                  {money(x.a)}
                </text>
              </g>
            )}
          </g>
        );
      })}
      {nodes.map((v) => {
        const [x, y] = pos.get(v)!,
          n = data.accounts.get(v)!.score;
        return mini ? (
          <circle
            key={v}
            cx={x}
            cy={y}
            r="31"
            fill={shade(n)}
            stroke="#222"
            strokeWidth="9"
          />
        ) : (
          <g
            key={v}
            transform={"translate(" + x + " " + y + ")"}
            data-node={v}
            className="vertex"
            opacity={!visible.has(v) ? 0 : hover && !adjacent.has(v) ? 0.27 : 1}
            style={{ pointerEvents: visible.has(v) ? "auto" : "none" }}
            onPointerEnter={() => {
              if (!drag.current) setHover(v);
            }}
            onPointerLeave={() => setHover("")}
            onClick={() => go(v)}
          >
            <title>{data.accounts.get(v)!.why}</title>
            <rect
              x="-73"
              y="-21"
              width="146"
              height="42"
              rx="10"
              fill={shade(n)}
              stroke="#222"
              strokeWidth={v === root ? 3 : 1}
            />
            <text textAnchor="middle" y="5" fontSize="15" fontWeight="750">
              {v} · {n}
            </text>
          </g>
        );
      })}
    </svg>
  );
  if (mini) return svg;
  return (
    <div className={wide ? "diagram expanded" : "diagram"}>
      <div className="zoom flex">
        <small>{t("Риск счёта")}</small>
        {[t("Низкий"), t("Средний"), t("Высокий")].map((t, i) => (
          <small key={t}>
            <i className="color" style={{ background: shade(i * 40) }} /> {t}
          </small>
        ))}
        <button
          className="right"
          title={t("Уменьшить")}
          onClick={() => set(Math.max(0.45, zoom - 0.2))}
        >
          <Minus />
        </button>
        <button
          title={t("Увеличить")}
          onClick={() => set(Math.min(2.6, zoom + 0.2))}
        >
          <Plus />
        </button>
        <button
          title={t("Сброс")}
          onClick={() => {
            set(1);
            change({});
            const el = viewport.current!;
            el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
            el.scrollLeft = 0;
          }}
        >
          <Scan />
        </button>
        <button
          title="PNG"
          onClick={async () => {
            const a = document.createElement("a");
            a.href = await imageOf(viewport.current!.querySelector("svg")!);
            a.download = "Trace-network.png";
            a.click();
          }}
        >
          <Download />
        </button>
        <button title={t("На весь экран")} onClick={() => expand(!wide)}>
          <Maximize />
        </button>
      </div>
      <div
        ref={viewport}
        className="canvas"
        onScroll={bounds}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const id =
            (e.target as Element)
              .closest("[data-node]")
              ?.getAttribute("data-node") || "";
          drag.current = { id, x: e.clientX, y: e.clientY, moved: false };
        }}
        onPointerMove={(e) => {
          const state = drag.current,
            el = viewport.current;
          if (!state || !el) return;
          const dx = e.clientX - state.x,
            dy = e.clientY - state.y;
          if (!state.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
          state.moved = true;
          el.setPointerCapture(e.pointerId);
          state.x = e.clientX;
          state.y = e.clientY;
          if (!state.id) {
            el.scrollLeft -= dx;
            el.scrollTop -= dy;
            return;
          }
          const ratio =
            width / el.querySelector("svg")!.getBoundingClientRect().width;
          const [x, y] = pos.get(state.id)!;
          change((old) => ({
            ...old,
            [state.id]: [
              Math.min(width - 76, Math.max(76, x + dx * ratio)),
              Math.min(height - 25, Math.max(25, y + dy * ratio)),
            ],
          }));
        }}
        onPointerUp={() => {
          drag.current = null;
          setHover("");
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {svg}
      </div>
      {(frame[2] < 0.99 || frame[3] < 0.99) && (
        <svg
          className="maplet"
          viewBox={"0 0 " + width + " " + height}
          preserveAspectRatio="none"
          onPointerDown={(e) => {
            const box = e.currentTarget.getBoundingClientRect(),
              el = viewport.current!;
            el.scrollLeft =
              ((e.clientX - box.left) / box.width) * el.scrollWidth -
              el.clientWidth / 2;
            el.scrollTop =
              ((e.clientY - box.top) / box.height) * el.scrollHeight -
              el.clientHeight / 2;
          }}
        >
          {rows.map((x) => {
            const [a, b] = pos.get(x.s)!,
              [c, d] = pos.get(x.r)!;
            return (
              <line
                key={x.id}
                x1={a}
                y1={b}
                x2={c}
                y2={d}
                vectorEffect="non-scaling-stroke"
                stroke="#555"
                strokeWidth=".35"
              />
            );
          })}
          <rect
            x={frame[0] * width}
            y={frame[1] * height}
            width={frame[2] * width}
            height={frame[3] * height}
            stroke="#ff571e"
            fill="#ff571e33"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2"
          />
        </svg>
      )}
    </div>
  );
}
