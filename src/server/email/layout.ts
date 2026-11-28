import { siteConfig } from "@/config/site";

/**
 * Transactional email shell. Table layout + inline styles because that is
 * what Gmail, Outlook and Apple Mail all render the same way. Every dynamic
 * value goes through `esc` — names and notes are partner-typed text.
 */

export function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const C = {
  navy: "#0b1d3a",
  gold: "#c8a24c",
  ink: "#1a1a17",
  muted: "#6b6862",
  line: "#e7e1d8",
  canvas: "#f7f4ef",
};

export type EmailBlock =
  | { type: "text"; text: string }
  | { type: "rows"; rows: [label: string, value: string | number | null | undefined][] }
  | { type: "button"; label: string; href: string }
  | { type: "note"; text: string }
  | { type: "code"; text: string };

export type EmailContent = {
  preheader: string;
  heading: string;
  greeting?: string;
  blocks: EmailBlock[];
  /** Language of the message (default en); Arabic renders right-to-left. */
  lang?: string;
};

function block(b: EmailBlock): { html: string; text: string } {
  switch (b.type) {
    case "text":
      return {
        html: `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${C.ink}">${esc(b.text)}</p>`,
        text: b.text,
      };
    case "note":
      return {
        html: `<p style="margin:0 0 16px;padding:12px 14px;border-left:3px solid ${C.gold};background:${C.canvas};font-size:14px;line-height:1.55;color:${C.ink}">${esc(b.text)}</p>`,
        text: b.text,
      };
    case "code":
      return {
        html: `<p style="margin:0 0 16px;font-family:Consolas,Menlo,monospace;font-size:18px;letter-spacing:2px;color:${C.navy}">${esc(b.text)}</p>`,
        text: b.text,
      };
    case "button":
      return {
        html: `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:999px;background:${C.navy}"><a href="${esc(b.href)}" style="display:inline-block;padding:13px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px">${esc(b.label)}</a></td></tr></table><p style="margin:-12px 0 20px;font-size:12px;line-height:1.5;color:${C.muted};word-break:break-all">If the button does not work, open this link:<br>${esc(b.href)}</p>`,
        text: `${b.label}: ${b.href}`,
      };
    case "rows": {
      const rows = b.rows.filter(([, v]) => v !== null && v !== undefined && v !== "");
      return {
        html: `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 20px;border-collapse:collapse;font-size:14px">${rows
          .map(
            ([label, value]) =>
              `<tr><td style="padding:9px 0;border-bottom:1px solid ${C.line};color:${C.muted};width:42%;vertical-align:top">${esc(label)}</td><td style="padding:9px 0;border-bottom:1px solid ${C.line};color:${C.ink};font-weight:600;vertical-align:top">${esc(value)}</td></tr>`,
          )
          .join("")}</table>`,
        text: rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
      };
    }
  }
}

export function renderEmail(content: EmailContent): { html: string; text: string } {
  const parts = content.blocks.map(block);
  const greeting = content.greeting
    ? `<p style="margin:0 0 16px;font-size:15px;color:${C.ink}">${esc(content.greeting)}</p>`
    : "";

  const lang = content.lang ?? "en";
  const dir = lang === "ar" ? "rtl" : "ltr";
  const html = `<!doctype html><html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(content.heading)}</title></head>
<body style="margin:0;padding:0;background:${C.canvas};font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(content.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.canvas};padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border:1px solid ${C.line};border-radius:14px;overflow:hidden">
<tr><td style="background:${C.navy};padding:22px 32px;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#ffffff">${esc(siteConfig.name)}<span style="color:${C.gold}">.</span></td></tr>
<tr><td dir="${dir}" style="padding:32px;text-align:${dir === "rtl" ? "right" : "left"}">
<h1 style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;line-height:1.25;color:${C.ink}">${esc(content.heading)}</h1>
${greeting}${parts.map((p) => p.html).join("\n")}
</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid ${C.line};font-size:12px;line-height:1.6;color:${C.muted}">${esc(siteConfig.legalName)} · ${esc(siteConfig.contact.address.city)}, ${esc(siteConfig.contact.address.country)}<br>${esc(siteConfig.contact.email)} · ${esc(siteConfig.contact.phone)}<br>This is an automated message about your account. Marwen Travel will never ask for your password.</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    content.heading,
    "",
    content.greeting,
    ...parts.map((p) => p.text),
    "",
    `— ${siteConfig.name} · ${siteConfig.contact.email} · ${siteConfig.contact.phoneDisplay}`,
  ]
    .filter((line) => line !== undefined)
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n");

  return { html, text };
}
