import { describe, expect, it } from 'vitest'
import { normalize } from './matcher'
import { splitWords } from './segment'

// Persian text handling: the script keeps the letters the writer typed, the
// matcher compares a normalized copy of them
describe('Persian normalization', () => {
    it('strips the harakat (short vowel marks) the recognizer never writes', () => {
        expect(normalize('كِتَاب')).toBe(normalize('کتاب'))
        expect(normalize('مُعَلِّم')).toBe(normalize('معلم'))
    })

    it('strips tatweel, the letter stretcher', () => {
        expect(normalize('کتـــاب')).toBe(normalize('کتاب'))
    })

    it('reads the alif with madda or hamza as a plain alif', () => {
        // NFD splits the mark off, so آ, أ and إ compare as ا
        expect(normalize('آب')).toBe(normalize('اب'))
        expect(normalize('أحمد')).toBe(normalize('احمد'))
        expect(normalize('إيران')).toBe(normalize('ایران'))
    })

    it('reads the Arabic and Persian forms of the same letter as one', () => {
        expect(normalize('ي')).toBe(normalize('ی'))
        expect(normalize('ك')).toBe(normalize('ک'))
    })

    it('drops the punctuation the recognizer does not report', () => {
        expect(normalize('وقت؟')).toBe(normalize('وقت'))
        expect(normalize('«برنامه»')).toBe(normalize('برنامه'))
        expect(normalize('زمان‌بندی!')).toBe(normalize('زمانبندی'))
    })

    it('reads Persian, Arabic and Latin digits as the same numbers', () => {
        expect(normalize('۱۴۰۴')).toBe('1404')
        expect(normalize('١٤٠٤')).toBe('1404')
    })
})

describe('Persian word splitting', () => {
    it('splits at the zero-width non-joiner, the way the recognizer hears it', () => {
        expect(splitWords('می‌خواهم', 'fa-IR')).toEqual(['می', 'خواهم'])
        expect(splitWords('می خواهم', 'fa-IR')).toEqual(['می', 'خواهم'])
    })

    it('keeps the letters of the original text outside the matcher', () => {
        // The on-screen text is untouched; only the word list is split
        const text = 'می‌خواهم'
        expect(splitWords(text, 'fa-IR').join(' ')).not.toBe(text)
        expect(text).toBe('می‌خواهم')
    })

    it('splits a mixed Persian and English line', () => {
        expect(splitWords('امروز درباره‌ی API حرف می‌زنیم', 'fa-IR')).toEqual([
            'امروز',
            'درباره',
            'ی',
            'API',
            'حرف',
            'می',
            'زنیم',
        ])
    })
})
