import { after } from "next/server";

/**
 * Runs `task` once the response has been sent, so the person isn't kept
 * waiting for work they don't need to see finish (realtime fan-out, push
 * notifications). Outside a request (tests, scripts) it simply runs now.
 * Failures are logged, never thrown: the main action already succeeded.
 */
export async function afterResponse(label: string, task: () => Promise<unknown>) {
  const run = async () => {
    try {
      await task();
    } catch (error) {
      console.error(`Background task failed: ${label}`, error);
    }
  };
  try {
    after(run);
  } catch {
    await run();
  }
}
