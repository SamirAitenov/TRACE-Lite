import { Walkthrough } from "./Walkthrough";
import { t } from "./language";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeft,
  Printer,
} from "lucide-react";
import demo from "../transactions.csv?raw";
import mark from "./mark.svg";
import { analyse, parse, results } from "./engine";
import {
  StoreContext,
  Route,
  Review,
  pages,
  download,
  money,
  sum,
} from "./shared";
import { Overview } from "./Overview";
import { Cases } from "./Cases";
import { Ledger } from "./Ledger";
import { Account, Accounts } from "./Accounts";
import { CaseDetail, Operation } from "./CaseDetail";
import "@fontsource-variable/manrope";
import "./theme.css";
import "./app.css";
import "./studio.css";
import { Tools } from "./Tools";
import { report } from "./report";

function load(csv: string, name: string) {
  const data = analyse(parse(csv));
  for (const x of data.rows) {
    x.why = t(x.why);
    for (const f of x.factors) f.label = t(f.label);
  }
  for (const b of data.accounts.values()) {
    const top = b.detail!.top;
    b.why = top.id + " · " + top.why;
  }
  for (const e of data.events) {
    e.title = t(e.title);
    e.why = t(e.why);
  }
  let hash = 1;
  for (const c of csv) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  const key = "trace.reviews.v3." + hash;
  let notes: Record<number, Review> = {};
  try {
    notes = JSON.parse(localStorage.getItem(key) || "{}");
  } catch {}
  return { data, name, key, notes, csv };
}
function App() {
  const [doc, setDoc] = useState(() => {
    try {
      const saved = sessionStorage.getItem("trace.switch");
      if (saved) {
        sessionStorage.removeItem("trace.switch");
        const { csv, name } = JSON.parse(saved);
        return load(csv, name);
      }
    } catch {}
    return load(demo, "transactions.csv");
  });
  const { data, name, key, notes: reviews } = doc;
  const [stack, setStack] = useState<Route[]>([0]);
  const [error, setError] = useState("");
  const current = stack.at(-1)!;
  const page = stack[0] as number;
  const [step, setStep] = useState(-1);
  function move(i: number, d: Route) {
    setStep(i);
    if (i < 0 && d !== 0) return;
    setStack(typeof d === "number" ? [d] : [0, d]);
    window.scrollTo(0, 0);
  }
  function go(r: Route) {
    setStep(-1);
    setStack((prev) => (typeof r === "number" ? [r] : [...prev, r]));
    window.scrollTo(0, 0);
  }
  function back() {
    setStep(-1);
    setStack((p) => p.slice(0, -1));
    window.scrollTo(0, 0);
  }
  function save(id: number, r?: Review) {
    const notes = { ...reviews };
    if (r) notes[id] = r;
    else delete notes[id];
    setDoc({ ...doc, notes });
    try {
      localStorage.setItem(key, JSON.stringify(notes));
    } catch {
      setError(
        t(
          "Браузер не разрешает сохранение. Заметки останутся до закрытия вкладки.",
        ),
      );
    }
  }
  const [busy, setBusy] = useState(false);
  const [toast, notify] = useState("");
  async function upload(f?: File) {
    if (!f) return;
    setBusy(true);
    await new Promise((r) => setTimeout(r, 40));
    try {
      if (f.size > 4000000) throw Error(t("Слишком большой файл"));
      const next = load(await f.text(), f.name);
      setDoc(next);
      notify(t("Файл обработан"));
      setTimeout(() => notify(""), 2400);
      setError("");
      go(0);
    } catch (e) {
      setError((e as Error).message + t(". Текущие данные сохранены."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <StoreContext.Provider value={{ data, go, back, reviews, save }}>
      <header>
        <button className="logo" onClick={() => go(0)}>
          <img src={mark} alt="" />
          Trace
        </button>
        <nav>
          {pages.map((v, i) => (
            <button
              key={v}
              className={page === i ? "on" : ""}
              onClick={() => go(i)}
            >
              {v}
            </button>
          ))}
        </nav>
        <div className="multi right">
          <Tools
            beforeChange={() => {
              try {
                sessionStorage.setItem(
                  "trace.switch",
                  JSON.stringify({ name, csv: doc.csv }),
                );
              } catch {}
            }}
          />
          <button
            className="btn"
            title={t("Скачать results.csv")}
            onClick={() => download(results(data.rows), "results.csv")}
          >
            <ArrowDownToLine />
            <span className="hide">{t("Экспорт")}</span>
          </button>
          <label>
            <ArrowUpFromLine />
            {t(" Загрузить CSV ")}
            <input
              type="file"
              hidden
              accept=".csv"
              onChange={(e) => {
                upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </header>
      <main
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files[0]);
        }}
      >
        {busy && <div className="busy">{t("Обработка CSV…")}</div>}
        {toast && <div className="toast">{toast}</div>}
        {error && (
          <button role="alert" onClick={() => setError("")}>
            {error} ×
          </button>
        )}
        {typeof current === "number" ? (
          <div className="heading flex">
            <h1>
              {pages[page]}
              <sup>
                {
                  [
                    "",
                    data.events.length,
                    data.rows.length,
                    data.accounts.size,
                    Object.keys(reviews).length,
                  ][page]
                }
              </sup>
            </h1>
            {page === 0 && step < 0 && doc.csv === demo && (
              <Walkthrough step={step} move={move} />
            )}
            <div className="file right">
              <span id="filename">{name}</span>
              <br />
              <small>
                {data.rows.length} {t(" операций · ")}
                {data.accounts.size} {t(" счетов ")}
              </small>
            </div>
          </div>
        ) : (
          <div className="flex detailnav">
            <button onClick={back}>
              <ArrowLeft /> {t(" Назад ")}
            </button>
            <button
              className="btn right"
              onClick={() =>
                report(current, data, reviews).catch((e) => setError(String(e)))
              }
            >
              <Printer />
              {t(" Скачать PDF ")}
            </button>
          </div>
        )}
        {step >= 0 && <Walkthrough step={step} move={move} />}
        <div key={key + ":" + page} hidden={stack.length > 1}>
          {page === 0 ? (
            <Overview />
          ) : page === 2 ? (
            <Ledger />
          ) : page === 3 ? (
            <Accounts />
          ) : (
            <Cases saved={page === 4} />
          )}
        </div>
        <div key={stack.length}>
          {typeof current === "string" ? (
            <Account id={current} />
          ) : typeof current === "object" ? (
            "group" in current ? (
              <CaseDetail item={current} />
            ) : (
              <Operation x={current} />
            )
          ) : null}
        </div>
      </main>
      <footer>
        {t(" Учебные данные · Решение принимает аналитик")}{" "}
        <span className="mhide">{money(sum(data.rows))}</span>
      </footer>
    </StoreContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
