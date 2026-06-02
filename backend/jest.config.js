/**
 * FocusFlow AI — Jest Configuration
 * Run: npm test
 */

export default {
  testEnvironment: "node",
  transform: {},
  moduleFileExtensions: ["js", "mjs", "cjs"],
  testMatch: ["**/tests/**/*.test.js"],
  collectCoverageFrom: [
    "src/services/**/*.js",
    "src/repositories/**/*.js",
    "src/modules/scheduler/jobs/*.job.js",
  ],
  coverageDirectory: "coverage",
  coverageReporters: ["text", "lcov", "html"],
  verbose: true,
  testTimeout: 10000,
  // Required for ESM module mocking
  injectGlobals: true,
};