import { jsPDF } from "jspdf";
import font from "./report.ttf?inline";
import type { Analysis, Investigation, Transfer } from "./engine";
import type { Review } from "./shared";

export async function imageOf(svg: SVGSVGElement, full = false) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const { width, height } = svg.viewBox.baseVal;
  const scale = Math.min(2.5, 4000 / width, 6000 / height);
  clone.removeAttribute("style");
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("font-family", "Arial,sans-serif");
  if (full)
    clone
      .querySelectorAll(".edge,.vertex")
      .forEach((el) => el.setAttribute("opacity", "1"));
  const img = new Image();
  img.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(clone));
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width * scale);
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f4f3ee";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL();
}
export async function report(
  target: Investigation | Transfer | string,
  data: Analysis,
  notes: Record<number, Review>,
) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  doc.addFileToVFS("Trace.ttf", font.split(",")[1]);
  doc.addFont("Trace.ttf", "Trace", "normal");
  doc.setFont("Trace");
  const entity =
    typeof target === "string" ? data.accounts.get(target)! : target;
  const event = "group" in entity ? entity : undefined;
  const id = event ? data.events.indexOf(event) : -1;
  const rows =
    "all" in entity ? entity.all : "group" in entity ? entity.group : [entity];
  const title =
    "title" in entity
      ? "Дело № " + (id + 1) + " · " + entity.title
      : ("all" in entity ? "Счёт " : "Операция ") + entity.id;
  const write = (
    s: string,
    x: number,
    y: number,
    size = 10,
    color = "#20201d",
  ) => doc.setFontSize(size).setTextColor(color).text(s, x, y);
  let y = 0;
  function page() {
    if (y) doc.addPage();
    doc.setFillColor("#ff7144").roundedRect(36, 32, 19, 19, 6, 6, "F");
    write("Trace", 64, 49, 21);
    write(
      "ОТЧЁТ АНАЛИТИКА     /     " + new Date().toLocaleDateString("ru-RU"),
      341,
      47,
      10,
    );
    doc.setDrawColor("#bbbcb5").line(36, 66, 559, 66).line(36, 790, 559, 790);
    write(
      "Учебные данные. Оценка помогает выбрать операции для проверки. Решение принимает аналитик.",
      36,
      812,
      8,
    );
    write(String(doc.getNumberOfPages()), 540, 812);
    y = 93;
  }
  function paragraph(text: string, size = 11) {
    doc.setFontSize(size);
    for (const line of doc.splitTextToSize(text, 515)) {
      if (y > 766) page();
      write(line, 36, y, size);
      y += size * 1.45;
    }
    y += 9;
  }
  page();
  paragraph(title, 19);
  paragraph(
    "Риск   " +
      entity.score +
      " / 100     ·     Операций   " +
      rows.length +
      "     ·     " +
      rows[0].date.slice(0, 10),
    12,
  );
  paragraph(entity.why);
  const svg = document.querySelector<SVGSVGElement>(
    "main > div:not([hidden]) .canvas .net",
  );
  if (svg) {
    const ratio = svg.viewBox.baseVal.height / svg.viewBox.baseVal.width;
    const w = Math.min(523, 210 / ratio);
    if (y + ratio * w > 762) page();
    doc.addImage(
      await imageOf(svg, true),
      "PNG",
      (595 - w) / 2,
      y,
      w,
      w * ratio,
      undefined,
      "FAST",
    );
    y += w * ratio + 24;
  }
  if (notes[id])
    paragraph("Статус — " + notes[id].status + "\n" + notes[id].note);
  paragraph("Хронология", 14);
  const cols = [36, 112, 245, 327, 402, 532];
  function head() {
    doc.setFillColor("#eae9e2").rect(36, y - 14, 523, 21, "F");
    ["ID", "Дата и время", "Откуда", "Куда", "Сумма, ₸", "Балл"].forEach(
      (s, i) => write(s, cols[i] + 2, y, 9),
    );
    y += 23;
  }
  if (y > 726) page();
  head();
  for (const x of rows) {
    if (y > 765) {
      page();
      head();
    }
    [
      x.id,
      x.date,
      x.s,
      x.r,
      x.a.toLocaleString("ru-RU"),
      String(x.score),
    ].forEach((s, i) =>
      write(
        s,
        cols[i] + 2,
        y,
        Math.min(
          9,
          (9 * ((cols[i + 1] || 559) - cols[i] - 4)) /
            Math.max(1, doc.setFontSize(9).getTextWidth(s)),
        ),
      ),
    );
    doc.line(36, y + 6, 559, y + 6);
    y += 20;
  }
  y += 12;
  paragraph(
    "Высокий риск начинается с 70 баллов. Совпадение сумм и времени не подтверждает общее происхождение денег. Возможны обычные массовые выплаты и коллективные сборы.",
    9,
  );
  doc.save(
    "Trace-" + ("id" in entity ? entity.id : "case-" + (id + 1)) + ".pdf",
  );
}
