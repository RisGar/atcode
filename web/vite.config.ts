import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
import { svelte } from "@sveltejs/vite-plugin-svelte";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  fmt: {
    ignorePatterns: [],
  },
  lint: {
    rules: {
      "vite-plus/prefer-vite-plus-imports": "error",
      "vite-plus/vitest-matcher-types": "error",
    },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    // tsrs-lint can't resolve .svelte exports; svelte-check covers types
    options: { typeAware: true, typeCheck: false },
  },
  // devtools needs ports, skip under vitest
  devtools:
    mode === "test"
      ? undefined
      : {
          // Remove this `apply` property to enable devtools for build as well
          apply: "serve",
        },
  plugins: [svelte(), tailwindcss()],
  resolve: {
    alias: {
      $lib: path.resolve("./src/lib"),
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
}));
