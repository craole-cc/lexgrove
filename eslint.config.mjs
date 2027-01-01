// ESLint 10 / Next 16: eslint-config-next ships flat-native configs.
// The previous FlatCompat ("next/core-web-vitals") path crashes under
// ESLint 10's config validator (circular flat config objects), so compose
// the exported flat arrays directly — equivalent rule sets to the old
// compat.extends("next/core-web-vitals", "next/typescript").
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "test-results/**",
      "playwright-report/**",
      "coverage/**",
      "out/**",
      ".cache/**",
      ".local/**",
      ".npm/**",
      ".arena/**",
      "tmp/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
