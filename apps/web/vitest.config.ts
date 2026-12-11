import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    // @pm-amm/sdk's ESM build imports named exports from @anchor-lang/core, which is CommonJS.
    // Node 24 resolves those names; Node 22 does not. Inlining the SDK lets Vite do the interop.
    server: { deps: { inline: ["@pm-amm/sdk"] } },
  },
});
