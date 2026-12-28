import { t } from "./language";
import { useState } from "react";
import { Bookmark, Search } from "lucide-react";
import {
  useTrace,
  names,
  colors,
  duration,
  ids,
  pad,
  date,
  Risk,
} from "./shared";
import { Covers } from "./Cover";
import { Network } from "./Network";
export function Cases({ saved }: { saved: boolean }) {
  const { data, reviews, save, go } = useTrace();
  const [q, search] = useState(""),
    [filter, set] = useState(""),
    [sort, order] = useState(t("По риску"));
  const rows = data.events
    .map((e, i) => ({ e, i }))
    .filter(
      ({ e, i }) =>
        (!saved || reviews[i]) &&
        e.group.some((x) =>
          [x.id, x.s, x.r].some((v) => v.includes(q.trim().toUpperCase())),
        ),
    );
  if (sort !== t("По риску"))
    rows.sort(
      (a, b) =>
        (a.e.group[0].t - b.e.group[0].t) *
        (sort === t("Сначала новые") ? -1 : 1),
    );
  const filtered = rows.filter(({ e }) => !filter || filter === e.title);
  return (
    <>
      {!saved && <Covers />}
      <div className="controls">
        <h2>{saved ? t("Отмеченные дела") : t("Все дела")}</h2>
        <div className="search right">
          <Search />
          <input
            type="search"
            placeholder={t("Счёт или операция")}
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <select value={sort} onChange={(e) => order(e.target.value)}>
          {[t("По риску"), t("Сначала новые"), t("Сначала старые")].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="filterbar">
        {["", ...names].map((v) => (
          <button
            key={v}
            className={v === filter ? "active" : ""}
            onClick={() => set(v)}
          >
            {v || t("Все")}
            <span>{rows.filter(({ e }) => !v || v === e.title).length}</span>
          </button>
        ))}
      </div>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>№</th>
              <th>{t("Сценарий")}</th>
              <th className="hide">{t("Схема")}</th>
              <th className="mhide">{t("Счетов")}</th>
              <th className="hide">{t("Переводов")}</th>
              <th className="hide">{t("Время")}</th>
              <th className="mhide">{t("Дата")}</th>
              <th>{t("Риск")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map(({ e, i }) => (
              <tr key={i} onClick={() => go(e)}>
                <td className="num">{pad(i + 1)}</td>
                <td>
                  <button className="line">
                    <i
                      className="color"
                      style={{ background: colors[names.indexOf(e.title)] }}
                    />
                    {e.title}
                  </button>
                  {reviews[i] && <small>{t(reviews[i].status)}</small>}
                </td>
                <td className="hide">
                  <Network rows={e.group} mini />
                </td>
                <td className="mhide">{ids(e.group).length}</td>
                <td className="hide">{e.group.length}</td>
                <td className="hide">{duration(e.group)}</td>
                <td className="mhide">{date(e.group[0])}</td>
                <td>
                  <Risk n={e.score} />
                </td>
                <td>
                  <button
                    className={"bookmark " + (reviews[i] ? "yes" : "")}
                    aria-label={t("На проверку")}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      if (
                        !reviews[i] ||
                        !reviews[i].note ||
                        confirm(t("Удалить отметку и заметку?"))
                      )
                        save(
                          i,
                          reviews[i]
                            ? undefined
                            : { status: t("На проверке"), note: "" },
                        );
                    }}
                  >
                    <Bookmark />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && (
        <p className="empty">
          {saved
            ? t("Нет отмеченных дел по этим условиям")
            : t("Ничего не найдено")}
        </p>
      )}
    </>
  );
}
