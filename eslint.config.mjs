import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
const config = [
  { ignores: [".next/**", ".open-next/**", ".wrangler/**", "node_modules/**", "next-env.d.ts", "playwright-report/**", "test-results/**"] },
  ...coreWebVitals,
  ...typescript,
  {
    rules: {
      "react/no-danger": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      // All outbound traffic must go through safeFetch.
      "no-restricted-globals": ["error", { name: "fetch", message: "Use safeFetch on the server, or src/components/planner/api.ts in the browser." }],
    },
  },
  { files: ["src/components/planner/api.ts", "src/lib/http/safe-fetch.ts", "worker.ts", "tests/**"], rules: { "no-restricted-globals": "off" } },
];
export default config;
