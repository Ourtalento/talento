import StudentWeekDetailPage from "../../../../../views/dashboard/StudentWeekDetailPage";

export default async function Page({
  params,
}: {
  params: Promise<{ weekId: string }>;
}) {
  const { weekId } = await params;
  return <StudentWeekDetailPage weekId={weekId} />;
}
