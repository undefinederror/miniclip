# Architecture & Key Patterns

## Process Model

- **Main process** (`electron/main.ts`): App lifecycle, IPC handlers, tray, window management, settings (JSON file), clipboard polling wiring. The Electron-free core is split into testable modules: `clipboard-watcher.ts` (polling + change detection), `history-store.ts` (queries, dedupe, trimming), `db.ts` (connection + schema/migrations).
- **Preload** (`electron/preload.ts`): Exposes typed `window.electronAPI` via `contextBridge`. All renderer↔main communication goes through this.
- **Renderer** (`src/`): Pure React UI. No direct Node/Electron imports. Communicates exclusively through `window.electronAPI`.

## IPC Pattern

- **Events (main → renderer)**: `clipboard-change`, `settings-changed`, `window-hidden` — subscribed via `ipcRenderer.on`, return cleanup functions.
- **Invoke (renderer → main)**: `get-history`, `copy-to-clipboard`, `delete-history-item`, `clear-history`, `toggle-pin`, `hide-window`, `minimize-window`, `close-window`, `get-settings`, `set-settings`, `get-version`, `open-external`.

## Database

- SQLite via `better-sqlite3` (synchronous API).
- DB file: `clipboard_history.db` in `app.getPath('userData')`.
- Table `clipboard_history`: `id`, `content`, `content_type` ('text'|'image'), `original_format`, `created_at`, `hash`, `pinned`, `sort_time`.
- Images stored on disk in `userData/images/`, referenced via custom protocol `miniclip-img://`.
- History trimmed by `maxHistorySize`; pinned items excluded from trimming.

## Settings

- Stored as JSON in user data directory.
- `Settings` interface in `src/shared/settings.ts` — imported by both main and renderer.
- Changes broadcast via `settings-changed` IPC event.

## Routing (Renderer)

- No router library. Hash-based: `#preferences` → Preferences, `#about` → About, default → App.
- Each "page" is a separate BrowserWindow with the appropriate hash.

## Theming

- GNOME-inspired design with CSS custom properties for light/dark themes.
- Theme switches via `prefers-color-scheme` media query.
- Custom Tailwind colors: `gnome-bg`, `gnome-surface`, `gnome-accent`, `gnome-text`, `gnome-text-dim`, `gnome-border`, `gnome-input`.
- Custom utilities: `draggable` / `no-drag` (for Electron window drag regions).

## Single Instance

- Uses `app.requestSingleInstanceLock()`. Second instance with `show` arg focuses existing window.

## Wayland Compatibility

- Global shortcuts NOT registered in-app — users set them via system settings (`miniclip show` CLI).
- On Wayland sessions the app forces the X11 (XWayland) backend via `--ozone-platform=x11` (self-relaunch at the top of `electron/main.ts`; dev flag in `vite.config.ts`). Wayland's core clipboard protocol only serves the focused client, so an unfocused clipboard manager can't read the clipboard reliably without it.

## Testing

- Vitest (`npm test`), `environment: 'node'`, includes `electron/**/*.test.ts` and `src/**/*.test.ts` — **not** `.tsx`.
- Specs are co-located with the module under test (`clipboard-watcher.test.ts` next to `clipboard-watcher.ts`).
- Electron-free logic is deliberately extracted into `electron/{clipboard-watcher,history-store,db}.ts`: the watcher takes an injected `read()` function and the DB takes a path (tests pass `':memory:'`), so no Electron or filesystem mocking is needed.
- No jsdom / `@testing-library` is installed — React components (focus, scroll, keyboard handling) are verified manually.
- The gate is defined once, in `.github/workflows/check.yml` (lint → `tsc --noEmit` → `npm test`), and is used by both CI and release.