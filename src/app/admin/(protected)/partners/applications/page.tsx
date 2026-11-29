import type { Metadata } from "next";
import Link from "next/link";
import { APPLICATION_STATUS, EmptyState, PageHeader, Panel, StatusBadge, Table, Td, Th } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { requireBackOffice } from "@/server/auth/session";
import { listApplications } from "@/server/partners/partners";

export const metadata: Metadata = { title: "Partner applications" };

const TABS = [
  ["PENDING_REVIEW", "To review"],
  ["EMAIL_UNVERIFIED", "Email not confirmed"],
  ["APPROVED", "Approved"],
  ["REJECTED", "Rejected"],
] as const;

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const actor = await requireBackOffice();
  const { status: raw } = await searchParams;
  const status = TABS.find(([k]) => k === raw)?.[0] ?? "PENDING_REVIEW";
  const rows = await listApplications(actor, status);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Partner applications"
        description="Requests appear under “To review” only after the applicant confirmed their email address."
      />
      <nav className="rail-track mb-6 flex gap-x-6 overflow-x-auto whitespace-nowrap shadow-[inset_0_-1px_0_var(--color-line)]" aria-label="Status">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={`/admin/partners/applications?status=${key}`}
            aria-current={status === key ? "page" : undefined}
            className={cn("shrink-0 border-b-2 pb-3 text-sm font-semibold", status === key ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {label}
          </Link>
        ))}
      </nav>

      <Panel flush>
        {rows.length === 0 ? (
          <EmptyState title={status === "PENDING_REVIEW" ? "No application is waiting for review" : "Nothing here"} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Company</Th>
                <Th>Contact</Th>
                <Th>Location</Th>
                <Th>Business</Th>
                <Th>Received</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="hover:bg-soft">
                  <Td>
                    <Link href={`/admin/partners/applications/${a.id}`} className="font-semibold underline-offset-4 hover:underline">
                      {a.companyName}
                    </Link>
                  </Td>
                  <Td>
                    {a.fullName}
                    <span className="block text-xs text-muted">{a.email}</span>
                  </Td>
                  <Td>{`${a.city}, ${a.country}`}</Td>
                  <Td className="capitalize">{a.businessType.replace(/_/g, " ")}</Td>
                  <Td className="whitespace-nowrap text-muted">{new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(a.createdAt)}</Td>
                  <Td>
                    <StatusBadge map={APPLICATION_STATUS} status={a.status} />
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
