import { rm } from "node:fs/promises";

const serverOnlyPaths = [
  "middleware.ts",
  "src/app/api",
  "src/app/admin",
  "src/app/dashboard",
  "src/app/forgot-password",
  "src/app/login",
  "src/app/register",
  "src/app/reset-password",
  "src/app/verify-email",
];

for (const target of serverOnlyPaths) {
  await rm(target, { force: true, recursive: true });
  console.log(`Excluded ${target} from Bunny static export.`);
}
