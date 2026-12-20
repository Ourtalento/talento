import type { Metadata } from "next";
import Link from "next/link";
import { emailFromUnsubscribeToken } from "../../lib/email-optout";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/** Confirms before unsubscribing, so a link scanner opening the page changes nothing. */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const token = one(params.t) ?? "";
  const email = token ? emailFromUnsubscribeToken(token) : null;
  const done = one(params.done) === "1";
  const broken = one(params.error) === "1" || (!done && !email);

  return (
    <main className="brand-grain relative grid min-h-screen place-items-center overflow-hidden bg-ink-950 px-6 text-center text-bone">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div className="relative max-w-md space-y-5">
        {done ? (
          <>
            <h1 className="text-3xl font-semibold sm:text-4xl">You&apos;re unsubscribed.</h1>
            <p className="text-ash">
              We won&apos;t send you announcement emails any more. Emails about your own orders, tickets and account still
              arrive. You can turn announcements back on in the app, under Settings, then Notifications.
            </p>
          </>
        ) : broken ? (
          <>
            <h1 className="text-3xl font-semibold sm:text-4xl">This link doesn&apos;t work.</h1>
            <p className="text-ash">Open the unsubscribe link from the email again, or write to support@ourtalento.com.</p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold sm:text-4xl">Stop announcement emails?</h1>
            <p className="text-ash">
              We&apos;ll stop sending announcements to <span className="text-bone">{email}</span>. Emails about your own
              orders, tickets and account still arrive.
            </p>
            <form method="post" action="/api/unsubscribe">
              <input type="hidden" name="t" value={token} />
              <button className="inline-flex h-12 items-center rounded-full bg-gold px-6 font-medium text-on-gold hover:bg-gold-bright">
                Unsubscribe
              </button>
            </form>
          </>
        )}
        <Link href="/" className="inline-block text-sm text-ash underline underline-offset-4 hover:text-bone">
          Go to ourtalento.com
        </Link>
      </div>
    </main>
  );
}
