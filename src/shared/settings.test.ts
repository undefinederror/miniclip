import { describe, expect, it } from 'vitest'
import {
    defaultSettings,
    formatLimit,
    HISTORY_SLIDER_MAX,
    migrateSettings,
    SETTINGS_VERSION,
    SIZE_SLIDER_MAX,
    toSliderValue,
    UNLIMITED,
    type Settings,
} from './settings'

describe('limit constants', () => {
    it('uses -1 as the unlimited sentinel', () => {
        expect(UNLIMITED).toBe(-1)
    })

    it('exposes the extra slider stops past the finite maxima', () => {
        expect(HISTORY_SLIDER_MAX).toBe(105)
        expect(SIZE_SLIDER_MAX).toBe(5100)
    })

    it('defaults to unlimited text/image capture and a 20 item history', () => {
        expect(defaultSettings.maxTextSize).toBe(UNLIMITED)
        expect(defaultSettings.maxImageSize).toBe(UNLIMITED)
        expect(defaultSettings.maxHistorySize).toBe(20)
        expect(defaultSettings.settingsVersion).toBe(SETTINGS_VERSION)
    })
})

describe('formatLimit', () => {
    it('shows Disabled for 0', () => {
        expect(formatLimit(0)).toBe('Disabled')
        expect(formatLimit(0, 'KB')).toBe('Disabled')
    })

    it('shows the infinity glyph for negative (unlimited) values', () => {
        expect(formatLimit(-1)).toBe('Ꝏ')
        expect(formatLimit(UNLIMITED, 'KB')).toBe('Ꝏ')
    })

    it('shows finite values with their unit', () => {
        expect(formatLimit(20)).toBe('20')
        expect(formatLimit(500, 'KB')).toBe('500KB')
    })
})

describe('toSliderValue', () => {
    it('maps unlimited to the extra top slider stop', () => {
        expect(toSliderValue(UNLIMITED, SIZE_SLIDER_MAX)).toBe(SIZE_SLIDER_MAX)
        expect(toSliderValue(UNLIMITED, HISTORY_SLIDER_MAX)).toBe(HISTORY_SLIDER_MAX)
    })

    it('keeps finite values and clamps anything above the slider range', () => {
        expect(toSliderValue(500, SIZE_SLIDER_MAX)).toBe(500)
        expect(toSliderValue(0, SIZE_SLIDER_MAX)).toBe(0)
        expect(toSliderValue(9999, SIZE_SLIDER_MAX)).toBe(SIZE_SLIDER_MAX)
    })
})

describe('migrateSettings', () => {
    it('fills missing fields from defaults and marks a fresh file as migrated', () => {
        const { settings, migrated } = migrateSettings({})
        expect(migrated).toBe(true)
        expect(settings).toEqual(defaultSettings)
    })

    it('maps v1 "0 = no limit" size caps to unlimited', () => {
        const { settings, migrated } = migrateSettings({ maxTextSize: 0, maxImageSize: 0 })
        expect(migrated).toBe(true)
        expect(settings.maxTextSize).toBe(UNLIMITED)
        expect(settings.maxImageSize).toBe(UNLIMITED)
        expect(settings.settingsVersion).toBe(SETTINGS_VERSION)
    })

    it('keeps finite v1 values untouched', () => {
        const { settings } = migrateSettings({ maxTextSize: 5000, maxImageSize: 100 })
        expect(settings.maxTextSize).toBe(5000)
        expect(settings.maxImageSize).toBe(100)
    })

    it('does not touch v2 settings, where 0 means disabled', () => {
        const { settings, migrated } = migrateSettings({ settingsVersion: 2, maxTextSize: 0, maxImageSize: 0 })
        expect(migrated).toBe(false)
        expect(settings.maxTextSize).toBe(0)
        expect(settings.maxImageSize).toBe(0)
    })

    it('normalizes the pre-release top-stop sentinel values', () => {
        const { settings, migrated } = migrateSettings({
            settingsVersion: 2,
            maxTextSize: SIZE_SLIDER_MAX,
            maxImageSize: SIZE_SLIDER_MAX,
            maxHistorySize: HISTORY_SLIDER_MAX,
        })
        expect(migrated).toBe(true)
        expect(settings.maxTextSize).toBe(UNLIMITED)
        expect(settings.maxImageSize).toBe(UNLIMITED)
        expect(settings.maxHistorySize).toBe(UNLIMITED)
    })

    it('treats a non-numeric version as v1', () => {
        const raw = { settingsVersion: '2', maxTextSize: 0 } as unknown as Partial<Settings>
        const { settings, migrated } = migrateSettings(raw)
        expect(migrated).toBe(true)
        expect(settings.maxTextSize).toBe(UNLIMITED)
    })

    it('is idempotent', () => {
        const first = migrateSettings({ maxTextSize: 0 })
        const second = migrateSettings(first.settings)
        expect(second.migrated).toBe(false)
        expect(second.settings).toEqual(first.settings)
    })
})
