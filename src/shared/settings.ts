// Bumped when persisted settings need a one-time migration (see getSettings in
// electron/main.ts). v2 redefined the meaning of 0 for the size caps.
export const SETTINGS_VERSION = 2

// Slider bounds shared by the preferences UI and the main process.
export const HISTORY_SIZE_MIN = 5
export const HISTORY_SIZE_MAX = 100
export const HISTORY_SIZE_STEP = 5

export const SIZE_KB_MAX = 5000
export const SIZE_KB_STEP = 100

// Each slider has one extra stop past its finite maximum that means
// "unlimited" (shown as Ꝏ). Nothing is capped when this value is stored.
export const UNLIMITED_HISTORY = HISTORY_SIZE_MAX + HISTORY_SIZE_STEP // 105
export const UNLIMITED_SIZE_KB = SIZE_KB_MAX + SIZE_KB_STEP // 5100

export function isUnlimitedHistory(value: number): boolean {
    return value >= UNLIMITED_HISTORY
}

export function isUnlimitedSizeKb(value: number): boolean {
    return value >= UNLIMITED_SIZE_KB
}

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
    maxImageSize: UNLIMITED_SIZE_KB, // top slider stop (Ꝏ) = no limit
    maxTextSize: UNLIMITED_SIZE_KB,  // top slider stop (Ꝏ) = no limit
}
