import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { E2E } from "./config.mjs";

export type CapturedEmail = {
  to: string[];
  from: string;
  subject: string;
  html: string;
  text: string;
};

const inboxUrl = `http://127.0.0.1:${E2E.inboxPort}/messages`;

export async function loginAsAdmin(page: Page) {
  await page.goto("/silencekeepsitgoingtalentoprecious/login");
  await page.getByLabel("Admin Email").fill(E2E.admin.email);
  await page.getByLabel("Password", { exact: true }).fill(E2E.admin.password);
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForURL("**/silencekeepsitgoingtalentoprecious/dashboard");
}

export async function clearInbox(request: APIRequestContext) {
  await request.delete(inboxUrl);
}

export async function readInbox(request: APIRequestContext): Promise<CapturedEmail[]> {
  const response = await request.get(inboxUrl);
  return response.json();
}

export async function waitForInboxCount(request: APIRequestContext, count: number) {
  await expect
    .poll(async () => (await readInbox(request)).length, { timeout: 20_000 })
    .toBe(count);
  return readInbox(request);
}

export function recipientsOf(emails: CapturedEmail[]) {
  return emails.flatMap((email) => email.to).sort();
}

export async function deleteAllStudents(page: Page) {
  const response = await page.request.delete("/api/admin/users");
  expect(response.ok()).toBeTruthy();
}

export async function createStudentViaApi(
  page: Page,
  student: { firstName: string; email: string; paymentStatus: boolean; emailVerified?: boolean }
) {
  const response = await page.request.post("/api/admin/users", {
    data: {
      lastName: "E2E",
      program: "monthly",
      country: "NG",
      emailVerified: true,
      password: "Student123!",
      ...student,
    },
  });
  expect(response.status()).toBe(201);
  return (await response.json()).data.user as { id: string; email: string };
}
