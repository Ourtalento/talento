import { MongoMemoryServer } from "mongodb-memory-server";

declare global {
  var __MONGO_SERVER__: MongoMemoryServer | undefined;
}

export default async function globalSetup() {
  const server = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  globalThis.__MONGO_SERVER__ = server;
  process.env.MONGODB_URI = server.getUri();
  process.env.MONGODB_DB_NAME = "talento-test";
}
