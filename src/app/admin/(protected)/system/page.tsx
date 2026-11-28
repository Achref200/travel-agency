import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, CircleAlert, TriangleAlert } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/app/forms";
import { PageHeader, Panel } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { requireBackOffice } from "@/server/auth/session";
import { runSystemChecks, type Check } from "@/server/system-check";
import { sendTestEmailAction } from "../platform-actions";

export const metadata: Metadata = { title: "System check" };
export const dynamic = "force-dynamic";

const ICON = { ok: CheckCircle2, warn: TriangleAlert, fail: CircleAlert } as const;
const TONE = { ok: "text-success", warn: "text-gold-deep", fail: "text-danger" } as const;

/**
 * Proves this environment is set up: each line talks to the real service
 * (database, mailbox, Cloudinary). Open it after every configuration change
 * on pre-prod and production.
 */
export default async function SystemCheckPage() {
  await requireBackOffice("settings.manage");
  const checks = await runSystemChecks();
  const failing = checks.filter((c) => c.status === "fail").length;
  const warnings = checks.filter((c) => c.status === "warn").length;
  const areas = [...new Set(checks.map((c) => c.area))];

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="System check"
        description={
          failing
            ? `${failing} setting${failing > 1 ? "s" : ""} to fix before this environment can serve partners.`
            : warnings
              ? "Everything required works. Review the notes below."
              : "Everything this environment needs is configured and answering."
        }
        actions={
          <Link href="/admin/system" className="inline-flex h-10 items-center rounded-sm border border-line px-4 text-sm font-medium text-ink hover:bg-soft">
            Run again
          </Link>
        }
      />

      <div className="space-y-6">
        {areas.map((area) => (
          <Panel key={area} title={area} flush>
            <ul className="divide-y divide-line-soft">
              {checks
                .filter((c) => c.area === area)
                .map((c: Check) => {
                  const Icon = ICON[c.status];
                  return (
                    <li key={c.id} className="flex gap-3 px-5 py-3.5">
                      <Icon className={cn("mt-0.5 size-4 shrink-0", TONE[c.status])} aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-ink">{c.title}</span>
                        <span className="block break-words text-sm text-muted">{c.detail}</span>
                      </span>
                    </li>
                  );
                })}
            </ul>
          </Panel>
        ))}

        <Panel title="Email delivery">
          <p className="text-sm text-body">A login check proves the mailbox accepts the password; only a real message proves it reaches an inbox. This sends one to your own address.</p>
          <ActionForm action={sendTestEmailAction} className="mt-4">
            <SubmitButton pendingLabel="Sending">Send a test email to me</SubmitButton>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
