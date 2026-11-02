module.exports = {
  displayName: "components",
  preset: "../../jest.preset.js",
  setupFilesAfterEnv: ["<rootDir>/src/test-setup.ts"],
  coverageDirectory: "../../coverage/packages/components",
  collectCoverageFrom: ["src/lib/**/*.ts", "!src/lib/**/*.spec.ts", "!src/index.ts"],
  coverageThreshold: {
    global: { statements: 93, lines: 93, branches: 85, functions: 95 },
  },
  transform: {
    "^.+\\.(ts|mjs|js|html)$": [
      "jest-preset-angular",
      {
        tsconfig: "<rootDir>/tsconfig.spec.json",
        stringifyContentPathRegex: "\\.(html|svg)$",
      },
    ],
  },
  transformIgnorePatterns: ["node_modules/(?!.*\\.mjs$)"],
};
