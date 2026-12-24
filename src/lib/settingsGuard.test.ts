import { describe, expect, it } from 'vitest'
import {
    between,
    isBoolean,
    isText,
    isTextOrNull,
    keyedTexts,
    oneOf,
    shape,
    wholeNumber,
} from './settingsGuard'
import { DEFAULT_TYPOGRAPHY, FONTS } from './typography'
import { DEFAULT_SCROLLING } from './scrolling'

describe('oneOf', () => {
    const guard = oneOf(['en-US', 'fa-IR'] as const)

    it('keeps a value from the list', () => {
        expect(guard('fa-IR')).toBe('fa-IR')
    })

    it('rejects anything else, including other types', () => {
        expect(guard('de-DE')).toBeUndefined()
        expect(guard('')).toBeUndefined()
        expect(guard(7)).toBeUndefined()
        expect(guard(null)).toBeUndefined()
        expect(guard(undefined)).toBeUndefined()
    })
})

describe('ranges', () => {
    it('keeps a fraction inside the range and rejects the edges', () => {
        const guard = between(0, 1)
        expect(guard(0)).toBe(0)
        expect(guard(0.35)).toBe(0.35)
        expect(guard(1)).toBe(1)
        expect(guard(1.01)).toBeUndefined()
        expect(guard(-0.1)).toBeUndefined()
    })

    it('rejects NaN and infinity, which a hand edit can produce', () => {
        expect(between(0, 1)(NaN)).toBeUndefined()
        expect(between(0, 1)(Infinity)).toBeUndefined()
    })

    it('keeps only whole numbers where a count is expected', () => {
        const guard = wholeNumber(0, 600)
        expect(guard(12)).toBe(12)
        expect(guard(12.5)).toBeUndefined()
        expect(guard('12')).toBeUndefined()
    })
})

describe('simple values', () => {
    it('takes a boolean as it is', () => {
        expect(isBoolean(true)).toBe(true)
        expect(isBoolean(false)).toBe(false)
        expect(isBoolean('true')).toBeUndefined()
        expect(isBoolean(0)).toBeUndefined()
    })

    it('takes text that has something in it', () => {
        expect(isText('فارسی')).toBe('فارسی')
        expect(isText('')).toBeUndefined()
        expect(isText('   ')).toBeUndefined()
    })

    it('keeps null as the choice of the system default microphone', () => {
        expect(isTextOrNull(null)).toBeNull()
        expect(isTextOrNull('mic-1')).toBe('mic-1')
        expect(isTextOrNull(5)).toBeUndefined()
    })
})

describe('shape', () => {
    const guard = shape<typeof DEFAULT_TYPOGRAPHY>({
        font: oneOf(Object.keys(FONTS) as (keyof typeof FONTS)[]),
        weight: oneOf([400, 600, 700] as const),
        lineHeight: between(1, 3),
        width: between(20, 100),
        align: oneOf(['center', 'left'] as const),
    })

    it('keeps a complete object', () => {
        expect(guard(DEFAULT_TYPOGRAPHY)).toEqual(DEFAULT_TYPOGRAPHY)
    })

    it('rejects a missing or wrongly typed field instead of guessing', () => {
        const { weight, ...withoutWeight } = DEFAULT_TYPOGRAPHY
        expect(weight).toBe(400)
        expect(guard(withoutWeight)).toBeUndefined()
        expect(guard({ ...DEFAULT_TYPOGRAPHY, lineHeight: 'wide' })).toBeUndefined()
        expect(guard({ ...DEFAULT_TYPOGRAPHY, font: 'comic' })).toBeUndefined()
    })

    it('drops fields a newer or older build added', () => {
        expect(guard({ ...DEFAULT_TYPOGRAPHY, sparkle: true })).toEqual(DEFAULT_TYPOGRAPHY)
    })

    it('rejects something that is not an object', () => {
        expect(guard(null)).toBeUndefined()
        expect(guard([])).toBeUndefined()
        expect(guard('ahead')).toBeUndefined()
    })
})

describe('keyedTexts', () => {
    const guard = keyedTexts(['toggleWindow', 'nextSlide'])

    it('keeps the keys it knows', () => {
        expect(guard({ toggleWindow: 'CmdOrCtrl+Space' })).toEqual({
            toggleWindow: 'CmdOrCtrl+Space',
        })
    })

    it('drops keys that no longer exist and values that are not text', () => {
        expect(guard({ toggleWindow: 'Ctrl+A', oldAction: 'Ctrl+B', nextSlide: 3 })).toEqual({
            toggleWindow: 'Ctrl+A',
        })
        expect(guard({ nextSlide: '' })).toEqual({})
    })

    it('rejects something that is not an object', () => {
        expect(guard('Ctrl+A')).toBeUndefined()
        expect(guard(null)).toBeUndefined()
    })
})

describe('the scrolling setting', () => {
    const guard = shape<typeof DEFAULT_SCROLLING>({
        mode: oneOf(['fixed', 'ahead'] as const),
        anchor: between(0, 1),
        linesBelow: wholeNumber(0, 20),
    })

    it('keeps the default and the other mode', () => {
        expect(guard(DEFAULT_SCROLLING)).toEqual(DEFAULT_SCROLLING)
        expect(guard({ mode: 'fixed', anchor: 0.4, linesBelow: 0 })).toEqual({
            mode: 'fixed',
            anchor: 0.4,
            linesBelow: 0,
        })
    })

    it('rejects a saved mode this build does not have', () => {
        expect(guard({ ...DEFAULT_SCROLLING, mode: 'smooth' })).toBeUndefined()
    })
})
