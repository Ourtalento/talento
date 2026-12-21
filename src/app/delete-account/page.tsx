import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Delete your Ourtalento account",
  description: "How to delete your Ourtalento account and what happens to your data.",
};

/** Public page the app stores link to: how to delete an account, from the app or by email. */
export default function DeleteAccountPage() {
  return (
    <main className="brand-grain relative min-h-screen overflow-hidden bg-ink-950 px-6 py-20 text-bone">
      <div aria-hidden className="brand-grid-bg absolute inset-0" />
      <div className="relative mx-auto max-w-2xl space-y-8">
        <h1 className="text-3xl font-semibold sm:text-4xl">Delete your Ourtalento account</h1>

        <section className="space-y-3">
          <h2 className="text-xl font-medium">In the app</h2>
          <ol className="list-decimal space-y-1 pl-5 text-ash">
            <li>Open the Ourtalento app and sign in.</li>
            <li>Go to Profile, then the settings icon at the top.</li>
            <li>Scroll to Your data and tap Delete account.</li>
            <li>Type DELETE and your password to confirm.</li>
          </ol>
          <p className="text-ash">Your account is deleted straight away and you&apos;re signed out on every device.</p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-medium">Without the app</h2>
          <p className="text-ash">
            Email <a className="text-gold underline" href="mailto:support@ourtalento.com?subject=Delete%20my%20account">support@ourtalento.com</a>{" "}
            from the address you signed up with and ask us to delete your account. We&apos;ll do it within 7 days and
            reply to confirm.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-medium">What happens to your data</h2>
          <ul className="list-disc space-y-1 pl-5 text-ash">
            <li>Removed: your name, email, phone number, photo, bio, handle and city.</li>
            <li>Removed: your sign-ins on every device and your notification settings.</li>
            <li>Your Growth Circle membership ends. Unused time isn&apos;t refunded.</li>
            <li>
              Messages you sent in group chats stay, so conversations still make sense, but they show as &ldquo;Deleted
              member&rdquo; with no link to you.
            </li>
            <li>We keep records of payments, without your profile, for as long as tax and accounting law requires.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
