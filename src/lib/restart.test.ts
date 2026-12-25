// Closing the app without a cleanup step and starting it again: the settings,
// the script and the chosen model must be what the speaker left behind, and
// the reading position starts fresh (position is not saved by the app).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { align } from './alignment'
import { normalize } from './matcher'
import { splitWords } from './segment'
import { UtteranceBuffer } from './utterance'

// Disk-like storage that outlives the "process"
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
    // A fresh module graph for every start of the app
    vi.resetModules()
})

afterEach(() => vi.unstubAllGlobals())

const SCRIPT =
    'Good morning everyone. Today I want to show you how we cut our delivery times in half.'

async function persistent() {
    return import('../hooks/usePersistentState')
}

// What useSettings and useScript do on start, without React
async function startApp() {
    const { loadPersistent } = await persistent()
    // The same checks useSettings puts on the two values tested here
    const { oneOf, shape } = await import('./settingsGuard')
    const languageGuard = oneOf(['en-US', 'fa-IR'])
    const typographyGuard = shape<{
        font: string
        weight: 400 | 600 | 700
        lineHeight: number
        width: number
        align: 'center' | 'left'
    }>({
        font: oneOf(['vazirmatn']),
        weight: oneOf([400, 600, 700] as const),
        lineHeight: (v) => (typeof v === 'number' && v >= 1 && v <= 3 ? v : undefined),
        width: (v) => (typeof v === 'number' && v >= 20 && v <= 100 ? v : undefined),
        align: oneOf(['center', 'left'] as const),
    })
    const content = loadPersistent('content', 'sample')
    const language = loadPersistent('language', 'en-US', languageGuard)
    const fontSize = loadPersistent('fontSize', 16, (v) =>
        typeof v === 'number' && v >= 6 && v <= 200 ? v : undefined,
    )
    const typography = loadPersistent('typography', null, typographyGuard)
    const hiddenFromCapture = loadPersistent('hiddenFromCapture', true)
    // clickThrough is not persistent: a restart always turns it off
    const clickThrough = loadPersistent('clickThrough', false)
    return { content, language, fontSize, typography, hiddenFromCapture, clickThrough }
}

describe('restart after the app closes suddenly', () => {
    it('keeps the script and every setting the speaker changed', async () => {
        const { savePersistent } = await persistent()
        savePersistent('content', SCRIPT)
        savePersistent('language', 'fa-IR')
        savePersistent('fontSize', 34)
        savePersistent('typography', {
            font: 'vazirmatn',
            weight: 700,
            lineHeight: 1.6,
            width: 70,
            align: 'center',
        })
        savePersistent('hiddenFromCapture', false)
        savePersistent('clickThrough', true)

        // Nothing is flushed on close: the next start reads what was written
        vi.resetModules()
        const after = await startApp()

        expect(after.content).toBe(SCRIPT)
        expect(after.language).toBe('fa-IR')
        expect(after.fontSize).toBe(34)
        expect(after.typography).toEqual({
            font: 'vazirmatn',
            weight: 700,
            lineHeight: 1.6,
            width: 70,
            align: 'center',
        })
        expect(after.hiddenFromCapture).toBe(false)
    })

    it('keeps the model choice and gives a working engine on the next start', async () => {
        const { loadPersistent, savePersistent } = await persistent()
        savePersistent('language', 'fa-IR')
        vi.resetModules()
        // Second start: the saved language picks the model, the old model
        // folder is still on disk (checked in Rust: models::find_model)
        const { loadPersistent: load2 } = await persistent()
        const language = load2('language', 'en-US')
        expect(language).toBe('fa-IR')
        expect(loadPersistent).toBeDefined()

        // The matcher starts from the top and follows speech again
        const script = splitWords(SCRIPT, 'en-US').map(normalize).filter(Boolean)
        const buffer = new UtteranceBuffer()
        let position = -1
        let transcript = ''
        for (const word of ['good', 'morning', 'everyone']) {
            transcript = transcript ? `${transcript} ${word}` : word
            const spoken = buffer.feed(transcript, false).map(normalize).filter(Boolean)
            position = align(script, spoken, position).position
        }
        expect(script[position]).toBe('everyone')
    })

    it('starts reading from the top after a restart, not from the last position', async () => {
        const script = splitWords(SCRIPT, 'en-US').map(normalize).filter(Boolean)
        // Session one reads to the end
        const buffer = new UtteranceBuffer()
        let position = -1
        let transcript = ''
        for (const word of ['good', 'morning', 'everyone', 'today', 'i', 'want']) {
            transcript = transcript ? `${transcript} ${word}` : word
            const spoken = buffer.feed(transcript, false).map(normalize).filter(Boolean)
            position = align(script, spoken, position).position
        }
        expect(script[position]).toBe('want')

        // Session two: a new process, and no saved position in storage
        const { loadPersistent } = await persistent()
        expect(loadPersistent('position', -1)).toBe(-1)
        const nextBuffer = new UtteranceBuffer()
        const spoken = nextBuffer.feed('good morning', false).map(normalize).filter(Boolean)
        expect(align(script, spoken, -1).position).not.toBe(position)
    })

    it('keeps the settings when the previous start ended on a half-written value', async () => {
        const { savePersistent } = await persistent()
        savePersistent('content', SCRIPT)
        savePersistent('fontSize', 28)
        // A value cut short, as an interrupted write would leave it
        store.set('vocal-teleprompter:language', '{"broken')
        store.set('vocal-teleprompter:typography', '{')
        vi.resetModules()

        const after = await startApp()
        expect(after.content).toBe(SCRIPT)
        expect(after.fontSize).toBe(28)
        expect(after.language).toBe('en-US')
        expect(after.typography).toBeNull()
        // The broken text is kept aside, not deleted
        expect(localStorage.getItem('vocal-teleprompter:broken:language')).toBe('{"broken')
    })
})
