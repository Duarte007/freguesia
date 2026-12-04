import tseslint from "typescript-eslint";
import { coreBoundaryRules, dateRules, infraBoundaryRules } from "./eslint.shared.mjs";

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/coverage/**", "apps/**"] },
  ...tseslint.configs.recommended,
  {
    files: ["packages/core/src/**/*.ts"],
    rules: { ...coreBoundaryRules, "no-restricted-syntax": dateRules["no-restricted-syntax"] },
  },
  {
    files: ["packages/infra/src/**/*.ts"],
    rules: { ...infraBoundaryRules, "no-restricted-syntax": dateRules["no-restricted-syntax"] },
  },
  {
    // A única exceção: a própria classe de datas e os testes.
    files: ["packages/core/src/shared/date/**", "**/*.test.ts"],
    rules: { "no-restricted-imports": "off", "no-restricted-syntax": "off" },
  },
);
