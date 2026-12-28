import { t, kk } from "./language";
import { Explain } from "./Explain";
import { useState, useEffect } from "react";
import { Play, Pause, Bookmark } from "lucide-react";
import { Investigation, Transfer } from "./engine";
import {
  sum,
  useTrace,
  pad,
  Risk,
  date,
  Link,
  money,
  duration,
} from "./shared";
import { Ledger } from "./Ledger";
import { Network } from "./Network";
export function Operation({ x }: { x: Transfer }) {
  const { data, go } = useTrace();
  return (
    <>
      <div className="detailhead flex">
        <h1>{x.id}</h1>
        <Risk n={x.score} />
      </div>
      <div className="reason">
        <h2>{money(x.a)}</h2>
        <p>{x.why}</p>
      </div>
      <div className="summary">
        <Link id={x.s} /> → <Link id={x.r} />
        <span>{x.date}</span>
        <span>
          {x.city} · {x.ch}
        </span>
        <span>
          {t("Счёту отправителя ")}
          {x.age} {t(" дн.")}
        </span>
      </div>
      <Network rows={[x]} />
      <Explain x={x} group={[x]} />
      <div className="controls">
        {data.events
          .filter((e) => e.group.includes(x))
          .map((e) => (
            <button
              className="btn black"
              key={data.events.indexOf(e)}
              onClick={() => go(e)}
            >
              {t(" Открыть дело · ")}
              {e.title} ↗
            </button>
          ))}
      </div>
    </>
  );
}
export function CaseDetail({ item }: { item: Investigation }) {
  const { data, reviews, save, go } = useTrace();
  const id = data.events.indexOf(item),
    review = reviews[id],
    rows = item.group;
  const [index, set] = useState(rows.length - 1),
    [playing, play] = useState(false);
  const active = rows[index];
  const entry = rows[0],
    destination = rows.at(-1)!.r;
  const sent = sum(rows.filter((x) => x.s === entry.r)),
    received = sum(rows.slice(1).filter((x) => x.r === destination));
  const [speed, rate] = useState(1);
  useEffect(() => {
    if (!playing) return;
    if (index === rows.length - 1) {
      play(false);
      return;
    }
    const timer = setTimeout(() => set((v) => v + 1), 1200 / speed);
    return () => clearTimeout(timer);
  }, [playing, index, rows, speed]);
  function pick(i: number) {
    play(false);
    set(i);
  }
  return (
    <>
      <div className="detailhead flex">
        <h1>
          {item.title}
          <sup>№ {pad(id + 1)}</sup>
        </h1>
        <button
          className="btn black right"
          onClick={() => {
            if (!review) save(id, { status: t("На проверке"), note: "" });
            else if (
              !review.note ||
              confirm(t("Снять с проверки и удалить заметку?"))
            )
              save(id);
          }}
        >
          <Bookmark />
          {review ? t("Снять с проверки") : t("На проверку")}
        </button>
      </div>
      <div className="reason">
        <Risk n={item.score} />
        <p>{item.why}</p>
        <div className="right">
          <strong>{date(rows[0])}</strong>
          <br />
          <small>
            {rows.length} {t(" операций · ")}
            {duration(rows)}
          </small>
        </div>
      </div>
      {review && (
        <div className="summary">
          <select
            value={t(review.status)}
            onChange={(e) => save(id, { ...review, status: e.target.value })}
          >
            {[
              t("На проверке"),
              t("Требует анализа"),
              t("Ложное срабатывание"),
              t("Проверка завершена"),
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <textarea
            placeholder={t("Заметка аналитика")}
            value={review.note}
            onChange={(e) => save(id, { ...review, note: e.target.value })}
          />
        </div>
      )}
      <Network rows={rows} selected={index} pick={pick} />
      <div className="playbar flex">
        <button
          aria-label={t("Воспроизведение")}
          onClick={() => {
            if (index === rows.length - 1) set(0);
            play(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <select
          aria-label={t("Скорость")}
          value={speed}
          onChange={(e) => rate(+e.target.value)}
        >
          {[0.5, 1, 2, 4].map((v) => (
            <option key={v} value={v}>
              {v}×
            </option>
          ))}
        </select>
        <time>{rows[0].date.slice(11)}</time>
        <input
          type="range"
          min="0"
          max={rows.length - 1}
          value={index}
          onChange={(e) => pick(+e.target.value)}
        />
        <time>{rows.at(-1)!.date.slice(11)}</time>
        <button className="inspect" onClick={() => go(active)}>
          {active.id} · {money(active.a)} ↗
        </button>
      </div>
      <div className="stepInfo">
        <b>{active.date.slice(11)}</b>
        <Link id={active.s} /> → <Link id={active.r} />
        <strong>{money(active.a)}</strong>
        <small>
          {index === rows.length - 1
            ? t("Маршрут завершён")
            : index + 1 + " / " + rows.length}
        </small>
      </div>
      {item.title === t("Разделение и сбор") && (
        <section className="audit">
          <strong>
            {kk ? "Бүкіл маршрут бойынша" : "По всему маршруту"} ·{" "}
            <Link id={entry.r} /> → <Link id={destination} />
          </strong>
          <div className="parts">
            {[
              [kk ? "Кіріс" : "На входе", money(entry.a)],
              [kk ? "Бөлінді" : "Распределено", money(sent)],
              [kk ? "Жиналды" : "Собрано", money(received)],
              [
                kk ? "Бастапқы сомадан" : "От входящей суммы",
                ((100 * received) / entry.a).toFixed(1).replace(".", ",") + "%",
              ],
              [kk ? "Айырма" : "Разница", money(entry.a - received)],
            ].map(([k, v]) => (
              <div key={k}>
                <strong>{v}</strong>
                <small>{k}</small>
              </div>
            ))}
          </div>
          <small>
            {kk
              ? "Айырма осы тізбекте бақыланбайды. Бұл шығынды дәлелдемейді."
              : "Разница не прослеживается в этой цепочке. Считать её потерей или комиссией без других данных нельзя."}
          </small>
        </section>
      )}
      <Explain x={active} group={rows} title={item.title} />
      <div className="controls">
        <h2>{t("Хронология")}</h2>
        <small className="right">
          {index + 1} / {rows.length}
        </small>
      </div>
      <Ledger rows={rows} pick={pick} selected={index} />
    </>
  );
}
