import audit from "./audit.json";
import { kk, t } from "./language";
import { useMemo, useState } from "react";
import {
  Link,
  Risk,
  level,
  money,
  sum,
  shade,
  names,
  colors,
  useTrace,
  date,
} from "./shared";
import { median } from "./forest";
import { communities } from "./clusters";
import type { Account, Transfer } from "./engine";
import benchmark from "./benchmark.json";
import { Network } from "./Network";
import { ChevronDown } from "lucide-react";

function Trend({
  rows,
  history = false,
}: {
  rows: Transfer[];
  history?: boolean;
}) {
  const days = new Map<string, number>();
  for (const x of rows)
    days.set(
      date(x),
      history
        ? Math.max(x.score, days.get(date(x)) || 0)
        : (days.get(date(x)) || 0) + x.a,
    );
  const entries = [...days],
    max = history ? 100 : Math.max(...days.values());
  const [at, show] = useState(0);
  const xy = (i: number) => [
    10 + (780 * i) / Math.max(1, entries.length - 1),
    137 - (125 * entries[i][1]) / max,
  ];
  return (
    <div className="trend">
      <div className="flex">
        <b>{history ? t("Пиковый риск за день") : t("Оборот за день")}</b>
        <span className="right mono">
          {entries[at]?.[0]} ·{" "}
          {history ? entries[at]?.[1] : money(entries[at]?.[1] || 0)}
        </span>
      </div>
      <svg
        viewBox="0 0 800 150"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          show(
            Math.max(
              0,
              Math.min(
                entries.length - 1,
                Math.round(
                  ((((e.clientX - box.left) / box.width) * 800 - 10) / 780) *
                    (entries.length - 1),
                ),
              ),
            ),
          );
        }}
      >
        {[12, 75, 137].map((v) => (
          <path key={v} d={"M10 " + v + "h780"} stroke="var(--line)" />
        ))}
        <polyline
          points={entries.map((_, i) => xy(i).join(",")).join(" ")}
          stroke="currentColor"
          strokeWidth="2.5"
          fill="none"
        />
        {entries.map(([d, v], i) => (
          <circle
            key={d}
            cx={xy(i)[0]}
            cy={xy(i)[1]}
            r={i === at ? 6 : 3}
            fill={i === at ? "#ff632c" : "currentColor"}
          >
            <title>
              {d} · {v}
            </title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
function Heat({ rows }: { rows: Transfer[] }) {
  const cells = Array(168).fill(0);
  for (const x of rows)
    cells[
      ((new Date(x.t * 60000).getUTCDay() + 6) % 7) * 24 +
        Number(x.date.slice(11, 13))
    ]++;
  const [idx, choose] = useState(cells.indexOf(Math.max(...cells)));
  const week = [t("Пн"), t("Вт"), t("Ср"), t("Чт"), t("Пт"), t("Сб"), t("Вс")];
  return (
    <div className="heat">
      <div className="flex">
        <b>{t("День недели и час")}</b>
        <span className="right">
          {week[Math.floor(idx / 24)]} {idx % 24}:00 · {cells[idx]}
        </span>
      </div>
      {week.map((day, i) => (
        <div key={day}>
          <small>{day}</small>
          {cells.slice(i * 24, i * 24 + 24).map((n, j) => (
            <button
              key={j}
              title={day + " " + j + ":00 · " + n}
              onPointerEnter={() => choose(i * 24 + j)}
              onClick={() => choose(i * 24 + j)}
              style={{
                background:
                  "rgba(255,92,32," +
                  (0.06 + (0.94 * n) / Math.max(...cells)) +
                  ")",
              }}
            />
          ))}
        </div>
      ))}
      <div>
        <small />
        {cells.slice(0, 24).map((_, i) => (
          <small key={i}>{i % 3 === 0 ? i : ""}</small>
        ))}
      </div>
    </div>
  );
}
function Bars({ pairs }: { pairs: [string, number][] }) {
  const max = Math.max(...pairs.map((x) => x[1]), 1);
  return (
    <div>
      {pairs.map(([v, n], i) => (
        <div key={v} className="stat">
          <div className="flex">
            {v}
            <b className="right">{n}</b>
          </div>
          <div>
            <i
              style={{
                background: colors[i % 6],
                width: (n * 100) / max + "%",
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
export function Channels({ rows }: { rows: Transfer[] }) {
  return (
    <Bars
      pairs={[...new Set(rows.map((x) => x.ch))].map((v) => [
        v,
        rows.filter((x) => x.ch === v).length,
      ])}
    />
  );
}
export function Profile({ b }: { b: Account }) {
  const a = b.all.map((x) => x.a),
    days =
      Math.floor(b.all.at(-1)!.t / 1440) - Math.floor(b.all[0].t / 1440) + 1;
  return (
    <div className="insight">
      <div>
        <Trend rows={b.all} history />
        <small>{t("По всем операциям счёта")}</small>
        <div className="facts">
          {[
            [t("Среднее"), money(sum(b.all) / a.length)],
            [t("Медиана"), money(median(a))],
            [t("Максимум"), money(Math.max(...a))],
            [t("В день"), (a.length / days).toFixed(1)],
            [
              t("До 06:00"),
              Math.round(
                (100 * b.all.filter((x) => +x.date.slice(11, 13) < 6).length) /
                  a.length,
              ) + "%",
            ],
            [t("Получатели"), new Set(b.out.map((x) => x.r)).size],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      </div>
      <div>
        <h2>{t("Каналы")}</h2>
        <Channels rows={b.all} />
      </div>
    </div>
  );
}
function Groups() {
  const { data } = useTrace();
  const groups = useMemo(() => communities(data.rows), [data]);
  const [id, set] = useState(0);
  const g = groups[id];
  return (
    <>
      <div className="flex">
        <h2>Louvain · {groups.length}</h2>
        <select value={id} onChange={(e) => set(+e.target.value)}>
          {groups.map((a, i) => (
            <option key={i} value={i}>
              № {i + 1} · {a.members.length}
            </option>
          ))}
        </select>
      </div>
      <p className="muted">
        {t(
          "Группы построены по частоте переводов. Связь сама по себе не доказывает нарушение.",
        )}
      </p>
      <div className="metrics">
        {[
          [t("Внутренний оборот"), money(sum(g.rows))],
          [t("Счета"), g.members.length],
          [t("Операции"), g.rows.length],
          [t("Высокий риск"), g.rows.filter((x) => x.score >= 70).length],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="flex">
        <b>{t("Лидер по числу операций")}</b>
        <Link id={g.members[0]} />
      </div>
      {g.rows.length > 0 && (
        <Network key={id} rows={g.rows} root={g.members[0]} />
      )}
      <div className="members">
        {g.members.map((v) => (
          <Link key={v} id={v} />
        ))}
      </div>
    </>
  );
}
function Quality() {
  const { data, go } = useTrace();
  const sorted = data.rows
    .filter((x) => x.ml !== null)
    .sort((a, b) => b.ml! - a.ml!);
  return (
    <>
      <h2>{kk ? "Екі нұсқаны салыстыру" : "Как изменились результаты"}</h2>
      <p className="muted">
        {kk
          ? "2 465 жасанды операция, оның 388-і мақсатты. Шек — 70. Бұл жүктелген файлдың бағасы емес."
          : "2 465 синтетических операций, из них 388 целевых. Порог — 70. Сравнение относится только к тесту, а не к загруженному файлу."}
      </p>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              {[
                kk ? "Нұсқа" : "Версия",
                kk ? "Табылды" : "Найдено",
                kk ? "Жалған дабыл" : "Ложные тревоги",
                kk ? "Өткізілді" : "Пропуски",
                "Precision",
                "Recall",
                "F1",
              ].map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[audit.old, audit.updated].map((v, i) => (
              <tr key={i}>
                <td>
                  {i
                    ? kk
                      ? "Қазіргі"
                      : "Текущая"
                    : kk
                      ? "Бастапқы"
                      : "Исходная"}
                </td>
                <td>{v.tp}</td>
                <td>{v.fp}</td>
                <td>{v.fn}</td>
                {[v.precision, v.recall, v.f1].map((f, j) => (
                  <td key={j}>{(f * 100).toFixed(1).replace(".", ",")}%</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">
        {kk
          ? "Қосымша 56 операция анықталды. Жалған дабыл саны 15-ке өсті. 83 қатенің 68-і түнгі жалақы төлемдеріне қатысты."
          : "Нашли ещё 56 целевых переводов ценой 15 дополнительных ложных тревог. Из 83 ложных тревог 68 пришлись на ночные выплаты зарплаты. Перед выводами проверьте назначение платежей."}
      </p>
      <h2>Isolation Forest</h2>
      <p className="muted">
        {t(
          "Модель оценивает необычность операции на текущем файле. Порог сравнения — 60. Балл модели не меняет риск и выгрузку.",
        )}
      </p>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>{t("Сумма")}</th>
              <th>{t("Правила")}</th>
              <th>Isolation Forest</th>
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, 5).map((x) => (
              <tr key={x.id} onClick={() => go(x)}>
                <td>{x.id}</td>
                <td>{money(x.a)}</td>
                <td>
                  <Risk n={x.score} />
                </td>
                <td>{x.ml}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!sorted.length && <p>{t("Нужно минимум 32 операции")}</p>}
      <h2>
        {t("Отдельный синтетический тест · ")}
        {benchmark.count}
      </h2>
      <p>
        {t(
          "Разметка организаторов закрыта. Таблица относится только к сгенерированной выборке.",
        )}
      </p>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Метод")}</th>
              <th>{t("Найдено")}</th>
              <th>{t("Ложные тревоги")}</th>
              <th>{t("Пропуски")}</th>
              <th>Precision</th>
              <th>Recall</th>
            </tr>
          </thead>
          <tbody>
            {[benchmark.rules, benchmark.forest, benchmark.union].map(
              (x, i) => (
                <tr key={i}>
                  <td>
                    {[t("Правила"), "Isolation Forest", t("Любой сигнал")][i]}
                  </td>
                  <td>{x.tp}</td>
                  <td>{x.fp}</td>
                  <td>{x.fn}</td>
                  <td>{(x.precision * 100).toFixed(1)}%</td>
                  <td>{(x.recall * 100).toFixed(1)}%</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function Analytics({ children }: { children: React.ReactNode }) {
  const [tab, choose] = useState(0);
  const {
    data: { rows, accounts, events },
  } = useTrace();
  return (
    <>
      <div className="filterbar analysisTabs">
        {[
          t("Динамика"),
          t("По часам"),
          t("Каналы и схемы"),
          t("Сообщества"),
          t("Модель и тесты"),
        ].map((v, i) => (
          <button
            key={v}
            className={tab === i ? "active" : ""}
            onClick={() => choose(i)}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="analytics" key={tab}>
        {tab === 0 ? (
          children
        ) : tab === 1 ? (
          <div className="insight">
            <div>
              <Trend rows={rows} />
            </div>
            <Heat rows={rows} />
          </div>
        ) : tab === 2 ? (
          <div className="insight">
            <div>
              <h2>{t("Сценарии")}</h2>
              <Bars
                pairs={names.map((n) => [
                  n,
                  events.filter((x) => x.title === n).length,
                ])}
              />
            </div>
            <div>
              <h2>{t("Каналы")}</h2>
              <Channels rows={rows} />
              <h2>{t("Приоритетные счета")}</h2>
              {[...accounts.values()]
                .sort((a, b) => b.score - a.score || sum(b.all) - sum(a.all))
                .slice(0, 4)
                .map((x) => (
                  <div className="flex" key={x.id}>
                    <Link id={x.id} />
                    <small className="right">{money(sum(x.all))}</small>
                    <Risk n={x.score} />
                  </div>
                ))}
            </div>
          </div>
        ) : tab === 3 ? (
          <Groups />
        ) : (
          <Quality />
        )}
      </div>
    </>
  );
}
export function Donut() {
  const {
    data: { rows },
  } = useTrace();
  const a = (100 * rows.filter((x) => x.score >= 70).length) / rows.length,
    b = (100 * rows.filter((x) => x.score >= 40).length) / rows.length;
  return (
    <div
      className="donut"
      style={{
        background:
          "conic-gradient(" +
          shade(90) +
          " " +
          a +
          "%," +
          shade(45) +
          " 0 " +
          b +
          "%," +
          shade(0) +
          " 0)",
      }}
    >
      <b>
        {a.toFixed(1)}%<small>{t("Высокий")}</small>
      </b>
    </div>
  );
}
