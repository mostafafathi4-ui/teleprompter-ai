import { useState, useEffect, useRef } from 'react'
import { emit, listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import {
    SETTING_CHANGED,
    appliesHere,
    inApp,
    toShare,
    type SettingChange,
} from '../lib/settingSync'

const PREFIX = 'vocal-teleprompter:'

// A value this build cannot read is copied here once, so a broken setting is
// never thrown away without a trace (the app itself never reads it back)
export const brokenKey = (key: string) => `${PREFIX}broken:${key}`

function keepBroken(key: string, raw: string) {
    try {
        if (localStorage.getItem(brokenKey(key)) === null) {
            localStorage.setItem(brokenKey(key), raw)
        }
    } catch {
        // No room to keep it; the default still applies
    }
}

// The saved value, or the fallback when it is missing, unreadable or not what
// `guard` accepts; see settingsGuard
export function loadPersistent<T>(
    key: string,
    fallback: T,
    guard?: (value: unknown) => T | undefined,
): T {
    let raw: string | null
    try {
        raw = localStorage.getItem(PREFIX + key)
    } catch {
        return fallback
    }
    if (raw === null) return fallback
    let value: unknown
    try {
        value = JSON.parse(raw)
    } catch {
        keepBroken(key, raw)
        return fallback
    }
    if (!guard) return value as T
    const checked = guard(value)
    if (checked === undefined) {
        keepBroken(key, raw)
        return fallback
    }
    return checked
}

export function savePersistent<T>(key: string, value: T) {
    try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value))
    } catch {
        // Storage full or unavailable: keep working with in-memory state
    }
}

// Forget every saved setting (the caller reloads to apply the defaults)
export function clearPersistentState() {
    try {
        Object.keys(localStorage)
            .filter((k) => k.startsWith(PREFIX) && !k.startsWith(`${PREFIX}broken:`))
            .forEach((k) => localStorage.removeItem(k))
    } catch {
        // Nothing saved to clear
    }
}

// useState kept the same in every window of the app (see settingSync)
export function useSharedState<T>(key: string, initial: T | (() => T)) {
    const [value, setValue] = useState<T>(initial)
    const lastShared = useRef<string | null>(null)
    if (lastShared.current === null) lastShared.current = JSON.stringify(value) ?? 'null'

    useEffect(() => {
        const json = toShare(lastShared.current ?? '', value)
        if (json === null || !inApp()) return
        lastShared.current = json
        const change: SettingChange = { key, value, from: getCurrentWindow().label }
        emit(SETTING_CHANGED, change).catch((e) => console.error(e))
    }, [key, value])

    useEffect(() => {
        if (!inApp()) return
        const here = getCurrentWindow().label
        const unlisten = listen<SettingChange>(SETTING_CHANGED, ({ payload }) => {
            if (!appliesHere(payload, key, here)) return
            lastShared.current = JSON.stringify(payload.value) ?? 'null'
            setValue(payload.value as T)
        })
        return () => {
            unlisten.then((off) => off())
        }
    }, [key])

    return [value, setValue] as const
}

// useState that survives restarts by mirroring the value into localStorage,
// and is the same in every window
export function usePersistentState<T>(
    key: string,
    fallback: T,
    // Checked once at start; a value the app cannot use falls back
    guard?: (value: unknown) => T | undefined,
) {
    const [value, setValue] = useSharedState<T>(key, () => loadPersistent(key, fallback, guard))

    useEffect(() => savePersistent(key, value), [key, value])

    return [value, setValue] as const
}
