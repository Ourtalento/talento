import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

/** @type {import('jest').Config} */
const config = {
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/api/**/*.test.ts"],
  globalSetup: "<rootDir>/tests/api/global-setup.ts",
  globalTeardown: "<rootDir>/tests/api/global-teardown.ts",
  // The suites share one in-memory MongoDB and clear it between tests.
  maxWorkers: 1,
};

// jose (used to sign app tokens) ships only as an ES module, so Jest must
// compile it like our own code.
export default async () => {
  const resolved = await createJestConfig(config)();
  resolved.transformIgnorePatterns = resolved.transformIgnorePatterns.map((pattern) =>
    pattern.replace("(?!(geist|", "(?!(jose|geist|")
  );
  return resolved;
};
