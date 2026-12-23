import { describe, expect, it } from 'vitest'
import { ALIGN, align } from './alignment'
import { normalize } from './matcher'

const words = (text: string) => text.split(/\s+/).map(normalize).filter(Boolean)

// Feeds one utterance word by word, as partial results arrive
function speak(script: string[], text: string, from = -1) {
    let position = from
    let result = align(script, [], from)
    const events: string[] = []
    for (let n = 1; n <= words(text).length; n++) {
        result = align(script, words(text).slice(0, n), position)
        if (result.position !== position) events.push(result.event)
        position = result.position
    }
    return { position, event: events[events.length - 1] ?? 'hold', events, result }
}

const SCRIPT = words(
    'Good morning everyone. Today I want to show you how we cut our delivery times in half. ' +
        'It started with a simple question where were we actually losing time. ' +
        'We start with the plan then the budget then the schedule. ' +
        'And when the numbers changed we went back to the plan again and rewrote it. ' +
        'That is how we cut our delivery times in half.',
)

describe('align', () => {
    it('reports where the speaker is and how sure it is', () => {
        const { position, event, result } = speak(SCRIPT, 'good morning everyone')
        expect(position).toBe(2)
        expect(event).toBe('advance')
        expect(result.confidence).toBeGreaterThan(0.5)
        expect(result.candidates.length).toBeGreaterThan(0)
    })

    it('follows a jump of several words when the words before it line up', () => {
        const { position, events } = speak(SCRIPT, 'how we cut our delivery', 2)
        expect(position).toBe(SCRIPT.indexOf('delivery'))
        expect(events).toContain('jump')
    })

    it('holds the confirmed position on one weak word', () => {
        const { position, event } = speak(SCRIPT, 'delivery', 2)
        expect(position).toBe(2)
        expect(event).toBe('hold')
    })

    it('follows a paragraph skip on three words in a row', () => {
        // The speaker jumps from word 5 to "the numbers changed" 30 words on
        const target = SCRIPT.indexOf('numbers')
        expect(target).toBeGreaterThan(5 + ALIGN.lookahead)
        const { position, events } = speak(SCRIPT, 'when the numbers changed', 5)
        expect(position).toBe(target + 1)
        expect(events).toContain('skip')
    })

    it('does not run past a repeated phrase on two words', () => {
        const script = words('we plan the launch. later we plan the launch again in detail.')
        const at = script.indexOf('launch')
        // "we plan the" also occurs later; whichever place it lands on, two
        // words in a row must not carry it beyond the phrase itself
        const { position } = speak(script, 'we plan the', at)
        expect(script[position]).toBe('the')
        expect(position).toBeLessThanOrEqual(script.lastIndexOf('the'))
        // One word alone never leaves the current place
        expect(align(script, words('detail'), 0).position).toBe(0)
    })

    it('recovers after a few ad-lib words inside a sentence', () => {
        const { position } = speak(SCRIPT, 'today and this is important i want to show you')
        expect(SCRIPT[position]).toBe('you')
    })

    it('comes back on a retake of the sentence before', () => {
        let position = 30
        const seen: number[] = [position]
        for (let n = 1; n <= 4; n++) {
            position = align(
                SCRIPT,
                words('good morning everyone today').slice(0, n),
                position,
            ).position
            seen.push(position)
        }
        expect(position).toBe(3)
        expect(Math.min(...seen)).toBe(2)
    })

    it('keeps the nearest place when a word appears twice', () => {
        const script = words('plan one two three plan four five six')
        expect(align(script, words('plan'), 0).position).toBe(0)
        expect(align(script, words('plan'), 5).position).toBe(5)
    })

    it('never moves on silence', () => {
        const result = align(SCRIPT, [], 7)
        expect(result.position).toBe(7)
        expect(result.event).toBe('hold')
    })

    it('never moves past the last word', () => {
        const last = SCRIPT.length - 1
        const result = align(SCRIPT, words('delivery times in half'), last - 4)
        expect(result.position).toBeLessThanOrEqual(last)
        expect(align(SCRIPT, words('half'), last).position).toBe(last)
    })
})
