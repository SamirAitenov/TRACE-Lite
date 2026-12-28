import { useState, useEffect, useRef } from "react";
import { Moon, Sun, Search } from "lucide-react";
import { pages, useTrace, type Route } from "./shared";
import { kk, t } from "./language";
export function Tools({ beforeChange }: { beforeChange: () => void }) {
  const { data, go } = useTrace();
  const [q, set] = useState(""),
    [dark, toggle] = useState(() => {
      try {
        return localStorage.theme === "dark";
      } catch {
        return false;
      }
    });
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    document.documentElement.classList.toggle("night", dark);
    try {
      localStorage.theme = dark ? "dark" : "light";
    } catch {}
  }, [dark]);
  function open() {
    set("");
    ref.current!.showModal();
    ref.current!.querySelector("input")?.focus();
  }
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const options: [string, Route][] = [];
  pages.forEach((name, i) => options.push([t(name), i]));
  data.events.forEach((e, i) =>
    options.push([
      "№ " + (i + 1) + " · " + t(e.title) + " · " + e.group[0].id,
      e,
    ]),
  );
  data.accounts.forEach((a) => options.push([a.id, a.id]));
  data.rows.forEach((x) => options.push([x.id + " · " + x.s + " → " + x.r, x]));
  const hits = options
    .filter(([name]) => name.toLowerCase().includes(q.trim().toLowerCase()))
    .slice(0, 12);
  function choose(v: Route) {
    ref.current!.close();
    go(v);
  }
  return (
    <>
      <button title="Ctrl + K" className="tool" onClick={open}>
        <Search />
      </button>
      <button
        className="tool"
        aria-label={t("Тема")}
        onClick={() => toggle(!dark)}
      >
        {dark ? <Sun /> : <Moon />}
      </button>
      <button
        className="tool"
        onClick={() => {
          const u = new URL(location.href);
          u.searchParams.set("lang", kk ? "ru" : "kk");
          beforeChange();
          location.assign(u.href);
        }}
      >
        {kk ? "RU" : "ҚАЗ"}
      </button>
      <dialog
        ref={ref}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        <div>
          <div className="flex">
            <Search />
            <input
              placeholder={t("Раздел, счёт, операция")}
              value={q}
              onChange={(e) => set(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && hits.length) choose(hits[0][1]);
              }}
            />
            <button className="right" onClick={() => ref.current?.close()}>
              Esc
            </button>
          </div>
          {hits.map(([s, r]) => (
            <button className="hit" key={s} onClick={() => choose(r)}>
              {s}
            </button>
          ))}
          {!hits.length && <p>{t("Нет совпадений")}</p>}
        </div>
      </dialog>
    </>
  );
}
