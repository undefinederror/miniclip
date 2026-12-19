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

export function formatLimit(value: number, unit = ''): string {
    if (value < 0) return 'Ꝏ'
    if (value === 0) return 'Disabled'
    return `${value}${unit}`
}

// UNLIMITED (-1) is displayed at the extra top slider stop.
export function toSliderValue(value: number, sliderMax: number): number {
    return value < 0 ? sliderMax : Math.min(value, sliderMax)
}

// Migrate persisted settings from older versions. Kept pure (no logging or
// file access) so it can be unit-tested; callers persist the result when
// `migrated` is true.
export function migrateSettings(raw: Partial<Settings>): { settings: Settings; migrated: boolean } {
    let migrated = false
    // v1 (≤ 1.5.0) used 0 to mean "no limit" for the text/image size caps
    // because 0 was the slider minimum. v2 redefines 0 as "disabled" and adds
    // an extra top slider stop (Ꝏ) that maps to UNLIMITED (-1).
    const version = typeof raw.settingsVersion === 'number' ? raw.settingsVersion : 1
    if (version < SETTINGS_VERSION) {
        if (raw.maxTextSize === 0) raw.maxTextSize = UNLIMITED
        if (raw.maxImageSize === 0) raw.maxImageSize = UNLIMITED
        raw.settingsVersion = SETTINGS_VERSION
        migrated = true
    }
    // Normalize the top-slider-stop values written by pre-release 1.6.0 builds.
    // They are not reachable as finite choices, so they can only be that sentinel.
    if (raw.maxTextSize === SIZE_SLIDER_MAX) { raw.maxTextSize = UNLIMITED; migrated = true }
    if (raw.maxImageSize === SIZE_SLIDER_MAX) { raw.maxImageSize = UNLIMITED; migrated = true }
    if (raw.maxHistorySize === HISTORY_SLIDER_MAX) { raw.maxHistorySize = UNLIMITED; migrated = true }
    return { settings: { ...defaultSettings, ...raw }, migrated }
}
