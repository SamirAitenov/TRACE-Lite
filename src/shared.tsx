import { t } from "./language";
import { createContext, useContext } from "react";
import type { Analysis, Transfer, Investigation } from "./engine";
export const pages = [
  t("Обзор"),
  t("Расследования"),
  t("Операции"),
  t("Счета"),
  t("На проверке"),
];
export const names = [
  t("Разделение и сбор"),
  t("Замкнутый маршрут"),
  t("Транзит"),
  t("Сбор и вывод"),
  t("Дробление"),
  t("Ночная серия"),
  t("Смена города"),
  t("Нетипичная сумма"),
];
export const colors = [
  "#ff7346",
  "#b9afff",
  "#cae788",
  "#ffd68a",
  "#9bd9d9",
  "#a9c8fa",
  "#ffbdb0",
  "#fcdf77",
];
export const money = (v: number) => v.toLocaleString("ru-RU") + " ₸";
export const sum = (r: Transfer[]) => r.reduce((a, x) => a + x.a, 0);
export const ids = (r: Transfer[]) => [
  ...new Set(r.flatMap((x) => [x.s, x.r])),
];
export const date = (x: Transfer) =>
  x.date.slice(0, 10).split("-").reverse().join(".");
export const duration = (g: Transfer[]) => {
  const minutes = Math.round(g.at(-1)!.t - g[0].t);
  return (
    (minutes >= 60 ? Math.floor(minutes / 60) + t(" ч ") : "") +
    (minutes % 60 || !minutes ? (minutes % 60) + t(" мин") : "")
  );
};
export const level = (n: number) =>
  n >= 70 ? t("Высокий") : n >= 40 ? t("Средний") : t("Низкий");
export const shade = (n: number) =>
  n >= 70 ? "#f87349" : n >= 40 ? "#f5c765" : "#afd990";
export const pad = (n: number) => String(n).padStart(2, "0");
export type Route = number | Transfer | Investigation | string;
export type Review = { status: string; note: string };
type Store = {
  data: Analysis;
  go: (r: Route) => void;
  back: () => void;
  reviews: Record<number, Review>;
  save: (id: number, r?: Review) => void;
};
export const StoreContext = createContext<Store>(null!);
export const useTrace = () => useContext(StoreContext);
export function Risk({ n }: { n: number }) {
  return (
    <span className="risklabel">
      <i style={{ background: shade(n) }} />
      {n} <small>{level(n)}</small>
    </span>
  );
}
export function Link({ id }: { id: string }) {
  const { go } = useTrace();
  return (
    <button
      className="textlink"
      onClick={(e) => {
        e.stopPropagation();
        go(id);
      }}
    >
      {id}
    </button>
  );
}
export function download(text: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
