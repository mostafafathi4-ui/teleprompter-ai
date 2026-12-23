import { describe, expect, it } from 'vitest'
import { UtteranceBuffer } from './utterance'

describe('UtteranceBuffer', () => {
    it('keeps one growing partial, as the recognizer sends it', () => {
        const buffer = new UtteranceBuffer()
        expect(buffer.feed('good', false)).toEqual(['good'])
        expect(buffer.feed('good morning', false)).toEqual(['good', 'morning'])
        expect(buffer.feed('good morning everyone', false)).toEqual(['good', 'morning', 'everyone'])
    })

    it('does not count a final result twice', () => {
        const buffer = new UtteranceBuffer()
        buffer.feed('good morning everyone', false)
        expect(buffer.feed('good morning everyone', true)).toEqual(['good', 'morning', 'everyone'])
        // The same final event arriving again changes nothing
        expect(buffer.feed('good morning everyone', true)).toEqual(['good', 'morning', 'everyone'])
    })

    it('starts the next utterance after a pause', () => {
        const buffer = new UtteranceBuffer()
        buffer.feed('good morning everyone', true)
        expect(buffer.feed('today i want', false)).toEqual([
            'good',
            'morning',
            'everyone',
            'today',
            'i',
            'want',
        ])
    })

    it('ignores a late partial that is shorter than the one held', () => {
        const buffer = new UtteranceBuffer()
        buffer.feed('good morning everyone today', false)
        expect(buffer.feed('good morning', false)).toEqual(['good', 'morning', 'everyone', 'today'])
    })

    it('keeps a bounded window during a long talk', () => {
        const buffer = new UtteranceBuffer({ maxWords: 4 })
        for (const text of ['one two three', 'four five six', 'seven eight nine'])
            buffer.feed(text, true)
        expect(buffer.feed('ten', false)).toEqual(['seven', 'eight', 'nine', 'ten'])
    })

    it('survives empty reports', () => {
        const buffer = new UtteranceBuffer()
        expect(buffer.feed('', false)).toEqual([])
        expect(buffer.feed('   ', true)).toEqual([])
    })

    it('forgets everything on reset', () => {
        const buffer = new UtteranceBuffer()
        buffer.feed('good morning', false)
        buffer.reset()
        expect(buffer.feed('hello', false)).toEqual(['hello'])
    })
})
