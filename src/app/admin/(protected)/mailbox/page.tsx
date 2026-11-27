import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Badge, EmptyState, PageHeader, Panel, Table, Td, Th } from "@/components/app/ui";
import { requireBackOffice } from "@/server/auth/session";
import { emailProviderConfigured } from "@/server/email/send";

export const metadata: Metadata = { title: "Sent emails" };

const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);
const TONE = { SENT: "green", FAILED: "red", LOGGED: "navy" } as const;

export default async function MailboxPage() {
  await requireBackOffice("audit.read");
  const mails = await prisma.emailLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, to: true, subject: true, template: true, status: true, error: true, createdAt: true, previewHtml: true },
  });
  const provider = emailProviderConfigured();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Sent emails"
        description={
          provider
            ? "Every email the platform sent, with its delivery status. Message bodies are not stored once delivered — they contain sign-in links."
            : "No email provider is configured, so nothing leaves this server. Each message is kept here so the flows can be tested end to end."
        }
      />
      <Panel flush>
        {mails.length === 0 ? (
          <EmptyState title="No email yet" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>To</Th>
                <Th>Subject</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {mails.map((m) => (
                <tr key={m.id} className="hover:bg-soft">
                  <Td className="whitespace-nowrap text-muted tabular-nums">{when(m.createdAt)}</Td>
                  <Td>{m.to}</Td>
                  <Td className="max-w-[26rem]">
                    {m.previewHtml ? (
                      <Link href={`/admin/mailbox/${m.id}`} className="font-medium underline-offset-4 hover:underline">
                        {m.subject}
                      </Link>
                    ) : (
                      <span className="font-medium">{m.subject}</span>
                    )}
                    <span className="block text-xs text-muted">{m.template}</span>
                  </Td>
                  <Td>
                    <Badge tone={TONE[m.status as keyof typeof TONE] ?? "grey"}>{m.status === "LOGGED" ? "Not sent (test)" : m.status === "SENT" ? "Delivered to provider" : "Failed"}</Badge>
                    {m.error && <span className="mt-1 block max-w-[16rem] text-xs text-danger">{m.error}</span>}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
