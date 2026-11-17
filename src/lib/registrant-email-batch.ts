import { AccountabilityRegistration } from "../models/AccountabilityRegistration";

const BATCH_SIZE = 50;
const LEASE_MS = 2 * 60 * 1000;

type Registrant = { _id: unknown; email: string; name: string };

/**
 * Sends a one-off email to Accountability Workshop registrants in batches.
 * Each registrant is claimed with a short lease before sending, so double
 * clicks never email anyone twice, and failures stay pending for a retry.
 */
export function createRegistrantEmailBatch({
  audience,
  sentField,
  leaseField,
  send,
}: {
  audience: Record<string, unknown>;
  sentField: string;
  leaseField: string;
  send: (registrant: Registrant) => Promise<void>;
}) {
  const pendingQuery = (now = new Date()) => ({
    $and: [
      audience,
      { [sentField]: null },
      { $or: [{ [leaseField]: null }, { [leaseField]: { $lt: now } }] },
    ],
  });

  async function status() {
    const [pending, sent] = await Promise.all([
      AccountabilityRegistration.countDocuments(pendingQuery()),
      AccountabilityRegistration.countDocuments({ [sentField]: { $ne: null } }),
    ]);
    return { pending, sent };
  }

  async function sendBatch() {
    let sent = 0;
    const failures: string[] = [];

    for (let index = 0; index < BATCH_SIZE; index += 1) {
      const now = new Date();
      const registrant = await AccountabilityRegistration.findOneAndUpdate(
        { ...pendingQuery(now), email: { $nin: failures } },
        { $set: { [leaseField]: new Date(now.getTime() + LEASE_MS) } },
        { new: true, sort: { createdAt: 1 } }
      );
      if (!registrant) break;

      try {
        await send(registrant);
        await AccountabilityRegistration.updateOne(
          { _id: registrant._id },
          { $set: { [sentField]: new Date(), [leaseField]: null } }
        );
        sent += 1;
      } catch (error) {
        console.error(`Registrant email (${sentField}) failed for ${registrant.email}`, error);
        await AccountabilityRegistration.updateOne(
          { _id: registrant._id },
          { $set: { [leaseField]: null } }
        );
        failures.push(registrant.email);
      }
    }

    const remaining = await AccountabilityRegistration.countDocuments(pendingQuery());
    return { sent, failed: failures.length, failures, remaining };
  }

  return { status, sendBatch };
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}
