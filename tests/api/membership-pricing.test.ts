import { buildPaymentActivation, getAvailablePrograms, getBillablePlan, verifyPaystackTransaction } from "../../src/lib/programs";

test.each([
  // Nigeria has one plan now: the Growth Circle at ₦4,800 a month, whatever was chosen before.
  ["NG", "monthly", 4800, 1],
  ["NG", "yearly", 4800, 1],
  ["US", "monthly", 2.52, 1],
  ["US", "yearly", 29.64, 12],
  ["DE", "monthly", 14.6, 1],
  ["DE", "yearly", 167, 12],
] as const)("%s %s uses the correct price and access duration", (country, program, amount, months) => {
  const user = { country, program, accessEndDate: "2030-01-15T12:00:00Z" };
  const billable = getBillablePlan(user);
  expect(billable.amount).toBe(amount);
  expect(getBillablePlan({ ...user, subscriptionStage: "renewal" }).amount).toBe(amount);
  const activation = buildPaymentActivation(user);
  expect(activation.accessEndDate.toISOString()).toBe(months === 12 ? "2031-01-15T12:00:00.000Z" : "2030-02-15T12:00:00.000Z");
  const transaction = {
    amount: 4000000,
    currency: "NGN",
    metadata: { planType: program, amount: "40000", displayAmount: String(amount), displayCurrency: billable.plan.currency },
  };
  if (country !== "NG") {
    expect(verifyPaystackTransaction(transaction, user)).toBe(true);
    expect(verifyPaystackTransaction({ ...transaction, metadata: { ...transaction.metadata, displayAmount: "0.01" } }, user)).toBe(false);
  }
});

test("retired Nigerian plans renew at the ₦4,800 monthly price", () => {
  expect(getBillablePlan({ program: "three_months", country: "NG" })).toMatchObject({ amount: 4800, cycleMonths: 1 });
  expect(getBillablePlan({ program: "yearly", country: "NG", subscriptionStage: "renewal" })).toMatchObject({ amount: 4800, cycleMonths: 1 });
});

test("Spain and the euro area pay €14.60 a month or €167 a year", () => {
  expect(getBillablePlan({ program: "monthly", country: "ES" })).toMatchObject({ amount: 14.6, cycleMonths: 1 });
  expect(getBillablePlan({ program: "yearly", country: "Spain" })).toMatchObject({ amount: 167, cycleMonths: 12 });
});

test("Nigerians only see the ₦4,800 Growth Circle plan when registering", () => {
  expect(getAvailablePrograms("Nigeria").map((program) => program.code)).toEqual(["monthly"]);
  expect(getAvailablePrograms("ES").map((program) => program.code)).toEqual(["monthly", "yearly"]);
});

describe("Paystack fees passed to the customer", () => {
  const user = { country: "NG", program: "monthly" };
  const metadata = { planType: "monthly", amount: "4800" };

  test("accepts a fee-inclusive charge using requested_amount", () => {
    expect(
      verifyPaystackTransaction(
        { amount: 496800, requested_amount: 480000, currency: "NGN", metadata },
        user
      )
    ).toBe(true);
  });

  test("accepts a fee-inclusive charge when requested_amount is missing", () => {
    expect(
      verifyPaystackTransaction({ amount: 496800, currency: "NGN", metadata }, user)
    ).toBe(true);
  });

  test("still accepts an exact charge", () => {
    expect(
      verifyPaystackTransaction({ amount: 480000, currency: "NGN", metadata }, user)
    ).toBe(true);
  });

  test("rejects underpayment and implausible overcharges", () => {
    expect(
      verifyPaystackTransaction({ amount: 450000, currency: "NGN", metadata }, user)
    ).toBe(false);
    expect(
      verifyPaystackTransaction(
        { amount: 500000, requested_amount: 100000, currency: "NGN", metadata },
        user
      )
    ).toBe(false);
  });
});
