import { redirect } from "next/navigation";
import PersonalBrandingWorkshopRegistrationPage from "../../../../../views/PersonalBrandingWorkshopRegistrationPage";
import { PERSONAL_BRANDING_WORKSHOP } from "../../../../../lib/events/personal-branding-workshop";

export default function PersonalBrandingWorkshopRegistrationRoute() {
  if (PERSONAL_BRANDING_WORKSHOP.isCompleted) {
    redirect("/events/personal-branding-workshop");
  }

  return <PersonalBrandingWorkshopRegistrationPage />;
}
