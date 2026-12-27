# Commands

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server with Electron |
| `npm run build` | Full production build (tsc → vite build → scripts/build.mjs) |
| `npm run build:publish` | Build + publish to GitHub/Snap Store |
| `npm run lint` | ESLint check (ts, tsx — zero warnings allowed) |
| `npm test` | Vitest run, one-off (node environment, `*.test.ts`) |
| `npm run test:watch` | Vitest in watch mode |
| `npx tsc --noEmit` | Type check only (no emit; also the first step of `build`) |
| `npm run preview` | Preview production build |