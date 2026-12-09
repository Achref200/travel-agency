import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { ConfirmAction } from "@/components/app/ConfirmAction";
import { APPLICATION_STATUS, ButtonLink, Details, Panel, StatusBadge } from "@/components/app/ui";
import { requireBackOffice } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { getApplication } from "@/server/partners/partners";
import { approveApplicationAction, rejectApplicationAction } from "../../../platform-actions";

export const metadata: Metadata = { title: "Application" };

const VOLUME: Record<string, string> = { lt_5k: "Under 15,000 TND", "5k_20k": "15,000 – 60,000 TND", "20k_50k": "60,000 – 150,000 TND", gt_50k: "Over 150,000 TND" };
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireBackOffice();
  const app = await getApplication(actor, (await params).id);
  if (!app) notFound();

  // Admitting a partner is an admin decision; staff can review the file.
  const decidable = app.status === "PENDING_REVIEW" && can(actor, "partners.manage");

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/admin/partners/applications" className="mb-5 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> Applications
      </Link>

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[1.75rem] font-bold leading-tight">{app.companyName}</h1>
          <p className="mt-1 text-sm text-muted">Received {when(app.createdAt)}</p>
          <div className="mt-3">
            <StatusBadge map={APPLICATION_STATUS} status={app.status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {decidable && (
            <>
              <ConfirmAction
                trigger="Reject"
                triggerVariant="dangerOutline"
                title={`Reject ${app.companyName}?`}
                description={`${app.fullName} receives a polite rejection email. They can apply again later.`}
                confirmLabel="Reject application"
                confirmVariant="danger"
                action={rejectApplicationAction}
                hidden={{ id: app.id }}
                reason={{ label: "Reason included in the email (optional)", placeholder: "We could not verify the company registration." }}
              />
              <ConfirmAction
                trigger="Approve partner"
                triggerVariant="primary"
                title={`Approve ${app.companyName}?`}
                description={
                  <>
                    A partner account is created for <strong className="text-ink">{app.email}</strong> and a single-use link to set a password is emailed.
                    No password is generated or sent. Record their first deposit from the partner page afterwards.
                  </>
                }
                confirmLabel="Approve and send invitation"
                action={approveApplicationAction}
                hidden={{ id: app.id }}
              />
            </>
          )}
          {app.partner && (
            <ButtonLink href={`/admin/partners/${app.partner.id}`}>Open partner {app.partner.code}</ButtonLink>
          )}
        </div>
      </header>

      {app.status === "EMAIL_UNVERIFIED" && (
        <p className="mb-6 rounded-md border border-line bg-soft px-5 py-4 text-sm">
          The applicant has not confirmed their email yet, so the address is unproven. It can be rejected, but not approved, until they confirm.
        </p>
      )}

      <div className="space-y-6">
        <Panel title="Company">
          <Details
            items={[
              ["Company", app.companyName],
              ["Business type", <span key="b" className="capitalize">{app.businessType.replace(/_/g, " ")}</span>],
              ["Location", `${app.city}, ${app.country}`],
              ["Registration number", app.registrationNumber],
              [
                "Website",
                app.website ? (
                  <a key="w" href={app.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                    {app.website} <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null,
              ],
              ["Expected monthly volume", app.monthlyVolume ? VOLUME[app.monthlyVolume] ?? app.monthlyVolume : null],
            ]}
          />
        </Panel>
        <Panel title="Contact">
          <Details
            items={[
              ["Name", app.fullName],
              ["Email", <span key="e">{app.email}{app.emailVerifiedAt && <span className="ms-2 text-success">confirmed {when(app.emailVerifiedAt)}</span>}</span>],
              ["Phone", app.phone],
              ["Language", app.locale.toUpperCase()],
              ["Submitted from IP", app.ip],
            ]}
          />
        </Panel>
        {app.message && (
          <Panel title="Message">
            <p className="whitespace-pre-line text-base leading-relaxed text-body">{app.message}</p>
          </Panel>
        )}
        {app.status === "REJECTED" && (
          <Panel title="Decision">
            <Details items={[["Rejected", app.reviewedAt ? when(app.reviewedAt) : null], ["Reason", app.rejectionReason ?? "No reason given"]]} />
          </Panel>
        )}
      </div>
    </div>
  );
}
