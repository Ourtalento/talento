import { afterResponse } from "../../src/lib/background";

test("outside a request it runs the task straight away", async () => {
  const task = jest.fn().mockResolvedValue(undefined);
  await afterResponse("test", task);
  expect(task).toHaveBeenCalledTimes(1);
});

test("a failing background task is logged, not thrown", async () => {
  const log = jest.spyOn(console, "error").mockImplementation(() => {});
  await expect(afterResponse("push", () => Promise.reject(new Error("push down")))).resolves.toBeUndefined();
  expect(log).toHaveBeenCalledWith("Background task failed: push", expect.any(Error));
  log.mockRestore();
});
