import type { Metadata } from "next";
import { Accent } from "../../../../../components/brand/primitives";
import { TaskImport } from "../../../../../components/coach/ShowingUpForms";
import { Panel } from "../../../../../components/dashboard/client/ui";
import { DashboardHeading } from "../../../../../components/portal/DashboardHeading";
import { requireCoach } from "../../../../../lib/coaching";

export const metadata: Metadata = { title: "Import tasks" };

export default async function ImportTasksPage() {
  await requireCoach();
  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Import"
        title={
          <>
            Tasks from a <Accent>spreadsheet.</Accent>
          </>
        }
        description="Save your sheet as CSV and upload it. Each row is one task for one member on one day. A goal that doesn't exist yet is created. Rows with problems are listed and skipped; the rest are added and each member gets one push."
      />
      <Panel title="Columns">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-ash">
              <tr>
                {["email", "goal", "day", "title", "minutes", "tip", "start", "end", "details"].map((h) => (
                  <th key={h} className="py-2 pr-6 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-bone">
              <tr>
                <td className="py-2 pr-6">ada@example.com</td>
                <td className="py-2 pr-6">Land a remote job</td>
                <td className="py-2 pr-6">2027-01-05</td>
                <td className="py-2 pr-6">Apply to 3 roles</td>
                <td className="py-2 pr-6">45</td>
                <td className="py-2 pr-6">Tailor the first line</td>
                <td className="py-2 pr-6">09:00</td>
                <td className="py-2 pr-6">10:30</td>
                <td className="py-2 pr-6">Use the job board list in the Library</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-sm text-ash">
          The day is YYYY-MM-DD (or DD/MM/YYYY), today or later. Minutes defaults to 30. Tip, start, end (times like 09:00) and details are optional.
        </p>
      </Panel>
      <Panel title="Upload">
        <TaskImport />
      </Panel>
    </div>
  );
}
