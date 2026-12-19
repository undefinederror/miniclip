// Bumped when persisted settings need a one-time migration (see getSettings in
// electron/main.ts). v2 redefined the meaning of 0 for the size caps and
// replaced the numeric top-slider-stop sentinel with UNLIMITED (-1).
export const SETTINGS_VERSION = 2

// Stored sentinel for an uncapped limit. JSON cannot represent Infinity, and
// SQLite's `LIMIT -1` already means "no limit", so -1 is the natural value.
export const UNLIMITED = -1

// Slider bounds shared by the preferences UI and the main process.
export const HISTORY_SIZE_MIN = 5
export const HISTORY_SIZE_MAX = 100
export const HISTORY_SIZE_STEP = 5

export const SIZE_KB_MAX = 5000
export const SIZE_KB_STEP = 100

// Each slider has one extra stop past its finite maximum that maps to
// UNLIMITED (shown as Ꝏ). These are UI positions only, never stored.
export const HISTORY_SLIDER_MAX = HISTORY_SIZE_MAX + HISTORY_SIZE_STEP // 105
export const SIZE_SLIDER_MAX = SIZE_KB_MAX + SIZE_KB_STEP // 5100

export interface Settings {
    settingsVersion: number
    firstLaunch: boolean
    launchOnStartup: boolean
    maxHistorySize: number
    autoCloseOnSelect: boolean
    maxImageSize: number
    maxTextSize: number
}

export const defaultSettings: Settings = {
    settingsVersion: SETTINGS_VERSION,
    firstLaunch: true,
    launchOnStartup: true,
    maxHistorySize: 20,
    autoCloseOnSelect: true,
    maxImageSize: UNLIMITED, // -1 = no limit (Ꝏ)
    maxTextSize: UNLIMITED,  // -1 = no limit (Ꝏ)
}
