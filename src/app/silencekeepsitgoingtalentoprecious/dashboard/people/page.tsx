import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PeopleManager } from "../../../../components/admin/PeopleManager";
import { listPeople, peopleStats } from "../../../../lib/admin-people";
import { getCurrentUserDocument } from "../../../../lib/server-auth";

export const metadata: Metadata = { title: "Users | Ourtalento admin", robots: { index: false } };
export const dynamic = "force-dynamic";

type Params = { q?: string; role?: string; plan?: string; status?: string; page?: string };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Params> }) {
  const admin = await getCurrentUserDocument();
  if (!admin || admin.role !== "admin") redirect("/silencekeepsitgoingtalentoprecious/login");
  const params = await searchParams;
  const [list, stats] = await Promise.all([listPeople({ ...params, page: Number(params.page) || 1 }), peopleStats()]);
  return <PeopleManager {...list} stats={stats} meId={String(admin._id)} />;
}
