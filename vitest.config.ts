import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "./src"),
		},
	},
	// Make esbuild use automatic JSX runtime so .tsx tests work without
	// `import React` — matches Next.js 15 "jsx: preserve" + React 19 behaviour.
	esbuild: {
		jsx: "automatic",
		jsxImportSource: "react",
	},
	test: {
		include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
		exclude: ["node_modules", ".next", "e2e"],
		// Default env is node (fast). Component-tests declare their own env via
		// `// @vitest-environment jsdom` pragma at the top of each .tsx file —
		// that's the idiomatic per-file override and works across vitest versions.
		environment: "node",
		globals: false,
	},
});
