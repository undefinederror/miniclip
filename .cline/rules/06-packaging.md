# Packaging & Release

- **Targets**: AppImage, .deb, Snap (Linux only — no macOS/Windows).
- **CI** — three workflows in `.github/workflows/`:
  - `check.yml` — reusable (`on: workflow_call`): `npm ci` → lint → `tsc --noEmit` → `npm test`. Single source of truth for "green"; add new gates **here**, never in the callers.
  - `ci.yml` — every push and PR; calls `check.yml` (job id `test`, so the status check stays named `CI / test`).
  - `release.yml` — tag push (`*`); runs `verify-version` (tag must equal the `package.json` version) and `check.yml` in parallel, then `npm run build:publish`. A failure in either skips the release job, so nothing is published.
- **Publishing policy** (in `scripts/build.mjs`):
  - Prerelease versions (containing `-`) → Snap Store `edge` + GitHub pre-release.
  - Release versions → Snap Store `stable` + GitHub release.
  - Override with `SNAP_CHANNEL=<channel>` env var.
- **Snap**: core24 base, strict confinement, LXD builds.
- **Version bumping**: bump `package.json` **and commit it before tagging** — the release job fails if the tag name is not exactly the `package.json` version (bare version, no `v` prefix). `scripts/build.mjs` derives the published version from `package.json`, never from the tag.
- **Metainfo**: the `prebuild` hook (`scripts/update-metainfo.mjs`) prepends an AppStream `<release>` entry and is idempotent (skips if the version is already present). It fires automatically through the nested `npm run build` inside `build:publish`; `release.yml` also runs it explicitly and asserts the entry exists.

# Important Caveats

- **No React/component tests** — Vitest runs in a `node` environment over `*.test.ts` only; there is no jsdom or `@testing-library`, so renderer behaviour (focus, scroll, keyboard handling) is verified by hand.
- **Linux-only** — no macOS or Windows support.
- **No router** — multi-window hash routing is manual.
- **better-sqlite3 is native** — marked as `external` in Vite config and must be rebuilt for the target Electron version (handled in CI).
- **Snap has special constraints** — desktop file naming, StartupWMClass, environment variables. Read the comments in `electron/main.ts` and `electron-builder.json5` before changing snap-related config.
- **Images use a custom protocol** (`miniclip-img://`) — not base64 data URLs. Protocol handler registered in main process.