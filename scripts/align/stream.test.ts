// The transcript stream, the way the app meets it: partial results that grow,
// finals that repeat, a late partial after a final, and a long pause.
//
// Uses the real buffer and the real engine; only the recognizer is replaced by
// the text it would report.
import { describe, expect, it } from 'vitest'
import { UtteranceBuffer } from '../../src/lib/utterance'
import { align } from '../../src/lib/alignment'
import { normalize } from '../../src/lib/matcher'
import { splitWords } from '../../src/lib/segment'

const SCRIPT = splitWords(
    'Good morning everyone. Today I want to show you how we cut our delivery times in half.',
    'en-US',
)
    .map(normalize)
    .filter(Boolean)

function feed(reports: [string, boolean][], from = -1) {
    const buffer = new UtteranceBuffer()
    let position = from
    for (const [text, isFinal] of reports) {
        const window = buffer.feed(text, isFinal)
        const spoken = splitWords(window.join(' '), 'en-US').map(normalize).filter(Boolean)
        if (spoken.length) position = align(SCRIPT, spoken, position).position
    }
    return position
}

const at = (word: string) => SCRIPT.indexOf(word)

describe('transcript stream', () => {
    it('counts one utterance once, however many finals repeat it', () => {
        const once = feed([['good morning everyone', true]])
        const thrice = feed([
            ['good morning everyone', true],
            ['good morning everyone', true],
            ['good morning everyone', true],
        ])
        expect(once).toBe(at('everyone'))
        expect(thrice).toBe(once)
    })

    it('is not moved by a late, shorter partial', () => {
        const position = feed([
            ['good morning everyone', false],
            ['good morning', false],
            ['good morning everyone today', false],
        ])
        expect(position).toBe(at('today'))
    })

    it('holds the confirmed place through a long pause', () => {
        const position = feed([
            ['good morning everyone today', true],
            ['', true],
            ['', false],
            ['', true],
        ])
        expect(position).toBe(at('today'))
    })

    it('carries on from the same place after the pause', () => {
        const position = feed([
            ['good morning everyone today', true],
            ['', true],
            ['i want to show you', true],
        ])
        expect(position).toBe(at('you'))
    })

    it('does not lose the place on a jumble of partial and final events', () => {
        const position = feed([
            ['good morning', false],
            ['good morning everyone', true],
            ['today', false],
            ['today i want', true],
            ['to show you', false],
            ['to show you how', true],
            ['we cut our delivery', false],
            ['we cut our delivery times', true],
            ['in half', true],
        ])
        expect(position).toBe(at('half'))
    })
})
