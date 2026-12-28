import { t } from "./language";
import { useState } from "react";
import { Search } from "lucide-react";
import { useTrace, money, level, Risk, Link } from "./shared";
import type { Transfer } from "./engine";
export function Ledger({
  rows,
  pick,
  selected,
}: {
  rows?: Transfer[];
  pick?: (i: number) => void;
  selected?: number;
}) {
  const { data, go } = useTrace();
  const [query, setQuery] = useState(""),
    [risk, setRisk] = useState(t("Все")),
    [page, setPage] = useState(0),
    [sort, setSort] = useState(t("Риск"));
  const [city, place] = useState(""),
    [channel, via] = useState(""),
    [min, from] = useState(""),
    [max, to] = useState(""),
    [day, date] = useState("");
  const q = query.toLowerCase().trim();
  const list =
    rows ||
    data.rows
      .filter(
        (x) =>
          (risk === t("Все") || level(x.score) === risk) &&
          (!city || city === x.city) &&
          (!channel || channel === x.ch) &&
          x.a >= +min &&
          (!max || x.a <= +max) &&
          x.date.startsWith(day) &&
          [x.s, x.r, x.id, x.why].some((v) => v.toLowerCase().includes(q)),
      )
      .sort((a, b) =>
        sort === t("Риск")
          ? b.score - a.score
          : sort === "Isolation Forest"
            ? (b.ml || 0) - (a.ml || 0)
            : sort === t("Сумма")
              ? b.a - a.a
              : b.t - a.t,
      );
  const shown = rows || list.slice(page * 30, page * 30 + 30);
  return (
    <>
      {!rows && (
        <div onChange={() => setPage(0)}>
          <div className="controls">
            <div className="search">
              <Search />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Счёт, ID, причина")}
              />
            </div>
            <select value={city} onChange={(e) => place(e.target.value)}>
              <option value="">{t("Все города")}</option>
              {[...new Set(data.rows.map((x) => x.city))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <select value={channel} onChange={(e) => via(e.target.value)}>
              <option value="">{t("Все каналы")}</option>
              {[...new Set(data.rows.map((x) => x.ch))].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <input
              type="date"
              value={day}
              onChange={(e) => date(e.target.value)}
            />
            <input
              type="number"
              min="0"
              value={min}
              placeholder={t("От ₸")}
              onChange={(e) => from(e.target.value)}
            />
            <input
              type="number"
              min="0"
              value={max}
              placeholder={t("До ₸")}
              onChange={(e) => to(e.target.value)}
            />
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {[t("Риск"), t("Сумма"), t("Дата"), "Isolation Forest"].map(
                (x) => (
                  <option key={x}>{x}</option>
                ),
              )}
            </select>
          </div>
          <div className="filterbar">
            {[t("Все"), t("Высокий"), t("Средний"), t("Низкий")].map((v) => (
              <button
                key={v}
                className={risk === v ? "active" : ""}
                onClick={() => {
                  setRisk(v);
                  setPage(0);
                }}
              >
                {v}
              </button>
            ))}
            <small className="right">
              {t("Найдено ")}
              {list.length}
            </small>
          </div>
        </div>
      )}
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>{t("Дата и время")}</th>
              <th>{t("Откуда")}</th>
              <th>{t("Куда")}</th>
              <th>{t("Сумма")}</th>
              <th>{t("Канал")}</th>
              <th>{t("Город")}</th>
              <th>ML</th>
              <th>{t("Риск")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((x, i) => (
              <tr
                className={selected === i ? "chosen" : ""}
                key={x.id}
                title={x.why}
                onClick={() => (pick ? pick(i) : go(x))}
              >
                <td>
                  <button className="mono">{x.id}</button>
                </td>
                <td>{x.date}</td>
                <td>
                  <Link id={x.s} />
                </td>
                <td>
                  <Link id={x.r} />
                </td>
                <td>{money(x.a)}</td>
                <td>{x.ch}</td>
                <td>{x.city}</td>
                <td>{x.ml ?? "—"}</td>
                <td>
                  <Risk n={x.score} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && (
        <div className="empty">{t("Нет подходящих операций")}</div>
      )}
      {!rows && list.length > 30 && (
        <div className="pager">
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            ←
          </button>
          {page + 1} / {Math.ceil(list.length / 30)}
          <button
            disabled={(page + 1) * 30 >= list.length}
            onClick={() => setPage(page + 1)}
          >
            →
          </button>
        </div>
      )}
    </>
  );
}
