import { buildPaymentActivation, getBillablePlan, verifyPaystackTransaction } from "../../src/lib/programs";

test.each([
  ["NG", "monthly", 3400, 1],
  ["NG", "yearly", 40000, 12],
  ["US", "monthly", 2.52, 1],
  ["US", "yearly", 29.64, 12],
  ["DE", "monthly", 2.28, 1],
  ["DE", "yearly", 26.84, 12],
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

test("legacy Founders Room keeps its billing term", () => {
  expect(getBillablePlan({ program: "three_months", country: "NG" })).toMatchObject({ amount: 30000, cycleMonths: 1 });
});
