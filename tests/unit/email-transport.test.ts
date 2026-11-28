import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { SMTPServer } from "smtp-server";
import { simpleParser, type ParsedMail } from "mailparser";
import type { AddressInfo } from "node:net";
import { activeTransport, closeTransport, transmit } from "@/server/email/transport";

/*
 * The production transport against a real SMTP server: implicit TLS (as
 * smtp.hostinger.com:465), authentication, then the message as it arrives.
 */
const received: ParsedMail[] = [];
let server: SMTPServer;

beforeAll(async () => {
  // The test server uses smtp-server's built-in self-signed certificate.
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
  server = new SMTPServer({
    secure: true,
    onAuth(auth, _session, cb) {
      if (auth.username === "no-reply@marwen.test" && auth.password === "mailbox-pass") return cb(null, { user: auth.username });
      return cb(new Error("Invalid login"));
    },
    onData(stream, _session, cb) {
      simpleParser(stream).then((mail) => {
        received.push(mail);
        cb();
      }, cb);
    },
    logger: false,
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  vi.stubEnv("SMTP_HOST", "127.0.0.1");
  vi.stubEnv("SMTP_PORT", String((server.server.address() as AddressInfo).port));
  vi.stubEnv("SMTP_SECURE", "true");
  vi.stubEnv("SMTP_USER", "no-reply@marwen.test");
  vi.stubEnv("SMTP_PASSWORD", "mailbox-pass");
  vi.stubEnv("EMAIL_FROM", "Marwen Travel <no-reply@marwen.test>");
});

// A new transport per test, so a changed password is picked up.
afterEach(() => closeTransport());

afterAll(async () => {
  vi.unstubAllEnvs();
  delete process.env.NODE_TLS_REJECT_UNAUTHORIZED;
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe("email transport", () => {
  it("prefers SMTP when a mailbox is configured", () => {
    expect(activeTransport()).toBe("smtp");
  });

  it("delivers with the mailbox as sender, replies to the business inbox, and attaches files", async () => {
    const result = await transmit({
      to: "partner@agency.test",
      subject: "Your voucher MV-AB12-CD34",
      text: "Voucher attached.",
      html: "<p>Voucher attached.</p>",
      attachments: [{ filename: "voucher.pdf", content: Buffer.from("%PDF-1.7 test") }],
    });

    expect(result.ok).toBe(true);
    expect(received).toHaveLength(1);
    const [mail] = received;
    expect(mail.from?.text).toBe('"Marwen Travel" <no-reply@marwen.test>');
    expect(mail.replyTo?.text).toContain("@marwentravel.com");
    expect(mail.subject).toBe("Your voucher MV-AB12-CD34");
    expect(mail.attachments.map((a) => a.filename)).toEqual(["voucher.pdf"]);
  });

  it("reports a wrong mailbox password as a failure instead of throwing", async () => {
    vi.stubEnv("SMTP_PASSWORD", "wrong");
    const result = await transmit({ to: "x@agency.test", subject: "s", text: "t" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/auth|login|credentials/i);
  });
});
