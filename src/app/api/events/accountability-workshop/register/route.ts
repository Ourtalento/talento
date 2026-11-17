import { connectToDatabase } from "../../../../../lib/db";
import { fail, ok } from "../../../../../lib/http";
import { sendAccountabilityWorkshopEmail } from "../../../../../lib/mailer";
import { AccountabilityRegistration } from "../../../../../models/AccountabilityRegistration";

export async function POST(request: Request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Please provide a valid registration.");
  }
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const occupation = typeof body?.occupation === "string" ? body.occupation.trim() : "";
  if (!name || name.length > 120 || !occupation || occupation.length > 160 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      !/^[+\d\s().-]+$/.test(phone) || phone.length > 30 ||
      phone.replace(/\D/g, "").length < 7 || phone.replace(/\D/g, "").length > 15) {
    return fail("Please enter your name, valid WhatsApp number, email and occupation.");
  }

  try {
    await connectToDatabase();
    await AccountabilityRegistration.init();
    try {
      await AccountabilityRegistration.updateOne(
        { email },
        { $setOnInsert: { name, phone, email, occupation } },
        { upsert: true }
      );
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
    const leaseUntil = new Date(Date.now() + 120000);
    const registration = await AccountabilityRegistration.findOneAndUpdate({
      email,
      confirmationEmailSentAt: null,
      $or: [{ emailLeaseUntil: null }, { emailLeaseUntil: { $lt: new Date() } }],
    }, { $set: { emailLeaseUntil: leaseUntil } }, { new: true });

    if (!registration) {
      const existing = await AccountabilityRegistration.findOne({ email });
      if (existing?.confirmationEmailSentAt) return ok({ registered: true });
      return fail("Your confirmation is being sent. Please try again shortly.", 409);
    }

    try {
      await sendAccountabilityWorkshopEmail({
        email: registration.email,
        firstName: registration.name.split(/\s+/)[0],
      });
      await AccountabilityRegistration.updateOne(
        { _id: registration._id, emailLeaseUntil: leaseUntil },
        { $set: { confirmationEmailSentAt: new Date(), emailLeaseUntil: null, confirmationIncludedWhatsappLink: true } }
      );
    } catch (error) {
      await AccountabilityRegistration.updateOne(
        { _id: registration._id, emailLeaseUntil: leaseUntil },
        { $set: { emailLeaseUntil: null } }
      );
      console.error("Accountability workshop confirmation failed", error);
      return fail("Your registration is saved, but the confirmation email could not be sent. Please submit again to retry.", 503);
    }
    return ok({ registered: true }, 201);
  } catch (error) {
    console.error("Accountability workshop registration failed", error);
    return fail("We could not complete your registration. Please try again.", 500);
  }
}
