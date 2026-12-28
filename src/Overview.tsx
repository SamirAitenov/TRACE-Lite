import { t } from "./language";
import { Analytics, Donut } from "./Analytics";
import { useTrace, money, sum, date, shade, level } from "./shared";
import { Covers } from "./Cover";
import { ArrowRight } from "lucide-react";
export function Overview() {
  const {
    data: { rows, events, accounts },
    go,
  } = useTrace();
  const days = new Map<string, number[]>();
  for (const x of rows) {
    let day = date(x);
    if (!days.has(day)) days.set(day, [0, 0]);
    days.get(day)![Number(x.score >= 70)]++;
  }
  const max = Math.max(...[...days.values()].map(([a, b]) => a + b));
  return (
    <>
      <div className="metrics">
        {[
          [t("Оборот"), money(sum(rows))],
          [t("Счета"), accounts.size],
          [t("Операции"), rows.length],
          [t("Высокий риск"), rows.filter((x) => x.score >= 70).length],
        ].map(([a, b], i) => (
          <button key={a} onClick={() => go([2, 3, 2, 1][i])}>
            <small>{a}</small>
            <strong>{b}</strong>
          </button>
        ))}
      </div>
      <Analytics>
        <div className="overview">
          <div>
            <div className="flex">
              <h2>{t("Активность")}</h2>
              <small className="right">
                {date(rows[0])} — {date(rows.at(-1)!)}
              </small>
            </div>
            <div className="chart">
              {[...days.entries()].map(([day, [a, b]], i) => (
                <div
                  key={day}
                  title={
                    day + " · " + (a + b) + t(" операций, высокий риск — ") + b
                  }
                >
                  <i style={{ height: (b / max) * 100 + "%" }} />
                  <b style={{ height: (a / max) * 100 + "%" }} />
                  <small>
                    {i % Math.ceil(days.size / 6) === 0 ? day.slice(0, 5) : ""}
                  </small>
                </div>
              ))}
            </div>
            <small className="chartkey">
              {t("Оранжевый сегмент — высокий риск")}
            </small>
          </div>
          <div>
            <h2>{t("Риск операций")}</h2>
            <Donut />
            {[80, 50, 0].map((n) => {
              let count = rows.filter(
                (x) => level(x.score) === level(n),
              ).length;
              return (
                <div className="stat" key={n}>
                  <div className="flex">
                    {level(n)}
                    <b className="right">{count}</b>
                  </div>
                  <div>
                    <i
                      style={{
                        background: shade(n),
                        width: (count / rows.length) * 100 + "%",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Analytics>
      <div className="controls">
        <h2>
          {t(" Расследования ")}
          <small>{events.length}</small>
        </h2>
        <button className="right" onClick={() => go(1)}>
          {t(" Все дела ")}
          <ArrowRight />
        </button>
      </div>
      {events.length ? (
        <Covers />
      ) : (
        <p>{t("Сценариев высокого риска нет. Проверьте отдельные операции.")}</p>
      )}
      <div className="drop">
        {t(" Перетащите сюда учебный CSV или выберите «Загрузить CSV» ")}
      </div>
    </>
  );
}
