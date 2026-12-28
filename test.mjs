import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { analyse, parse, results, neighbors } from "./src/engine.ts";
const csv = readFileSync("transactions.csv", "utf8");
const data = analyse(parse(csv));
assert.equal(data.rows.length, 1000);
assert.equal(data.accounts.size, 205);
assert.equal(
  data.rows.reduce((s, x) => s + x.a, 0),
  52570190,
);
assert(
  data.events.some(
    (e) => e.title === "Разделение и сбор" && e.group.length === 7,
  ),
);
assert(data.events.some((e) => e.title === "Транзит"));
for (const item of [...data.rows, ...data.accounts.values()])
  assert(item.score >= 0 && item.score <= 100 && item.why);
const header = csv.split("\n")[0];
assert.throws(() => parse("amount\n0"));
assert.throws(() => parse(header));
const row = csv.split("\n")[1];
assert.throws(() => parse([header, row, row].join("\n")));
assert.throws(() => parse([header, row.replace("2670", "-99")].join("\n")));
const sample = analyse(
  parse(
    [
      header,
      ...[400000, 387000, 372000].map((a, i) =>
        [
          "X" + i,
          "2026-01-03 10:" + i + "0:00",
          "A" + i,
          "A" + (i + 1),
          a,
          "web",
          "Test",
          100,
        ].join(","),
      ),
    ].join("\n"),
  ),
);
assert.equal(sample.events[0].title, "Транзит");
assert.equal(neighbors(sample, "A0", 1).length, 1);
assert.equal(neighbors(sample, "A0", 2).length, 2);
const normal = analyse(parse([header, row].join("\n")));
assert(normal.rows[0].score < 70);
const output = results(data.rows);
if (process.argv.includes("--write")) writeFileSync("results.csv", output);
assert.equal(readFileSync("results.csv", "utf8").replaceAll("\r", ""), output);
console.log(
  "Demo and synthetic checks passed",
  data.events.length,
  data.rows.filter((x) => x.score >= 70).length,
);
const filtered = neighbors(data, "ACC0223", 2, 70);
assert(filtered.every((r) => r.score >= 70));
assert(filtered.some((r) => r.r === "ACC0137"));
assert(!neighbors(data, "ACC0223", 1, 70).some((r) => r.r === "ACC0137"));
assert.equal(neighbors(normal, normal.rows[0].s, 2, 70).length, 0);
const example = data.events.find((e) =>
  e.group.some((x) => x.id === "T000803"),
);
assert.deepEqual(
  example.group.map((x) => x.id),
  ["T000803", "T000804", "T000805", "T000806", "T000808", "T000809", "T000810"],
);
assert.equal(example.score, 96);
assert.equal(data.accounts.get("ACC0223").score, 100);
assert.equal(data.rows.find((x) => x.id === "T000803").score, 94);
assert.equal(data.rows.find((x) => x.id === "T000807").score, 5);
assert.equal(data.rows.filter((x) => x.score >= 70).length, 103);
assert.equal(data.events.length, 24);
