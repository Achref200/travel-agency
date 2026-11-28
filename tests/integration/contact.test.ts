import { beforeAll, describe, expect, it } from "vitest";
import { POST } from "@/app/api/contact/route";
import { makeAdmin, prisma, resetOperationalData } from "./helpers";

const send = (body: Record<string, unknown>, ip = "203.0.113.10") =>
  POST(
    new Request("http://localhost/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify({ name: "Leila Ben Salah", email: "leila@agency.test", message: "We have a group of 12 in March.", locale: "fr", ...body }),
    }),
  );

beforeAll(async () => {
  await resetOperationalData();
  await prisma.contactMessage.deleteMany();
  await makeAdmin();
});

describe("contact form", () => {
  it("stores the message, confirms to the sender in their language, and tells the desk", async () => {
    const res = await send({});
    expect(res.ok).toBe(true);
    const reply = await prisma.emailLog.findFirstOrThrow({ where: { to: "leila@agency.test", template: "contact.autoreply" } });
    expect(reply.subject).toMatch(/Nous avons bien reçu votre message/);
    expect(reply.previewHtml).toContain('lang="fr"');
    expect(reply.previewHtml).toContain("Bonjour Leila Ben Salah,");
    // The reply never repeats what the visitor wrote.
    expect(reply.previewHtml).not.toContain("group of 12");
    expect(await prisma.notification.count({ where: { kind: "contact.new" } })).toBe(1);
  });

  it("does not quote a name that carries a link", async () => {
    await send({ name: "Win a prize http://spam.example", email: "target@victim.test" }, "203.0.113.11");
    const reply = await prisma.emailLog.findFirstOrThrow({ where: { to: "target@victim.test", template: "contact.autoreply" } });
    expect(reply.previewHtml).not.toContain("spam.example");
    expect(reply.previewHtml).toContain("Bonjour,");
  });

  it("writes right-to-left for Arabic", async () => {
    await send({ email: "ar@agency.test", locale: "ar" }, "203.0.113.12");
    const reply = await prisma.emailLog.findFirstOrThrow({ where: { to: "ar@agency.test", template: "contact.autoreply" } });
    expect(reply.previewHtml).toContain('dir="rtl"');
  });

  it("caps auto-replies per address so the form cannot relay mail", async () => {
    for (let i = 0; i < 4; i++) await send({ email: "flood@victim.test" }, `198.51.100.${i}`);
    expect(await prisma.emailLog.count({ where: { to: "flood@victim.test", template: "contact.autoreply" } })).toBe(3);
  });

  it("limits each IP", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await send({ email: `ip${i}@agency.test` }, "192.0.2.99")).status);
    expect(codes.slice(0, 5).every((c) => c >= 200 && c < 300)).toBe(true);
    expect(codes[5]).toBe(429);
  });
});
