import type { PDFFont, PDFPage } from "pdf-lib";
import { isAllowedLink } from "@/lib/security/links";
import type { PdfContent, PdfRow } from "./content";

/** The built-in PDF fonts cover Latin text only; anything else is dropped rather than failing the download. */
export function latin(s: string): string {
  return s.replaceAll("₹", "Rs ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replaceAll("…", "...").replace(/[^\x20-\x7e\xa1-\xff]/g, "").replace(/\s+/g, " ").trim();
}

/** Draws an A4 itinerary. Runs in the browser, so a plan is never uploaded to make its PDF. */
export async function renderPdf(c: PdfContent): Promise<Uint8Array> {
  const { PDFDocument, PDFName, PDFString, StandardFonts, rgb } = await import("pdf-lib");
  const hex = (h: string) => rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
  const ink = hex("17301f"), soft = hex("4a6051"), leaf = hex("1b7541"), lime = hex("a9db6c"), paper = hex("f6f8ec"), rule = hex("b4c3a2");
  const doc = await PDFDocument.create();
  doc.setTitle(latin(c.title));
  doc.setCreator("Chal Mitthu");
  const regular = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 48;
  let page!: PDFPage, y = 0;

  const addPage = () => {
    page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: paper });
    y = H - M;
  };
  const wrap = (s: string, font: PDFFont, size: number, width: number) => {
    const out: string[] = [];
    let line = "";
    for (const word of latin(s).split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > width) {
        out.push(line);
        line = word;
      } else line = next;
    }
    return line ? [...out, line] : out;
  };
  const text = (s: string, x: number, size: number, o: { font?: PDFFont; color?: typeof ink; width?: number; gap?: number } = {}) => {
    const font = o.font ?? regular;
    for (const l of wrap(s, font, size, o.width ?? W - M - x)) {
      page.drawText(l, { x, y: y - size, size, font, color: o.color ?? ink });
      y -= size * (o.gap ?? 1.38);
    }
  };
  const link = (label: string, url: string, x: number) => {
    if (!isAllowedLink(url)) return;
    const size = 10.5, s = latin(label), w = bold.widthOfTextAtSize(s, size);
    page.drawText(s, { x, y: y - size, size, font: bold, color: leaf });
    page.drawLine({ start: { x, y: y - size - 2 }, end: { x: x + w, y: y - size - 2 }, thickness: 0.8, color: leaf });
    page.node.addAnnot(doc.context.register(doc.context.obj({
      Type: "Annot", Subtype: "Link", Rect: [x - 2, y - size - 5, x + w + 2, y + 3], Border: [0, 0, 0],
      A: { Type: "Action", S: PDFName.of("URI"), URI: PDFString.of(url) },
    })));
    y -= 18;
  };
  const height = (r: PdfRow, x: number) =>
    wrap(r.title, bold, 14, W - M - x).length * 19 + r.lines.reduce((n, l) => n + wrap(l, regular, 11, W - M - x).length * 15.2, 0) + r.links.length * 18 + 7;
  const row = (r: PdfRow, x: number) => {
    text(r.title, x, 14, { font: bold, gap: 1.25 });
    r.lines.forEach((l) => text(l, x, 11, { color: soft }));
    if (r.links.length) y -= 3;
    r.links.forEach((l) => link(l.label, l.url, x));
    y -= 4;
  };

  addPage();
  const titleLines = wrap(c.title, bold, 25, W - 2 * M - 70);
  const band = 92 + titleLines.length * 29;
  page.drawRectangle({ x: 0, y: H - band, width: W, height: band, color: lime });
  mitthu(page, W - M - 58, H - 22, 0.6, hex);
  y = H - 34;
  text("Chal Mitthu", M, 12, { font: bold });
  y -= 8;
  text(c.title, M, 25, { font: bold, width: W - 2 * M - 70, gap: 1.14 });
  y -= 3;
  text(c.subtitle, M, 13);

  y = H - band - 24;
  const col = (W - 2 * M) / c.facts.length;
  const top = y;
  let low = y;
  c.facts.forEach((f, i) => {
    y = top;
    text(f.label, M + i * col, 10.5, { color: soft, width: col - 12 });
    text(f.value, M + i * col, 13.5, { font: bold, width: col - 12 });
    low = Math.min(low, y);
  });
  y = low - 10;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: rule });
  y -= 24;

  const railX = M + 82;
  c.rows.forEach((r, i) => {
    if (y - height(r, railX + 24) < M + 20) addPage();
    const start = y;
    page.drawText(latin(r.time ?? ""), { x: M, y: y - 12.5, size: 12, font: bold, color: ink });
    row(r, railX + 24);
    if (i < c.rows.length - 1) page.drawLine({ start: { x: railX, y: start - 14 }, end: { x: railX, y: y - 2 }, thickness: 1.5, color: ink, dashArray: [4, 4] });
    page.drawCircle({ x: railX, y: start - 8, size: 5.5, color: lime, borderColor: ink, borderWidth: 1.5 });
  });
  for (const e of c.extras) {
    if (e.rows.length === 0) continue;
    if (y - 34 - height(e.rows[0]!, M) < M + 20) addPage();
    y -= 4;
    text(e.heading, M, 18, { font: bold, color: leaf });
    y -= 4;
    for (const r of e.rows) {
      if (y - height(r, M) < M + 20) addPage();
      row(r, M);
    }
  }
  if (y - 10 - c.notes.reduce((n, l) => n + wrap(l, regular, 9.5, W - 2 * M).length * 13.2, 0) < 24) addPage();
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: rule });
  y -= 10;
  c.notes.forEach((n) => text(n, M, 9.5, { color: soft }));
  return doc.save();
}

function mitthu(page: PDFPage, x: number, y: number, scale: number, hex: (h: string) => ReturnType<typeof import("pdf-lib").rgb>) {
  const shape = (d: string, c: string) => page.drawSvgPath(d, { x, y, scale, color: hex(c) });
  shape("M58 100 L70 141 L64 149 L46 102z", "1b7541");
  shape("M36 62c-7 24 2 48 26 50 22 1 30-22 22-46L72 38 44 40z", "4faf4b");
  shape("M62 62c18-2 26 14 22 34-3 14-10 22-17 27-10-16-15-42-5-61z", "1b7541");
  page.drawCircle({ x: x + 54 * scale, y: y - 43 * scale, size: 22 * scale, color: hex("6cc04f") });
  shape("M34 54c10 9 30 10 41 0l1 6c-12 10-32 9-43 0z", "17301f");
  shape("M37 33c-13-1-20 7-18 18 1 5 5 8 8 8 0-6 4-9 10-10 5-5 5-12 0-16z", "c5353a");
  page.drawCircle({ x: x + 49 * scale, y: y - 38 * scale, size: 6.5 * scale, color: hex("fdfdf5") });
  page.drawCircle({ x: x + 48 * scale, y: y - 38 * scale, size: 3.6 * scale, color: hex("17301f") });
  shape("M44 23 L64 2 L73 30c-9-7-19-9-29-7z", "ffe066");
}
