import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { wholeNumber } from '../lib/settingsGuard'

// A small stand-in for the browser storage the app saves settings in. Keys
// are own properties too, because the app lists them with Object.keys.
const store = new Map<string, string>()
const storage: Record<string, unknown> = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
        store.set(key, value)
        storage[key] = value
    },
    removeItem: (key: string) => {
        store.delete(key)
        delete storage[key]
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
        return store.size
    },
}

beforeEach(() => {
    store.clear()
    vi.stubGlobal('localStorage', storage)
})

afterEach(() => vi.unstubAllGlobals())

// The module reads localStorage when called, not when imported
async function persistence() {
    return import('./usePersistentState')
}

describe('loadPersistent', () => {
    it('gives the saved value back', async () => {
        const { loadPersistent } = await persistence()
        localStorage.setItem('vocal-teleprompter:countdownSeconds', '5')
        expect(loadPersistent('countdownSeconds', 3)).toBe(5)
    })

    it('gives the default when nothing is saved', async () => {
        const { loadPersistent } = await persistence()
        expect(loadPersistent('countdownSeconds', 3)).toBe(3)
    })

    it('gives the default and keeps the raw text when the JSON is broken', async () => {
        const { brokenKey, loadPersistent } = await persistence()
        localStorage.setItem('vocal-teleprompter:scrolling', '{"mode":')
        expect(loadPersistent('scrolling', 'ahead')).toBe('ahead')
        expect(localStorage.getItem(brokenKey('scrolling'))).toBe('{"mode":')
    })

    it('gives the default when the value is not what the setting accepts', async () => {
        const { brokenKey, loadPersistent } = await persistence()
        localStorage.setItem('vocal-teleprompter:countdownSeconds', '"three"')
        expect(loadPersistent('countdownSeconds', 3, wholeNumber(0, 60))).toBe(3)
        expect(localStorage.getItem(brokenKey('countdownSeconds'))).toBe('"three"')
    })

    it('keeps a value the setting accepts', async () => {
        const { loadPersistent } = await persistence()
        localStorage.setItem('vocal-teleprompter:countdownSeconds', '7')
        expect(loadPersistent('countdownSeconds', 3, wholeNumber(0, 60))).toBe(7)
    })

    it('does not overwrite the first copy of a broken value', async () => {
        const { brokenKey, loadPersistent } = await persistence()
        localStorage.setItem(brokenKey('countdownSeconds'), '9')
        localStorage.setItem('vocal-teleprompter:countdownSeconds', 'oops')
        expect(loadPersistent('countdownSeconds', 3, wholeNumber(0, 60))).toBe(3)
        expect(localStorage.getItem(brokenKey('countdownSeconds'))).toBe('9')
    })

    it('gives the default when storage cannot be read at all', async () => {
        const { loadPersistent } = await persistence()
        vi.stubGlobal('localStorage', {
            ...storage,
            getItem: () => {
                throw new Error('denied')
            },
        })
        expect(loadPersistent('countdownSeconds', 3)).toBe(3)
    })
})

describe('savePersistent', () => {
    it('writes the value under the app prefix', async () => {
        const { savePersistent } = await persistence()
        savePersistent('fontSize', 22)
        expect(localStorage.getItem('vocal-teleprompter:fontSize')).toBe('22')
    })

    it('keeps working when storage refuses to write', async () => {
        const { savePersistent } = await persistence()
        vi.stubGlobal('localStorage', {
            ...storage,
            setItem: () => {
                throw new Error('full')
            },
        })
        expect(() => savePersistent('fontSize', 22)).not.toThrow()
    })
})

describe('clearPersistentState', () => {
    it('forgets the settings, and the copy of a broken value with them', async () => {
        const { clearPersistentState, brokenKey } = await persistence()
        localStorage.setItem('vocal-teleprompter:fontSize', '22')
        localStorage.setItem(brokenKey('fontSize'), 'broken')
        clearPersistentState()
        expect(localStorage.getItem('vocal-teleprompter:fontSize')).toBeNull()
    })

    it('forgets settings but does not delete the kept broken values', async () => {
        const { clearPersistentState, brokenKey } = await persistence()
        localStorage.setItem('vocal-teleprompter:fontSize', '22')
        localStorage.setItem(brokenKey('scrolling'), '{"mode":')
        clearPersistentState()
        expect(localStorage.getItem(brokenKey('scrolling'))).toBe('{"mode":')
    })
})
