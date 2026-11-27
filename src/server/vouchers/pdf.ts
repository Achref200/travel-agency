import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { siteConfig } from "@/config/site";
import { formatDateOnly } from "@/server/availability";

export type VoucherPdfData = {
  code: string;
  url: string;
  issuedAt: Date;
  booking: {
    reference: string;
    productType: "HOTEL" | "TOUR";
    productName: string;
    roomType: string | null;
    rooms: number;
    startDate: Date;
    endDate: Date | null;
    nights: number | null;
    adults: number;
    children: number;
    leadGuestName: string;
    guestNames: string | null;
    notes: string | null;
  };
  partner: { companyName: string; code: string };
};

const NAVY = rgb(11 / 255, 29 / 255, 58 / 255);
const GOLD = rgb(200 / 255, 162 / 255, 76 / 255);
const INK = rgb(26 / 255, 26 / 255, 23 / 255);
const MUTED = rgb(107 / 255, 104 / 255, 98 / 255);
const LINE = rgb(231 / 255, 225 / 255, 216 / 255);

const ROOMS: Record<string, string> = { single: "Single", couple: "Double", triple: "Triple", quadruple: "Quadruple" };

let fontBytes: Promise<Buffer> | null = null;
const loadFont = () => (fontBytes ??= readFile(join(process.cwd(), "assets", "fonts", "Geist-Regular.ttf")));

/** Replace characters the embedded font cannot draw instead of crashing. */
function drawable(font: PDFFont, text: string): string {
  const supported = new Set(font.getCharacterSet());
  return [...text].map((ch) => (supported.has(ch.codePointAt(0)!) ? ch : "?")).join("");
}

function wrap(font: PDFFont, text: string, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) > width && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Render the single-use voucher. Generated on demand — nothing is stored on disk. */
export async function renderVoucherPdf(data: VoucherPdfData): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`Voucher ${data.code}`);
  doc.setAuthor(siteConfig.name);
  doc.setSubject(`Reservation ${data.booking.reference}`);
  doc.setCreationDate(data.issuedAt);

  const body = await doc.embedFont(await loadFont(), { subset: true });
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page: PDFPage = doc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();
  const M = 48;
  const t = (s: string) => drawable(body, s);
  const b = data.booking;
  const hotel = b.productType === "HOTEL";

  // Header band
  page.drawRectangle({ x: 0, y: height - 110, width, height: 110, color: NAVY });
  page.drawText(siteConfig.name, { x: M, y: height - 62, size: 24, font: bold, color: rgb(1, 1, 1) });
  page.drawText(".", { x: M + bold.widthOfTextAtSize(siteConfig.name, 24), y: height - 62, size: 24, font: bold, color: GOLD });
  page.drawText(hotel ? "HOTEL VOUCHER" : "EXPERIENCE VOUCHER", { x: M, y: height - 86, size: 10, font: bold, color: GOLD });

  // Code + QR
  const qrPng = await QRCode.toBuffer(data.url, { errorCorrectionLevel: "M", margin: 1, width: 360 });
  const qr = await doc.embedPng(qrPng);
  const qrSize = 150;
  page.drawImage(qr, { x: width - M - qrSize, y: height - 150 - qrSize, width: qrSize, height: qrSize });
  page.drawText("Scan to verify", { x: width - M - qrSize, y: height - 165 - qrSize, size: 8, font: body, color: MUTED });

  let y = height - 160;
  page.drawText("VOUCHER CODE", { x: M, y, size: 8, font: bold, color: MUTED });
  y -= 30;
  page.drawText(data.code, { x: M, y, size: 26, font: bold, color: NAVY });
  y -= 22;
  page.drawText(`Reservation ${b.reference}  ·  Issued ${formatDateOnly(data.issuedAt)}`, { x: M, y, size: 10, font: body, color: MUTED });
  y -= 18;
  page.drawText(t(`Booked by ${data.partner.companyName} (${data.partner.code})`), { x: M, y, size: 10, font: body, color: MUTED });

  // Details
  y = height - 360;
  const guests = `${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}`;
  const rows: [string, string | null][] = [
    [hotel ? "Hotel" : "Experience", b.productName],
    ["Room", hotel && b.roomType ? `${ROOMS[b.roomType] ?? b.roomType} × ${b.rooms}` : null],
    [hotel ? "Check-in" : "Date", formatDateOnly(b.startDate)],
    ["Check-out", b.endDate ? formatDateOnly(b.endDate) : null],
    ["Nights", b.nights ? String(b.nights) : null],
    ["Lead guest", b.leadGuestName],
    ["Guests", guests],
    ["Other guests", b.guestNames],
    ["Notes", b.notes],
  ];
  const labelW = 130;
  const valueW = width - 2 * M - labelW;
  for (const [label, value] of rows) {
    if (!value) continue;
    const lines = wrap(body, t(value), 11, valueW).slice(0, 6);
    page.drawText(label.toUpperCase(), { x: M, y, size: 8, font: bold, color: MUTED });
    lines.forEach((line, i) => page.drawText(line, { x: M + labelW, y: y - i * 15, size: 11, font: body, color: INK }));
    y -= Math.max(1, lines.length) * 15 + 12;
    page.drawLine({ start: { x: M, y: y + 6 }, end: { x: width - M, y: y + 6 }, thickness: 0.6, color: LINE });
  }

  // Validity notice
  y -= 24;
  page.drawRectangle({ x: M, y: y - 62, width: width - 2 * M, height: 74, color: rgb(247 / 255, 244 / 255, 239 / 255) });
  page.drawRectangle({ x: M, y: y - 62, width: 3, height: 74, color: GOLD });
  const notice = [
    "Single-use voucher. It is valid only after online verification of the QR code by",
    `${siteConfig.name} staff and becomes void once used. Copies, edited files or`,
    "vouchers whose code does not verify must be refused. No cash value.",
  ];
  notice.forEach((line, i) => page.drawText(line, { x: M + 16, y: y - 8 - i * 15, size: 10, font: body, color: INK }));

  // Footer
  page.drawLine({ start: { x: M, y: 70 }, end: { x: width - M, y: 70 }, thickness: 0.6, color: LINE });
  page.drawText(t(`${siteConfig.legalName} · ${siteConfig.contact.email} · ${siteConfig.contact.phone} · ${siteConfig.hours}`), {
    x: M,
    y: 52,
    size: 9,
    font: body,
    color: MUTED,
  });

  return Buffer.from(await doc.save());
}
