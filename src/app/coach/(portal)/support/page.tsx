import type { Metadata } from "next";
import { Accent } from "../../../../components/brand/primitives";
import { SupportInbox } from "../../../../components/coach/SupportInbox";
import { DashboardHeading } from "../../../../components/portal/DashboardHeading";
import { requirePortalUser } from "../../../../lib/staff";

export const metadata: Metadata = { title: "Support inbox" };

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ chat?: string }> }) {
  await requirePortalUser(["support"]);
  const { chat } = await searchParams;
  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Customer support"
        title={
          <>
            Support <Accent>inbox</Accent>
          </>
        }
        description="Members write here from Help in the app. Replies reach them straight away, with a push to their phone."
      />
      <SupportInbox initialChat={chat ?? null} />
    </div>
  );
}
