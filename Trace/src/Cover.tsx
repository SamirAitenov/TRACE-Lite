import { t } from "./language";
import { ArrowUpRight } from "lucide-react";
import { useTrace, names, colors, pad, date, duration, money } from "./shared";
function Pattern({ k }: { k: number }) {
  return (
    <svg
      aria-hidden
      className="art"
      viewBox="0 0 440 300"
      preserveAspectRatio="none"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
    >
      {Array.from({ length: 44 }, (_, j) => {
        const f = j / 43;
        if (k === 1)
          return (
            <ellipse
              key={j}
              cx="311"
              cy="230"
              rx={134 + f * 4}
              ry={39 + f * 30}
              transform={"rotate(" + j * 4.09 + " 311 230)"}
            />
          );
        if (!k)
          return (
            <path
              key={j}
              d={
                "M" +
                (80 + f * 116) +
                " 320 C " +
                (252 + f * 55) +
                " 280 " +
                (138 + f * 175) +
                " " +
                (115 + f * 126) +
                " 485 " +
                (58 + f * 210)
              }
            />
          );
        return (
          <path
            key={j}
            d={
              "M" +
              (160 + f * 130) +
              " 340 C " +
              (189 + f * 64) +
              " " +
              (40 + f * 140) +
              " " +
              (268 + f * 74) +
              " " +
              (400 - f * 120) +
              " " +
              (348 + f * 165) +
              " 86"
            }
            transform="rotate(8 335 235)"
          />
        );
      })}
    </svg>
  );
}
export function Covers() {
  const { data, go } = useTrace();
  return (
    <div className="covers">
      {[...new Set(data.events.map((e) => e.title))]
        .slice(0, 3)
        .map((title, i) => {
          const e = data.events.find((x) => x.title === title)!,
            g = e.group;
          return (
            <button
              className="cover"
              key={title}
              style={{ background: colors[names.indexOf(title)] }}
              onClick={() => go(e)}
            >
              <div className="poster">
                <Pattern k={i} />
                <div className="bottom" style={{ alignItems: "start" }}>
                  <div>
                    <div className="label">
                      {t(" Дело ")}
                      {pad(data.events.indexOf(e) + 1)}　/　
                      {date(g[0]).slice(0, 5)}
                    </div>
                    <strong>{title}</strong>
                  </div>
                  <div className="round">
                    <ArrowUpRight />
                  </div>
                </div>
                <div className="index">
                  <b>{e.score}</b>
                  <span>{t("из 100")}</span>
                </div>
              </div>
              <div className="strip">
                <b>{money(g[0].a)}</b>
                <span>
                  {g.length} {t(" перев. · ")}
                  {duration(g)}
                </span>
              </div>
            </button>
          );
        })}
    </div>
  );
}
