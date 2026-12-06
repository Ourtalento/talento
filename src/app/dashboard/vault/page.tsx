import type { Metadata } from "next";
import { Accent } from "../../../components/brand/primitives";
import { DeliverableCard, EmptyState, Panel } from "../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { getClientDashboard } from "../../../lib/client-dashboard";

export const metadata: Metadata = { title: "Brand Vault" };

export default async function VaultPage() {
  const data = await getClientDashboard();

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Brand Vault"
        title={
          <>
            Everything that makes you <Accent>you.</Accent>
          </>
        }
        description="Your audit, positioning, messaging, content plan and roadmap, all in one place and yours to keep."
      />
      {data.deliverables.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.deliverables.map((deliverable) => (
            <DeliverableCard key={deliverable.id} deliverable={deliverable} />
          ))}
        </div>
      ) : (
        <Panel>
          <EmptyState
            title="Your vault is waiting"
            body="As Precious delivers your work, every document appears here. Nothing to do yet."
          />
        </Panel>
      )}
    </div>
  );
}
