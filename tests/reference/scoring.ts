import type { Transfer, Account, Investigation } from "./engine";
import { isolationForest } from "./forest.ts";
export function finalize(
  rows: Transfer[],
  events: Investigation[],
  accounts: Map<string, Account>,
) {
  isolationForest(rows);
  for (const x of rows) {
    x.rule = x.score;
    const grouped = x.rule >= 70;
    const behavior = Math.min(
      16,
      Math.round(Math.log2(Math.max(1, x.ratio)) * 4),
    );
    const speed = Math.min(12, Math.max(0, x.frequency - 1) * 3);
    const timing = +x.date.slice(11, 13) < 6 ? 6 : 0;
    const amount = x.a >= 150000 ? 10 : 0;
    const signals = [
      { label: "Отклонение от медианы", value: x.rule === 55 ? 0 : behavior },
      { label: "Серия за час", value: [82, 48].includes(x.rule) ? 0 : speed },
      { label: "Ночное время", value: [20, 82].includes(x.rule) ? 0 : timing },
      {
        label: "Размер перевода",
        value: [45, 55].includes(x.rule) || behavior ? 0 : amount,
      },
    ];
    const extra = signals.sort((a, b) => b.value - a.value).slice(0, 2);
    const base = grouped ? x.rule - 8 : x.rule;
    const ceiling = grouped ? 100 : 69;
    x.factors = [{ label: x.why, value: base }];
    x.score = base;
    for (const f of extra) {
      const value = Math.min(
        ceiling - x.score,
        grouped ? Math.round(f.value / 3) : f.value,
      );
      if (value) {
        x.factors.push({ ...f, value });
        x.score += value;
      }
    }
    x.rule = x.score;
  }
  for (const e of events) e.score = Math.max(...e.group.map((x) => x.score));
  for (const b of accounts.values()) {
    const top = b.all.reduce((a, c) => (a.score >= c.score ? a : c));
    b.score = top.score;
    b.why = "Максимум по " + top.id + " · " + top.why;
  }
}
