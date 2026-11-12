import { redirect } from "next/navigation";

// Short, shareable link that opens the registration form for the current
// event on the home page: https://ourtalento.com/events/register
export default function EventRegisterRedirect() {
  redirect("/?register=event");
}
