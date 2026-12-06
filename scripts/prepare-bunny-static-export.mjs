import { rm } from "node:fs/promises";

const serverOnlyPaths = [
  "src/proxy.ts",
  "src/app/api",
  "src/app/admin",
  "src/app/dashboard",
  "src/app/forgot-password",
  "src/app/login",
  "src/app/register",
  "src/app/reset-password",
  "src/app/verify-email",
  "src/app/setup-account",
  "src/app/coach",
  "src/app/silencekeepsitgoingtalentoprecious",
  "src/app/(brand)/start",
  "src/app/(brand)/checkout",
  "src/app/(brand)/my-programme",
];

for (const target of serverOnlyPaths) {
  await rm(target, { force: true, recursive: true });
  console.log(`Excluded ${target} from Bunny static export.`);
}
