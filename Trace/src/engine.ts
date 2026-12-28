import { contextualSignals } from "./evidence.ts";
import { median } from "./forest.ts";
import { finalize } from "./scoring.ts";
export type Transfer = {
  id: string;
  date: string;
  t: number;
  s: string;
  r: string;
  a: number;
  ch: string;
  city: string;
  age: number;
  ratio: number;
  frequency: number;
  partners: number;
  ml: number | null;
  rule: number;
  factors: { label: string; value: number }[];
  score: number;
  why: string;
};
export type Account = {
  detail?: {
    top: Transfer;
    base: number;
    role: number;
    repeat: number;
    exposure: number;
    transit: boolean;
    outgoing: number;
    incoming: number;
  };
  id: string;
  in: Transfer[];
  out: Transfer[];
  all: Transfer[];
  score: number;
  why: string;
};
export type Investigation = {
  group: Transfer[];
  score: number;
  why: string;
  title: string;
};
export function parse(text: string): Transfer[] {
  const lines = text.trim().split(/\r?\n/),
    headers = lines
      .shift()!
      .split(",")
      .map((x) => x.trim().replace(/^"|"$/g, ""));
  const cols =
    "transaction_id timestamp sender_account receiver_account amount channel city sender_account_age_days".split(
      " ",
    );
  for (let c of cols)
    if (!headers.includes(c)) throw Error("Отсутствует колонка " + c);
  if (new Set(headers).size !== headers.length)
    throw Error("Название колонки повторяется");
  if (lines.length > 10000)
    throw Error("Учебный режим поддерживает до 10 000 строк");
  if (!lines.length) throw Error("Нет операций");
  const ids = new Set();
  return lines
    .map((line, i) => {
      if (line.length > 4096 || line.split('"').length % 2 === 0)
        throw Error("Некорректная строка " + (i + 2));
      const parts = line
        .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        .map((x) => x.trim().replace(/^"|"$/g, ""));
      let [id, date, s, r, a, ch, city, age] = cols.map(
        (k) => parts[headers.indexOf(k)],
      );
      const t = Date.parse(date?.replace(" ", "T") + "Z") / 60000;
      if (
        parts.length !== headers.length ||
        !id ||
        ids.has(id) ||
        ![id, s, r].every((x) => x && /^[\w][\w.-]*$/.test(x)) ||
        s === r ||
        !ch ||
        !city ||
        !age ||
        !/^\d+$/.test(age) ||
        !Number.isSafeInteger(+age) ||
        +age < 0 ||
        !/^\d+(?:[.]\d{1,2})?$/.test(a) ||
        !(+a > 0) ||
        !isFinite(+a) ||
        +a > 1e12 ||
        !isFinite(t) ||
        new Date(t * 60000).toISOString().slice(0, 19).replace("T", " ") !==
          date
      )
        throw Error("Проверьте строку " + (i + 2) + " и уникальность ID");
      ids.add(id);
      return {
        id,
        date,
        t,
        s,
        r,
        a: +a,
        ch,
        city,
        age: +age,
        ratio: 1,
        frequency: 1,
        partners: 1,
        ml: null,
        rule: 0,
        factors: [],
        score: 5,
        why: "Сильных сигналов по выбранным правилам нет",
      };
    })
    .sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
}
export function analyse(rows: Transfer[]) {
  const accounts = new Map<string, Account>(),
    events: Investigation[] = [];
  for (const x of rows)
    for (const k of new Set([x.s, x.r])) {
      if (!accounts.has(k))
        accounts.set(k, { id: k, score: 0, why: "", in: [], out: [], all: [] });
      const a = accounts.get(k)!;
      a.all.push(x);
      if (x.s === k) a.out.push(x);
      if (x.r === k) a.in.push(x);
    }
  function mark(group: Transfer[], score: number, why: string, title?: string) {
    if (events.length > 2000)
      throw Error("Слишком много пересечений. Сократите период.");
    if (title) events.push({ group, score, why, title });
    for (const x of group)
      if (score > x.score) Object.assign(x, { score, why });
  }
  const sum = (g: Transfer[]) => g.reduce((v, x) => v + x.a, 0),
    distinct = (g: Transfer[], k: "s" | "r") =>
      new Set(g.map((x) => x[k])).size;
  for (const [k, b] of accounts) {
    const history: number[] = [];
    const contacts = new Set<string>();
    let left = 0;
    let seen = 0;
    for (const x of b.out) {
      while (b.out[left].t < x.t - 60) left++;
      x.frequency = ++seen - left;
      contacts.add(x.r);
      x.partners = contacts.size;
      if (history.length >= 3) {
        const base = median(history.slice(-100));
        x.ratio = x.a / base;
        if (x.a >= base * 6)
          mark(
            [x],
            55,
            "Сумма в " +
              (x.a / base).toFixed(1) +
              " раза выше медианы предыдущих переводов (" +
              base +
              " ₸)",
          );
      }
      history.push(x.a);
      const h = +x.date.slice(11, 13);
      if (x.a >= 150000)
        mark(
          [x],
          45,
          "Крупный перевод от 150 000 ₸ без подтверждённой цепочки",
        );
      if (h < 6) mark([x], 20, "Ночной перевод до 06:00");
      if (x.age <= 30)
        mark([x], 22, "Счёт отправителя существует не более месяца");
      const future = b.out.filter((y) => y.t >= x.t && y.t - x.t <= 360);
      if (h < 6) {
        const n = future.filter(
          (y) => y.t - x.t <= 20 && +y.date.slice(11, 13) < 6,
        );
        if (distinct(n, "r") >= 4 && x.score < 80)
          mark(
            n,
            82,
            "За 20 минут ночью средства ушли на " +
              distinct(n, "r") +
              " разных счетов",
            "Ночная серия",
          );
      }
      for (const limit of [50000, 100000]) {
        const near = future.filter(
          (y) => y.r === x.r && y.a >= limit * 0.985 && y.a < limit,
        );
        if (near.includes(x) && near.length >= 3 && x.score < 85)
          mark(
            near,
            86,
            near.length +
              " платежей одному получателю чуть ниже " +
              limit +
              " ₸ за 6 часов или быстрее",
            "Дробление",
          );
      }
      const batch = future.filter((y) => y.t - x.t <= 60 && y.ch === "web");
      if (batch.includes(x) && distinct(batch, "r") >= 10)
        mark(
          batch,
          48,
          "Массовая веб-выплата разным получателям. Возможна зарплатная ведомость",
        );
    }
    for (const x of b.in) {
      const recent = b.in.filter((y) => y.t <= x.t && x.t - y.t <= 36 * 60);
      if (distinct(recent, "s") >= 7 && x.a / sum(recent) < 0.5)
        mark(
          recent,
          40,
          "Семь и более отправителей за 36 часов. Возможен общий сбор",
        );
      if (x.a < 50000) continue;

      const branches = b.out.filter(
        (y) => y.t > x.t && y.t - x.t <= 60 && y.a < x.a * 0.8,
      );
      const byEnd = new Map<string, Map<string, Transfer[]>>();
      for (const y of branches)
        for (const z of accounts.get(y.r)!.out) {
          if (
            z.t <= y.t ||
            z.t - x.t > 90 ||
            z.a / y.a < 0.9 ||
            z.a > y.a ||
            [x.s, k, y.r].includes(z.r)
          )
            continue;
          if (!byEnd.has(z.r)) byEnd.set(z.r, new Map());
          byEnd.get(z.r)!.set(y.r, [y, z]);
        }
      for (const [end, m] of byEnd) {
        const paths = [...m.values()],
          total = sum(paths.map((p) => p[1]));
        if (
          paths.length >= 3 &&
          sum(paths.map((p) => p[0])) <= x.a &&
          total / x.a >= 0.85 &&
          total <= x.a
        )
          mark(
            [x, ...paths.flat()].sort((a, b) => a.t - b.t),
            99,
            "Через " +
              paths.length +
              " ветви на " +
              end +
              " поступило " +
              total.toLocaleString("ru-RU") +
              " ₸ за " +
              Math.floor(Math.max(...paths.map((p) => p[1].t)) - x.t) +
              " мин. Это " +
              ((100 * total) / x.a).toFixed(1) +
              "% от " +
              x.a.toLocaleString("ru-RU") +
              " ₸.",
            "Разделение и сбор",
          );
      }
    }
    for (const y of b.out) {
      const g = b.in.filter((x) => x.t < y.t && y.t - x.t <= 2160);
      if (distinct(g, "s") >= 7 && y.a / sum(g) >= 0.85 && y.a / sum(g) <= 1.02)
        mark(
          [...g, y],
          92,
          distinct(g, "s") +
            " отправителей за 36 часов, затем выведено " +
            Math.round((100 * y.a) / sum(g)) +
            "% поступлений",
          "Сбор и вывод",
        );
    }
  }
  let visits = 0;
  function follow(path: Transfer[]) {
    if (++visits > 150000)
      throw Error("Слишком плотная сеть. Выберите меньший период.");
    const first = path[0],
      last = path.at(-1)!;
    if (last.r === first.s) {
      if (path.length >= 3 && last.a >= first.a * 0.9)
        mark(
          path,
          97,
          "Возврат к отправителю за " +
            Math.ceil(last.t - first.t) +
            " мин. Сохранилось " +
            Math.round((last.a / first.a) * 100) +
            "% суммы",
          "Замкнутый маршрут",
        );
      return;
    }

    const next = accounts
      .get(last.r)!
      .out.filter(
        (y) =>
          y.t > last.t &&
          y.t - last.t <= 240 &&
          y.t - first.t <= 480 &&
          y.a >= 0.9 * last.a &&
          y.a <= last.a &&
          !path.some((x) => x.s === y.s),
      );
    const fast = path.slice(1).every((y, i) => y.t - path[i].t <= 60);
    const extended =
      !fast &&
      path.length >= 4 &&
      last.a >= first.a * 0.9 &&
      path
        .slice(1)
        .every((y, i) => y.t - path[i].t <= 150 && y.a < path[i].a) &&
      new Set(path.map((x) => x.s)).size === path.length;
    if (
      (!next.length || path.length === 6) &&
      path.length >= 3 &&
      (fast || extended) &&
      !path.some((x) => x.score >= 88)
    )
      mark(
        path,
        extended ? 88 : 94,
        extended
          ? "Последовательных переводов — " +
              path.length +
              ". Сохранено " +
              Math.round((last.a / first.a) * 100) +
              "% за " +
              Math.ceil(last.t - first.t) +
              " мин."
          : "Переводов подряд — " +
              path.length +
              ". На каждом шаге за час передано не менее 90% поступления",
        "Транзит",
      );
    if (path.length < 6) for (const y of next) follow([...path, y]);
  }
  for (const x of rows) if (x.a >= 50000) follow([x]);
  contextualSignals(accounts, mark);
  finalize(rows, events, accounts);
  return { rows, accounts, events: events.sort((a, b) => b.score - a.score) };
}

export const results = (rows: Transfer[]) =>
  "transaction_id,risk_score\n" +
  rows.map((x) => x.id + "," + x.score).join("\n") +
  "\n";
export type Analysis = ReturnType<typeof analyse>;
export function neighbors(
  data: Analysis,
  id: string,
  depth: number,
  minimum = 0,
) {
  const seen = new Set([id]),
    edges = new Set<Transfer>();
  for (let i = 0; i < depth; i++)
    for (const key of [...seen])
      for (const row of data.accounts.get(key)!.all) {
        if (row.score < minimum) continue;
        seen.add(row.s);
        seen.add(row.r);
        edges.add(row);
      }
  return [...edges].sort((a, b) => a.t - b.t);
}
