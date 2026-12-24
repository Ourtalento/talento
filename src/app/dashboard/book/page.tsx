import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Types } from "mongoose";
import { Accent } from "../../../components/brand/primitives";
import { BookSession } from "../../../components/dashboard/client/BookSession";
import { DashboardHeading } from "../../../components/portal/DashboardHeading";
import { connectToDatabase } from "../../../lib/db";
import { getCurrentUserDocument } from "../../../lib/server-auth";
import { MentorBooking } from "../../../models/MentorBooking";

export const metadata: Metadata = { title: "Book a session" };
export const dynamic = "force-dynamic";

/** Book (or move) a programme session on our own calendar. */
export default async function BookPage({ searchParams }: { searchParams: Promise<{ engagement?: string; booking?: string }> }) {
  const { engagement, booking: bookingId } = await searchParams;
  const user = await getCurrentUserDocument();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/dashboard/book?${bookingId ? `booking=${bookingId}` : `engagement=${engagement ?? ""}`}`)}`);
  await connectToDatabase();

  const booking =
    bookingId && Types.ObjectId.isValid(bookingId)
      ? await MentorBooking.findOne({ _id: bookingId, userId: user._id, status: "booked" }).lean<{ _id: unknown; engagementId?: unknown; startsAt: Date }>()
      : null;
  const engagementId = booking?.engagementId ? String(booking.engagementId) : engagement;

  return (
    <div className="space-y-8">
      <DashboardHeading
        eyebrow="Sessions"
        title={
          <>
            Pick a time that <Accent>works.</Accent>
          </>
        }
        description="Choose a day, then a time. You get an email with a calendar invite and the link to join."
      />
      {engagementId && Types.ObjectId.isValid(engagementId) ? (
        <BookSession
          engagementId={engagementId}
          booking={booking ? { id: String(booking._id), startsAt: booking.startsAt.toISOString() } : null}
        />
      ) : (
        <p className="text-ash">
          Open this page from your programme. <Link href="/dashboard/sessions" className="text-gold">Go to my sessions</Link>
        </p>
      )}
    </div>
  );
}
