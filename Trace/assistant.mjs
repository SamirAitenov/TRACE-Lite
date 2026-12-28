const questions = [
  "Объясни приоритет",
  "Какие операции ключевые?",
  "Что проверить и какая есть обычная причина?",
  "Сделай краткое заключение",
];
export function briefPlugin() {
  return {
    name: "trace-brief",
    configureServer(server) {
      server.middlewares.use("/api/brief", async (req, res) => {
        const fail = (code) => {
          res.statusCode = code;
          res.end("{}");
        };
        if (
          req.method !== "POST" ||
          req.headers["content-type"] !== "application/json" ||
          !req.headers.origin ||
          ![
            "http://" + req.headers.host,
            "https://" + req.headers.host,
          ].includes(req.headers.origin)
        )
          return fail(403);
        if (!process.env.TRACE_MODEL) return fail(503);
        try {
          let raw = "";
          for await (const chunk of req) {
            raw += chunk;
            if (raw.length > 8192) return fail(413);
          }
          const { signals, question, language, kind } = JSON.parse(raw);
          if (
            !questions[question] ||
            !Number.isInteger(question) ||
            !Number.isInteger(kind) ||
            !Array.isArray(signals) ||
            signals.length > 32
          )
            return fail(400);
          const features = signals.map((x) => [
            x.ref,
            x.score,
            x.ml ?? -1,
            x.ratio,
            x.hourCount,
            x.minutes,
            x.from,
            x.to,
          ]);
          if (!features.flat().every(Number.isFinite)) return fail(400);
          const endpoint =
            process.env.TRACE_ENDPOINT ||
            "http://127.0.0.1:11434/v1/chat/completions";
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(process.env.TRACE_TOKEN
                ? { Authorization: "Bearer " + process.env.TRACE_TOKEN }
                : {}),
            },
            signal: AbortSignal.timeout(25000),
            body: JSON.stringify({
              model: process.env.TRACE_MODEL,
              temperature: 0,
              max_tokens: 280,
              messages: [
                {
                  role: "system",
                  content:
                    "Учебная справка для аналитика. Не обвиняй людей и не выдумывай факты. Используй только числа входа. Ссылайся на операции #1, #2 и т.д. в пределах данных. До 3 предложений. Язык " +
                    (language === "kk" ? "казахский" : "русский"),
                },
                {
                  role: "user",
                  content:
                    questions[question] +
                    ". Тип " +
                    ([
                      "разделение и сбор",
                      "циклический маршрут",
                      "транзит",
                      "сбор и вывод",
                      "дробление",
                      "ночная серия",
                    ][kind] || "одна операция") +
                    ". Поля: номер, балл, необычность (-1 нет данных), отношение к медиане (1 также при нехватке истории), частота за час, минуты от начала, индекс отправителя, индекс получателя. Первая строка — выбранный перевод. " +
                    JSON.stringify(features),
                },
              ],
            }),
          });
          const answer = (await response.json()).choices[0].message.content;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ answer }));
        } catch {
          fail(502);
        }
      });
    },
  };
}
