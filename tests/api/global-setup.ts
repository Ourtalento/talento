import { MongoMemoryReplSet } from "mongodb-memory-server";

declare global {
  var __MONGO_SERVER__: MongoMemoryReplSet | undefined;
}

/** A one-node replica set, like Atlas, so transactions (points at checkout) work. */
export default async function globalSetup() {
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1 }, instanceOpts: [{ launchTimeout: 60000 }] });
  globalThis.__MONGO_SERVER__ = server;
  process.env.MONGODB_URI = server.getUri();
  process.env.MONGODB_DB_NAME = "talento-test";
}
