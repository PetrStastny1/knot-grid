# 0001 – Stack

- TypeScript 7.1 (already pinned in the design phase) + Vite 8.4: static HTML5 build with relative paths, small initial download, no framework (one screen controller and a DOM board are enough).
- Node 22 (.nvmrc): the sandbox and CI runtime; runs the unit tests natively with type stripping (`node --test`).
- Tests: `node:test` for logic, `@playwright/test` 1.65.1 for e2e (same version as Postcard Trail).
- Lint: oxlint 1.98 (same tool as Postcard Trail).
- Icons: lucide-static (ISC), inlined at build time. No web fonts: system sans + system serif for display.
- No runtime dependencies.
