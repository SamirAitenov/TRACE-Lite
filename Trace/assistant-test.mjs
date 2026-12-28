import { briefPlugin } from "./assistant.mjs";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
let handle;
briefPlugin().configureServer({
  middlewares: {
    use(_, fn) {
      handle = fn;
    },
  },
});
const input = {
  question: 1,
  language: "ru",
  kind: 0,
  signals: [
    {
      ref: 1,
      score: 88,
      ml: 70,
      ratio: 2,
      hourCount: 3,
      minutes: 1,
      from: 2,
      to: 1,
      private: "SHOULD_NOT_LEAVE",
    },
  ],
};
async function call() {
  const req = Readable.from([JSON.stringify(input)]);
  req.headers = {
    origin: "http://localhost:5173",
    host: "localhost:5173",
    "content-type": "application/json",
  };
  req.method = "POST";
  let output;
  await handle(req, {
    setHeader() {},
    end(text) {
      output = { status: this.statusCode || 200, body: JSON.parse(text) };
    },
  });
  return output;
}
delete process.env.TRACE_MODEL;
assert.equal((await call()).status, 503);
process.env.TRACE_MODEL = "test";
global.fetch = async (_, request) => {
  assert(!request.body.includes("SHOULD_NOT_LEAVE"));
  return {
    json: async () => ({ choices: [{ message: { content: "Операция #1" } }] }),
  };
};
assert.equal((await call()).body.answer, "Операция #1");
console.log("Assistant transport and numeric field filter passed (mock)");
