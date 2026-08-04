module.exports = {
  preset: "jest-expo",
  rootDir: ".",
  setupFilesAfterEnv: ["<rootDir>/src/test/setup.ts"],
  testMatch: ["<rootDir>/src/**/*.test.ts", "<rootDir>/src/**/*.test.tsx"],
  moduleNameMapper: {
    "^@mobile/(.*)$": "<rootDir>/src/$1",
    "^@veyro/api-contracts$": "<rootDir>/../../packages/api-contracts/index.ts",
    "^@veyro/database-types$":
      "<rootDir>/../../packages/database-types/index.ts",
    "^@veyro/domain$": "<rootDir>/../../packages/domain/index.ts",
    "^@veyro/i18n$": "<rootDir>/../../packages/i18n/index.ts",
    "^@veyro/validation$": "<rootDir>/../../packages/validation/index.ts"
  }
};
