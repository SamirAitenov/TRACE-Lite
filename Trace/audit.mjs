import fs from "node:fs";
import assert from "node:assert/strict";
import { analyse, parse, neighbors, results } from "./src/engine.ts";
import * as base from "./tests/reference/engine.ts";
import { randomGenerator } from "./src/forest.ts";
const header = fs
  .readFileSync("transactions.csv", "utf8")
  .split("\n")[0]
  .trim();
const data = [],
  label = new Map();
const random = randomGenerator(140328),
  rand = (a, b) => a + Math.floor(random() * (b - a + 1));
const cities = ["Астана", "Актобе", "Алматы", "Атырау"];
function group(i) {
  const sender = "B" + i + "_",
    day = Date.UTC(2024, 0, 1 + i);
  function put(
    m,
    a,
    b,
    v,
    type = "ordinary",
    suspect = false,
    ch = "mobile",
    city = 0,
  ) {
    const id = "R" + (data.length + 1);
    data.push(
      [
        id,
        new Date(day + m * 60000).toISOString().slice(0, 19).replace("T", " "),
        sender + a,
        sender + b,
        Math.round(v),
        ch,
        cities[city],
        rand(40, 2800),
      ].join(","),
    );
    label.set(id, { type, suspect });
  }
  for (let j = 0; j < rand(9, 21); j++)
    put(
      rand(300, 1350),
      "normal" + rand(0, 4),
      "shop" + rand(0, 6),
      rand(500, 80000),
    );
  const start = rand(420, 650),
    amount = rand(25000, 850000),
    k = i % 12;
  if (k <= 3) {
    const slow = k === 1,
      cycle = k === 2,
      n = k === 3 ? 3 : rand(4, 6);
    let t = start,
      v = amount;
    for (let j = 0; j < n; j++) {
      put(
        t,
        j,
        cycle && j === n - 1 ? 0 : j + 1,
        v,
        cycle ? "cycle" : slow ? "slow" : "fast",
        true,
      );
      v *= 1 - rand(1, 5) * 0.01;
      t += slow ? rand(65, 155) : rand(8, 44);
    }
  } else if (k === 4 || k === 5) {
    put(
      start,
      1,
      2,
      rand(1000, 16000),
      k === 4 ? "card" : "travel",
      k === 4,
      "card",
      1,
    );
    put(
      start + (k === 4 ? rand(6, 58) : rand(25, 240)),
      1,
      3,
      rand(2000, 24000),
      k === 4 ? "card" : "travel",
      k === 4,
      "card",
      2,
    );
  } else if (k === 6 || k === 7) {
    for (let j = 0; j < rand(5, 9); j++)
      put(start - 360 + j * 18, "a", "store", rand(4000, 19500));
    put(
      start,
      "a",
      "new",
      rand(125000, 500000),
      k === 6 ? "spike" : "purchase",
      k === 6,
    );
  } else if (k === 8) {
    for (let j = 0; j < rand(5, 10); j++)
      put(
        start + j * 4,
        "p",
        "staff" + j,
        rand(110000, 340000),
        "payroll",
        false,
        "web",
      );
  } else if (k === 9) {
    for (let j = 0; j < 4; j++)
      put(
        start + j * rand(12, 38),
        "split",
        "target",
        rand(48600, 49990),
        "repeated",
        true,
      );
  } else if (k === 10) {
    const v = rand(110000, 540000);
    put(start, "origin", "hub", v, "fan", true);
    for (let j = 0; j < 3; j++) {
      put(start + rand(2, 15) + j, "hub", j, v * 0.32, "fan", true);
      put(start + rand(30, 94) + j, j, "end", v * 0.3, "fan", true);
    }
  } else {
    for (let j = 0; j < rand(4, 8); j++)
      put(100 + j * 3, "office", j, rand(2000, 75000), "night payroll", false);
  }
}
for (let i = 0; i < 144; i++) group(i);
const sample = [header, ...data].join("\n");
function assess(engine) {
  const { rows } = engine.analyse(engine.parse(sample));
  const byType = {};
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0;
  for (const x of rows) {
    const { type, suspect } = label.get(x.id);
    const m = (byType[type] ??= { count: 0, errors: 0 });
    m.count++;
    if (x.score >= 70 !== suspect) m.errors++;
    if (x.score >= 70) {
      if (suspect) tp++;
      else fp++;
    } else if (suspect) fn++;
    else tn++;
  }
  return {
    tp,
    fp,
    fn,
    tn,
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
    byType,
  };
}
const report = {
  size: data.length,
  old: assess(base),
  updated: assess({ analyse, parse }),
};
console.log(report);
if (process.argv.includes("--write")) {
  fs.writeFileSync("src/audit.json", JSON.stringify(report, null, 2));
  fs.writeFileSync("fixtures/challenge.csv", sample);
  fs.writeFileSync(
    "fixtures/challenge-labels.csv",
    "transaction_id,label,scenario\n" +
      [...label]
        .map(([id, m]) => [id, +m.suspect, m.type].join(","))
        .join("\n"),
  );
} else
  assert.deepEqual(
    report,
    JSON.parse(fs.readFileSync("src/audit.json", "utf8")),
  );
const demo = fs.readFileSync("transactions.csv", "utf8");
const d = analyse(parse(demo));
for (const b of d.accounts.values()) {
  const { base, role, repeat, exposure } = b.detail;
  assert.equal(Math.min(100, base + role + repeat + exposure), b.score);
  if (!b.detail.outgoing && b.detail.incoming === 1) assert(b.score < 70);
}
assert.equal(
  results(
    analyse(
      parse([header, ...demo.trim().split("\n").slice(1).reverse()].join("\n")),
    ).rows,
  ),
  results(d.rows),
);
const noise = randomGenerator(884);
for (const size of [5000, 10000]) {
  const synthetic = [
    header,
    ...Array.from({ length: size }, (_, i) =>
      [
        "B" + i,
        new Date(Date.UTC(2025, 1, 1, 0, i * 2))
          .toISOString()
          .slice(0, 19)
          .replace("T", " "),
        "N" + Math.floor(noise() * 650),
        "N" + (650 + Math.floor(noise() * 650)),
        500 + Math.ceil(noise() * 47000),
        "mobile",
        "Demo",
        500,
      ].join(","),
    ),
  ].join("\n");
  const start = performance.now(),
    set = analyse(parse(synthetic));
  assert.equal(set.rows.length, size);
  assert(neighbors(set, set.rows[0].s, 2).length >= 1);
  console.log(size, Math.round(performance.now() - start), "ms");
}
