import { Explain } from "./Explain";
import { t, kk } from "./language";
import { Profile } from "./Analytics";
import { useState } from "react";
import { neighbors } from "./engine";
import { Network } from "./Network";
import { Ledger } from "./Ledger";
import { useTrace, Link, Risk, sum, money, ids, level } from "./shared";
export function Accounts() {
  const { data, go } = useTrace();
  const [q, query] = useState(""),
    [risk, setRisk] = useState(t("Все"));
  const rows = [...data.accounts.values()]
    .filter(
      (b) =>
        b.id.toLowerCase().includes(q.trim().toLowerCase()) &&
        (risk === t("Все") || level(b.score) === risk),
    )
    .sort((a, b) => b.score - a.score);
  return (
    <>
      <div className="controls">
        <input
          className="search"
          placeholder={t("Номер счёта")}
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <select value={risk} onChange={(e) => setRisk(e.target.value)}>
          {[t("Все"), t("Высокий"), t("Средний"), t("Низкий")].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <small>
          {rows.length} {t(" счетов")}
        </small>
      </div>
      <div className="wrap">
        <table>
          <thead>
            <tr>
              <th>{t("Счёт")}</th>
              <th>{t("Риск")}</th>
              <th>{t("Поступления")}</th>
              <th>{t("Списания")}</th>
              <th>{t("Контрагентов")}</th>
              <th>{t("Операций")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} title={b.why} onClick={() => go(b.id)}>
                <td>
                  <Link id={b.id} />
                </td>
                <td>
                  <Risk n={b.score} />
                </td>
                <td>{money(sum(b.in))}</td>
                <td>{money(sum(b.out))}</td>
                <td>{ids(b.all).length - 1}</td>
                <td>{b.all.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function Account({ id }: { id: string }) {
  const { data, go } = useTrace(),
    [depth, set] = useState(1),
    [high, filter] = useState(false);
  const b = data.accounts.get(id)!,
    edges = neighbors(data, id, depth, high ? 70 : 0),
    last = b.out.at(-1);
  const detail = b.detail!;
  const events = data.events.filter((e) => ids(e.group).includes(id));
  return (
    <>
      <div className="detailhead flex">
        <h1>{id}</h1>
        <Risk n={b.score} />
      </div>
      <div className="audit">
        <div className="flex">
          <strong>{t("Приоритет счёта")}</strong>
          <small>
            {detail.transit
              ? t("Получал и отправлял внутри дела")
              : detail.outgoing
                ? t("Есть исходящие высокого риска")
                : detail.incoming
                  ? t("Только входящие высокого риска")
                  : t("Нет операций высокого риска")}
          </small>
        </div>
        <div className="parts">
          {[
            [t("Связанная операция"), detail.base],
            [t("Роль в цепочке"), detail.role],
            [t("Повторяемость"), detail.repeat],
            [t("Доля в истории"), detail.exposure],
          ].map(([label, value]) => (
            <div key={label}>
              <strong>+{value}</strong>
              <small>{label}</small>
            </div>
          ))}
          <div>
            <strong>{b.score}/100</strong>
            <small>{t("Итог с пределом 100")}</small>
          </div>
        </div>
        <div className="evidence">
          <button onClick={() => go(detail.top)}>{detail.top.id} ↗</button>
          <p>{detail.top.why}</p>
        </div>
      </div>
      <Profile b={b} />
      <Explain x={b.detail!.top} group={b.all} />
      <div className="metrics">
        {[
          [t("Поступления"), money(sum(b.in))],
          [t("Списания"), money(sum(b.out))],
          [t("Контрагенты"), ids(b.all).length - 1],
          [
            t("Возраст при последнем списании"),
            last ? last.age + t(" дн.") : t("Не указан"),
          ],
        ].map(([a, v]) => (
          <div key={a}>
            <small>{a}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <div className="controls">
        <h2>{t("Связи")}</h2>
        <small>
          {ids(edges).length} {t(" счетов · ")}
          {edges.length} {t(" операций ")}
        </small>
        <label className="flex">
          <input
            type="checkbox"
            checked={high}
            onChange={(e) => filter(e.target.checked)}
          />
          {kk ? "Тек жоғары тәуекел" : "Только высокий риск"}
        </label>
        <div className="filterbar right">
          {[1, 2].map((n) => (
            <button
              className={depth === n ? "active" : ""}
              key={n}
              onClick={() => set(n)}
            >
              {n === 1 ? t("1 шаг") : t("2 шага")}
            </button>
          ))}
        </div>
      </div>
      {edges.length ? (
        <Network key={id + depth + high} rows={edges} root={id} />
      ) : (
        <p>
          {kk ? "Мұндай байланыс жоқ" : "У счёта нет связей с риском от 70"}
        </p>
      )}
      {events.length > 0 && (
        <div className="controls">
          <h2>{t("Дела")}</h2>
          {events.map((e) => (
            <button
              className="btn"
              key={data.events.indexOf(e)}
              onClick={() => go(e)}
            >
              {e.title} № {data.events.indexOf(e) + 1} ↗
            </button>
          ))}
        </div>
      )}
      <div className="controls">
        <h2>{t("Операции счёта")}</h2>
      </div>
      <Ledger rows={[...b.all].reverse()} />
    </>
  );
}
