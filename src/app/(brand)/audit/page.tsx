import { permanentRedirect } from "next/navigation";

/** The Brand Audit became Brand Sprint. Old links land on its page. */
export default function AuditPage() {
  permanentRedirect("/brand-sprint");
}
