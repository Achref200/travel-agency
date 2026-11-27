import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireBackOffice } from "@/server/auth/session";

export const metadata: Metadata = { title: "Email" };

export default async function MailPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireBackOffice("audit.read");
  const mail = await prisma.emailLog.findUnique({ where: { id: (await params).id } });
  if (!mail?.previewHtml) notFound();

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/admin/mailbox" className="mb-5 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> Sent emails
      </Link>
      <h1 className="text-xl font-bold">{mail.subject}</h1>
      <p className="mt-1 text-sm text-muted">To {mail.to}</p>
      {/* Sandboxed: the email renders as it would in a mail client, scripts off, links open in a new tab. */}
      <iframe
        title={mail.subject}
        srcDoc={mail.previewHtml.replace("<head>", '<head><base target="_blank">')}
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        className="mt-6 h-[52rem] w-full rounded-md border border-line bg-white"
      />
    </div>
  );
}
