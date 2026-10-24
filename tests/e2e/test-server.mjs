// Boots an isolated copy of the app for Playwright: an in-memory MongoDB with a
// seeded admin, a local SMTP inbox that captures every email instead of sending
// it, and `next dev` wired to both.
import { spawn } from "node:child_process";
import http from "node:http";
import bcrypt from "bcryptjs";
import { simpleParser } from "mailparser";
import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import { SMTPServer } from "smtp-server";
import { E2E } from "./config.mjs";

const messages = [];

const smtp = new SMTPServer({
  authOptional: true,
  allowInsecureAuth: true,
  disabledCommands: ["STARTTLS"],
  onAuth(_auth, _session, callback) {
    callback(null, { user: "e2e" });
  },
  async onData(stream, _session, callback) {
    try {
      const mail = await simpleParser(stream);
      messages.push({
        to: mail.to?.value.map((address) => address.address?.toLowerCase()) ?? [],
        from: mail.from?.text ?? "",
        subject: mail.subject ?? "",
        html: typeof mail.html === "string" ? mail.html : "",
        text: mail.text ?? "",
      });
      callback();
    } catch (error) {
      callback(error);
    }
  },
});
await new Promise((resolve) => smtp.listen(E2E.smtpPort, "127.0.0.1", resolve));

const inbox = http.createServer((request, response) => {
  if (request.method === "DELETE") messages.length = 0;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(messages));
});
await new Promise((resolve) => inbox.listen(E2E.inboxPort, "127.0.0.1", resolve));

const mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
const client = await MongoClient.connect(mongo.getUri());
await client
  .db(E2E.dbName)
  .collection("users")
  .insertOne({
    role: "admin",
    firstName: "E2E",
    lastName: "Admin",
    email: E2E.admin.email,
    passwordHash: await bcrypt.hash(E2E.admin.password, 10),
    emailVerified: true,
    paymentStatus: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
await client.close();

const smtpEnv = (prefix) => ({
  [`${prefix}HOST`]: "127.0.0.1",
  [`${prefix}PORT`]: String(E2E.smtpPort),
  [`${prefix}USER`]: "e2e",
  [`${prefix}PASS`]: "e2e",
  [`${prefix}FROM`]: "Ourtalento E2E <e2e@ourtalento.test>",
});

const next = spawn("npx", ["next", "dev", "--port", String(E2E.appPort)], {
  stdio: "inherit",
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    MONGODB_URI: mongo.getUri(),
    MONGODB_DB_NAME: E2E.dbName,
    SESSION_SECRET: "talento-e2e-session-secret",
    PAYSTACK_ENABLED: "false",
    NEXT_PUBLIC_PAYSTACK_ENABLED: "false",
    ...smtpEnv("SMTP_"),
    ...smtpEnv("SMTP_WELCOME_"),
    ...smtpEnv("SMTP_GROWTH_"),
  },
});

async function shutdown() {
  next.kill("SIGTERM");
  smtp.close();
  inbox.close();
  await mongo.stop();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
next.on("exit", (code) => {
  void mongo.stop().finally(() => process.exit(code ?? 0));
});
