// Settings are plain JSON in browser storage, written by this app. A value
// left by an older build, edited by hand or half written by a crash can still
// be there at the next start, so each one is checked before use. A value the
// check rejects falls back to the default, and the raw text is kept aside
// (see usePersistentState) so nothing the user set is lost without a trace.

// Returns the value as this setting may hold it, or undefined if it may not
export type Guard<T> = (value: unknown) => T | undefined

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

// One of a fixed set of values, such as a language or a mode name
export function oneOf<T extends string | number>(allowed: readonly T[]): Guard<T> {
    return (value) =>
        typeof value === 'string' || typeof value === 'number'
            ? (allowed.find((a) => a === value) ?? undefined)
            : undefined
}

// A number in a range the controls can show, fractions included
export function between(min: number, max: number): Guard<number> {
    return (value) =>
        typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
            ? value
            : undefined
}

// A whole number in a range, such as a count of minutes or seconds
export function wholeNumber(min: number, max: number): Guard<number> {
    return (value) => {
        const number = between(min, max)(value)
        return number !== undefined && Number.isInteger(number) ? number : undefined
    }
}

export const isBoolean: Guard<boolean> = (value) => (typeof value === 'boolean' ? value : undefined)

export const isText: Guard<string> = (value) =>
    typeof value === 'string' && value.trim() !== '' ? value : undefined

// Text, or null for "the system default"
export const isTextOrNull: Guard<string | null> = (value) => (value === null ? null : isText(value))

// An object with exactly these fields, each checked by its own guard; extra
// fields from an older build are dropped, a missing or wrong field rejects
export function shape<T extends object>(fields: {
    [K in keyof T]-?: Guard<T[K]>
}): Guard<T> {
    const keys = Object.keys(fields) as (keyof T)[]
    return (value) => {
        if (!isPlainObject(value)) return undefined
        const out: Partial<T> = {}
        for (const key of keys) {
            const field = fields[key] as Guard<unknown>
            const checked = field(value[key as string])
            if (checked === undefined) return undefined
            out[key] = checked as T[keyof T]
        }
        return out as T
    }
}

// A record that only holds the keys given, each mapped to text; shortcuts
// rebound in an older build that no longer exists are dropped, not rejected
export function keyedTexts(keys: readonly string[]): Guard<Record<string, string>> {
    return (value) => {
        if (!isPlainObject(value)) return undefined
        const out: Record<string, string> = {}
        for (const [key, text] of Object.entries(value)) {
            if (keys.includes(key) && isText(text) !== undefined) out[key] = text as string
        }
        return out
    }
}
