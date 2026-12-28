import type { Account, Transfer, Investigation } from "./engine";
import { median } from "./forest.ts";
type Mark = (g: Transfer[], score: number, why: string, title?: string) => void;

export function contextualSignals(accounts: Map<string, Account>, mark: Mark) {
  const recipients = [...accounts.values()]
    .filter((a) => a.in.length)
    .map((b) => new Set(b.in.map((x) => x.s)).size);
  const popular = Math.max(10, median(recipients) * 4);
  for (const sender of accounts.values()) {
    const cards = sender.out.filter((x) => x.ch === "card" || x.ch === "atm");
    for (let i = 1; i < cards.length; i++) {
      const first = cards[i - 1],
        second = cards[i],
        gap = second.t - first.t;
      if (
        gap <= 45 &&
        first.city.trim().toLowerCase() !== second.city.trim().toLowerCase() &&
        first.r !== second.r &&
        first.ch === second.ch
      ) {
        mark(
          [first, second],
          81,
          "Разные города и получатели за " +
            Math.ceil(gap) +
            " мин. Канал " +
            first.ch +
            ". Проверьте место обработки платежа.",
          "Смена города",
        );
      }
    }
    const prior = new Set<string>();
    for (const [i, x] of sender.out.entries()) {
      const firstTime = !prior.has(x.r);
      prior.add(x.r);
      if (
        !firstTime ||
        i < 3 ||
        x.a < 150000 ||
        x.score >= 70 ||
        x.frequency > 2
      )
        continue;
      const recipient = accounts.get(x.r)!;
      const breadth = new Set(recipient.in.map((y) => y.s)).size;
      const history = sender.out.slice(Math.max(0, i - 100), i).map((y) => y.a);
      const typical = median(history);
      if (
        x.a >= 12 * typical &&
        x.a > Math.max(...history) * 3 &&
        breadth < popular &&
        recipient.in.every((y) => y === x || y.a < x.a * 0.5)
      ) {
        mark(
          [x],
          79,
          "Новый получатель. Сумма в " +
            Math.round(x.a / typical) +
            " раз выше медианы отправителя и более чем вдвое превышает другие поступления адресата.",
          "Нетипичная сумма",
        );
      }
    }
  }
}
export function accountScores(
  accounts: Map<string, Account>,
  events: Investigation[],
) {
  const intermediaries = new Set<string>();
  for (const event of events) {
    const source = new Set(event.group.map((x) => x.s));
    for (const x of event.group) if (source.has(x.r)) intermediaries.add(x.r);
  }
  for (const a of accounts.values()) {
    const top = a.all.reduce((b, c) => (b.score >= c.score ? b : c));
    const outgoing = a.out.filter((x) => x.score >= 70).length,
      incoming = a.in.filter((x) => x.score >= 70).length;
    const transit = intermediaries.has(a.id);
    const base = Math.round(top.score * 0.55);
    const role = transit ? 30 : outgoing ? 16 : incoming > 1 ? 10 : 0;
    const repeat = Math.min(15, Math.max(0, incoming + outgoing - 1) * 5);
    const exposure =
      outgoing || incoming
        ? Math.round(((outgoing + incoming) / a.all.length) * 8)
        : 0;
    a.score = Math.min(100, base + role + repeat + exposure);
    a.detail = {
      top,
      base,
      role,
      repeat,
      exposure,
      transit,
      outgoing,
      incoming,
    };
    a.why = top.id + " · " + top.why;
  }
}
