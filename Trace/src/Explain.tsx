import { t } from "./language";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Transfer } from "./engine";
import { useTrace, Link, money, names } from "./shared";
const alternatives = [
  t(
    "Возможны расчёты по общему договору. Сопоставьте назначения исходящих платежей и договоры участников.",
  ),
  t(
    "Проверьте возврат займа и отмену платежа. Сопоставьте основания исходной операции и возврата.",
  ),
  t(
    "Проверьте агентские выплаты. Сравните время транзита и обычный профиль каждого посредника.",
  ),
  t("Возможен коллективный сбор. Уточните цель и конечного получателя."),
  t(
    "Проверьте рассрочку и регулярные взносы. Сравните график платежей с документами.",
  ),
  t(
    "Возможна сменная работа или пакетная выплата. Проверьте часовой пояс и расписание.",
  ),
  t(
    "Сверьте часовой пояс и фактическое место операции. Город регистрации терминала может отличаться от местоположения человека.",
  ),
  t("Уточните назначение платежа. Это может быть разовая крупная покупка."),
];
export function Explain({
  x,
  group,
  title,
}: {
  x: Transfer;
  group: Transfer[];
  title?: string;
}) {
  const { data } = useTrace();
  const [open, set] = useState(false),
    [which, ask] = useState(0);
  const [text, respond] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => respond(""), [x.id]);
  const counts = new Map<string, number>();
  for (const r of group)
    for (const id of [r.s, r.r]) counts.set(id, (counts.get(id) || 0) + 1);
  const accounts = [...counts.keys()];
  const central = [...counts].sort((a, b) => b[1] - a[1])[0];
  const hint =
    alternatives[names.indexOf(title || "")] ||
    t("Сопоставьте операцию с привычными суммами и назначением платежа.");
  const prompts = [
    t("Почему такой риск?"),
    t("Ключевой счёт"),
    t("Что проверить?"),
    t("Заключение"),
  ];
  async function model() {
    wait(true);
    try {
      const res = await fetch("/api/brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: which,
          language: document.documentElement.lang,
          signals: [x, ...group.filter((y) => y !== x)]
            .slice(0, 32)
            .map((y) => ({
              ref: group.indexOf(y) + 1,
              from: accounts.indexOf(y.s),
              to: accounts.indexOf(y.r),
              score: y.score,
              ml: y.ml,
              ratio: +y.ratio.toFixed(2),
              hourCount: y.frequency,
              minutes: Math.floor(y.t - group[0].t),
            })),
          kind: names.indexOf(title || ""),
        }),
      });
      if (!res.ok) throw Error();
      const reply = await res.json();
      if (!reply.answer) throw Error();
      if (
        !/#[0-9]+/.test(reply.answer) ||
        Array.from(String(reply.answer).matchAll(/#(\d+)/g)).some(
          (m) => !group[+m[1] - 1],
        )
      )
        throw Error();
      respond(
        reply.answer.replace(
          /#(\d+)/g,
          (s: string, i: string) => group[+i - 1]?.id || s,
        ),
      );
    } catch {
      respond(t("Модель недоступна. Ниже остаётся локальная справка."));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="explain">
      <details>
        <summary>
          {t("Из чего сложилась оценка · ")}
          {x.id} · {x.score}/100
        </summary>
        {x.factors.map((f) => (
          <div className="flex factor" key={f.label}>
            {f.label}
            <b className="right">+{f.value}</b>
          </div>
        ))}
        <p>
          Isolation Forest · {x.ml ?? "—"}{" "}
          {t(
            " / 100 · независимая оценка необычности. Выгрузка использует только правила.",
          )}
        </p>
        <small>
          {t(
            "Сравнение с медианой доступно после трёх списаний. Без сигнала сценария действует предел 69.",
          )}
        </small>
      </details>
      <button className="btn black" onClick={() => set(!open)}>
        <Sparkles />
        Trace Assistant
      </button>
      {open && (
        <div className="brief">
          <div className="filterbar">
            {prompts.map((q, i) => (
              <button
                disabled={busy}
                className={i === which ? "active" : ""}
                key={q}
                onClick={() => {
                  ask(i);
                  respond("");
                }}
              >
                {q}
              </button>
            ))}
          </div>
          <small>
            {t("Черновик для аналитика · по рассчитанным признакам")}
          </small>
          {text && <p>{text}</p>}
          {which === 0 ? (
            <p>
              {x.id} · {x.why} · {x.score}/100
            </p>
          ) : which === 1 ? (
            <div className="flex">
              <Link id={central[0]} /> · {central[1]}{" "}
              {t(" операций в выборке · ")}
              {data.accounts.get(central[0])!.score}/100
            </div>
          ) : which === 2 ? (
            <p>{hint}</p>
          ) : (
            <p>
              {title || x.id} · {money(group[0].a)} · {group[0].date}.{" "}
              {group[0].why}. {hint}
            </p>
          )}
          <small>{group.map((y) => y.id).join(" · ")}</small>
          {location.protocol !== "file:" && (
            <button className="btn" disabled={busy} onClick={model}>
              {busy ? t("Обработка…") : t("Объяснить через LLM")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
