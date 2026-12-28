import { kk } from "./language";
import { useTrace, money, sum, duration } from "./shared";
import type { Transfer, Investigation } from "./engine";
type Destination = number | string | Transfer | Investigation;
export function Walkthrough({
  step,
  move,
}: {
  step: number;
  move: (i: number, d: Destination) => void;
}) {
  const { data } = useTrace();
  const item = data.events.find(
    (e) => e.group.some((x) => x.id === "T000803") && e.group.length === 7,
  );
  if (!item) return null;
  const g = item.group,
    x = g[0],
    end = g.at(-1)!.r,
    b = data.accounts.get(x.r)!,
    d = b.detail!;
  const collected = sum(g.filter((z) => z.r === end));
  const slides: [Destination, string, string][] = [
    [
      x,
      kk ? "Аударым" : "Перевод",
      kk
        ? `${x.id} · ${money(x.a)}. Граф астындағы есепті ашыңыз. Тәуекел ұпайы — ${x.factors.map((f) => f.value).join(" + ")} = ${x.score}.`
        : `${x.id} · ${money(x.a)}. Под графом раскройте расчёт. За схему и сумму начислено ${x.factors.map((f) => f.value).join(" + ")} = ${x.score} балла. Это приоритет проверки.`,
    ],
    [
      item,
      kk ? "Маршрут" : "Маршрут",
      kk
        ? `▶ түймесін басыңыз. ${duration(g)} ішінде ${end} шотына ${money(collected)} түсті. Істің ұпайы ең жоғары операцияға тең — ${item.score}.`
        : `Нажмите ▶ под графом. Три ветви сходятся на ${end}. За ${duration(g)} поступило ${money(collected)}. Риск дела ${item.score} равен максимуму по семи операциям.`,
    ],
    [
      x.r,
      kk ? "Шот" : "Счёт",
      kk
        ? `Екі қадамды және жоғары тәуекелді таңдаңыз. ${x.r} ақша қабылдап, қайта жіберген. Ұпай 100-мен шектеледі.`
        : `${x.r} получил и отправил деньги. Сумма вкладов ${d.base + d.role + d.repeat + d.exposure} ограничена сотней. Ниже выберите «2 шага» и «Только высокий риск», чтобы увидеть конечный счёт.`,
    ],
    [
      item,
      kk ? "Тексеру" : "Решение",
      kk
        ? "Ортақ шартты тексеріңіз. Істі тексеруге жіберіп, жазба қосыңыз. PDF есепті сақтаңыз."
        : "Так могут выглядеть и расчёты по общему договору. Нажмите «На проверку», запишите, какие документы запросить, и скачайте PDF. Вывод остаётся за аналитиком.",
    ],
    [
      0,
      kk ? "Нәтиже" : "Результат",
      kk
        ? "Тест нәтижелерін шолудан қараңыз. Экспорт барлық операцияны қамтиды."
        : "Вкладка «Модель и тесты» показывает ошибки на синтетических примерах. На файле организаторов точность неизвестна. «Экспорт» сохраняет все 1 000 оценок в results.csv.",
    ],
  ];
  if (step < 0)
    return (
      <button className="tourStart" onClick={() => move(0, slides[0][0])}>
        {kk ? "Мысалды қарау" : "Разобрать пример"} ↗
      </button>
    );
  const [, title, note] = slides[step];
  return (
    <section className="tour" aria-live="polite">
      <div>
        <strong>
          {step + 1} / {slides.length}　{title}
        </strong>
        <p>{note}</p>
      </div>
      <div>
        {step > 0 && (
          <button onClick={() => move(step - 1, slides[step - 1][0])}>
            ← {kk ? "Артқа" : "Назад"}
          </button>
        )}
        <button
          className="btn black"
          onClick={() =>
            move(
              step + 1 === slides.length ? -1 : step + 1,
              slides[step + 1]?.[0] ?? 0,
            )
          }
        >
          {step + 1 === slides.length
            ? kk
              ? "Аяқтау"
              : "Завершить"
            : kk
              ? "Келесі"
              : "Далее"}{" "}
          →
        </button>
        <button
          aria-label={kk ? "Жабу" : "Закрыть"}
          onClick={() => move(-1, slides[step][0])}
        >
          ×
        </button>
      </div>
    </section>
  );
}
