import { describe, expect, it } from 'vitest'
import { splitCards } from './cards'

const words = (script: string, language = 'en-US') =>
    splitCards(script, language)
        .flatMap((c) => c.segments.filter((s) => s.word !== -1).map((s) => s.text))
        .join('|')

describe('stage directions in square brackets', () => {
    it('shows the cue but keeps it out of the words to match', () => {
        expect(words('Good morning [smile] everyone')).toBe('Good|morning|everyone')
    })

    it('ignores a whole cue sentence with numbers and punctuation', () => {
        expect(words('[pause 2 s] We start. [look at the camera]')).toBe('We|start')
    })

    it('keeps every character in place, cue included', () => {
        const script = 'Hello [wave] world'
        for (const card of splitCards(script, 'en-US')) {
            for (const segment of card.segments) {
                expect(script.slice(segment.offset, segment.offset + segment.text.length)).toBe(
                    segment.text,
                )
            }
        }
    })

    it('marks the cue segments so the text can look different', () => {
        const cues = splitCards('Hello [wave] world', 'en-US')
            .flatMap((c) => c.segments)
            .filter((s) => s.cue)
            .map((s) => s.text.trim())
        // The brackets are punctuation segments, so only the word of the cue is marked
        expect(cues).toEqual(['wave'])
    })

    it('counts only the spoken words of a card', () => {
        const [card] = splitCards('One [cue] two three', 'en-US')
        expect(card.wordCount).toBe(3)
        expect(card.segments.filter((s) => s.word !== -1).map((s) => s.word)).toEqual([0, 1, 2])
    })

    it('leaves parentheses and quotes as text, since they are often read out', () => {
        expect(words('The plan (finally) works')).toBe('The|plan|finally|works')
    })

    it('keeps Persian words together across a cue', () => {
        expect(words('سلام [لبخند] به همه', 'fa-IR')).toBe('سلام|به|همه')
    })
})
