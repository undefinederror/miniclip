# Project Structure

```
miniclip/
├── electron/                  # Electron main process
│   ├── main.ts                # App lifecycle, IPC handlers, tray, windows, settings
│   ├── clipboard-watcher.ts   # Clipboard polling + change detection (Electron-free)
│   ├── history-store.ts       # History queries, dedupe, trimming (Electron-free)
│   ├── db.ts                  # better-sqlite3 connection + schema/migrations
│   ├── *.test.ts              # Vitest specs co-located with the modules above
│   ├── preload.ts             # contextBridge API exposed to renderer
│   └── electron-env.d.ts      # Node/Electron env type augmentations
├── src/                       # Renderer process (React)
│   ├── main.tsx               # Entry point — hash-based routing (#preferences, #about)
│   ├── App.tsx                # Main clipboard history UI
│   ├── Preferences.tsx        # Settings window
│   ├── About.tsx              # About window
│   ├── PinIcon.tsx            # SVG pin icon component
│   ├── index.css              # Tailwind imports, GNOME theme CSS variables, custom utilities
│   ├── vite-env.d.ts          # Global type declarations (ClipboardItem, Window.electronAPI)
│   └── shared/
│       ├── settings.ts        # Settings interface + defaults (shared between main & renderer)
│       └── settings.test.ts   # Vitest spec: defaults, migration, slider helpers
├── scripts/
│   ├── build.mjs              # Programmatic electron-builder entry (snap workaround + publish)
│   ├── fix-appimage.mjs       # Pre-pack hook: patches AppImage desktop file version
│   └── update-metainfo.mjs    # Pre-build hook: syncs AppStream metainfo with package.json
├── build/
│   ├── applications/          # .desktop file
│   └── metainfo/              # AppStream appdata XML
├── public/                    # Static assets (icons, tray images)
├── .github/workflows/
│   ├── check.yml              # Reusable gate: lint + tsc --noEmit + vitest
│   ├── ci.yml                 # Every push/PR — calls check.yml
│   └── release.yml            # Tag push — verify tag + check.yml, then build + publish
├── electron-builder.json5     # Packaging config (Linux targets: appimage, deb, snap)
├── vite.config.ts             # Vite + electron plugin config
├── vitest.config.ts           # Vitest config (node environment, *.test.ts only)
├── tsconfig.json              # TypeScript config (strict, ES2020, react-jsx)
└── .eslintrc.cjs              # ESLint config
```