import { analyse, parse } from "./src/engine.ts";
import { randomGenerator } from "./src/forest.ts";
import fs from "node:fs";
import assert from "node:assert/strict";
const csv = [
  "transaction_id,timestamp,sender_account,receiver_account,amount,channel,city,sender_account_age_days",
];
const labels = [],
  rng = randomGenerator(84712);
function add(day, minute, a, b, amount, label) {
  const time = new Date(Date.UTC(2025, 0, 1 + day, 0, minute))
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
  const id = "S" + labels.length;
  csv.push(
    [
      id,
      time,
      "A" + day + "_" + a,
      "A" + day + "_" + b,
      amount,
      "mobile",
      "Demo",
      90 + day,
    ].join(","),
  );
  labels.push([id, label]);
}
for (let day = 0; day < 40; day++) {
  for (let j = 0; j < 24; j++)
    add(
      day,
      400 + j * 35,
      "user" + (j % 4),
      "store" + (j % 6),
      Math.round(1500 + 47000 * rng()),
      0,
    );
  const start = 420 + Math.floor(500 * rng()),
    v = 80000 + Math.round(500000 * rng());
  const kind = day % 8;
  if (kind === 0 || kind === 1 || kind === 6) {
    for (let i = 0; i < 4; i++)
      add(
        day,
        start + i * (kind === 6 ? 110 : 18),
        i,
        kind === 1 && i === 3 ? 0 : i + 1,
        Math.round(v * 0.98 ** i),
        1,
      );
  } else if (kind === 2 || kind === 7) {
    for (let i = 0; i < 5; i++)
      add(
        day,
        125 + i * 3,
        "batch",
        i,
        Math.round(30000 * rng() + 5000),
        kind === 7 ? 0 : 1,
      );
  } else if (kind === 3) {
    for (let i = 0; i < 4; i++)
      add(day, start + i * 27, "send", "recv", 49900 - i * 100, 1);
  } else if (kind === 4) {
    add(day, start, "src", "hub", v, 1);
    for (let i = 0; i < 3; i++) {
      add(day, start + 3 + i, "hub", i, Math.floor(v * 0.32), 1);
      add(day, start + 20 + i, i, "end", Math.floor(v * 0.31), 1);
    }
  } else {
    for (let i = 0; i < 12; i++)
      add(day, start + i, "fund" + i, "donation", 5000, 0);
  }
}
const { rows } = analyse(parse(csv.join("\n")));
const truth = new Map(labels);
function measure(flag) {
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0;
  for (const x of rows)
    if (flag(x)) {
      if (truth.get(x.id)) tp++;
      else fp++;
    } else if (truth.get(x.id)) fn++;
    else tn++;
  return {
    tp,
    fp,
    fn,
    tn,
    precision: tp / (tp + fp || 1),
    recall: tp / (tp + fn || 1),
  };
}
const test = {
  count: rows.length,
  rules: measure((x) => x.score >= 70),
  forest: measure((x) => x.ml >= 60),
  union: measure((x) => x.score >= 70 || x.ml >= 60),
};
console.log(test);
assert(
  rows.every((x) => x.factors.reduce((a, y) => a + y.value, 0) === x.score),
);
if (process.argv.includes("--write")) {
  fs.mkdirSync("fixtures", { recursive: true });
  fs.writeFileSync("fixtures/synthetic.csv", csv.join("\n"));
  fs.writeFileSync(
    "fixtures/labels.csv",
    "transaction_id,label\n" + labels.map((x) => x.join(",")).join("\n"),
  );
  fs.writeFileSync("src/benchmark.json", JSON.stringify(test, null, 2));
} else
  assert.deepEqual(
    test,
    JSON.parse(fs.readFileSync("src/benchmark.json", "utf8")),
  );
