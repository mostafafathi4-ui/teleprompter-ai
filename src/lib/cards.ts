import { segmentText, type Segment } from './segment'

export interface CardSegment extends Segment {
    // Where the segment starts in the full script text, to place the caret there
    offset: number
    // A stage direction in square brackets: shown, but never read aloud
    cue?: boolean
}

export interface Card {
    segments: CardSegment[]
    // Index of the card's first word in the whole script
    firstWord: number
    wordCount: number
}

// A line holding only three or more dashes starts a new card (one per slide)
const SEPARATOR = /^[ \t]*-{3,}[ \t]*$/gm

// Stage directions: [smile], [pause 2s]. The speaker sees them, the recognizer
// never hears them, so they must not take part in matching
const CUE = /\[[^\]\n]*\]/g

function cueRanges(text: string): [number, number][] {
    return Array.from(
        text.matchAll(CUE),
        (m) => [m.index, m.index + m[0].length] as [number, number],
    )
}

function insideCue(ranges: [number, number][], at: number): boolean {
    return ranges.some(([start, end]) => at >= start && at < end)
}

export function splitCards(text: string, language: string): Card[] {
    // Slice the text into parts around the separator lines, keeping positions
    const parts: { start: number; text: string }[] = []
    let last = 0
    for (const match of text.matchAll(SEPARATOR)) {
        parts.push({ start: last, text: text.slice(last, match.index) })
        last = match.index + match[0].length
    }
    parts.push({ start: last, text: text.slice(last) })

    const cards: Card[] = []
    let firstWord = 0
    for (const part of parts) {
        const leading = part.text.match(/^\s*\n/)?.[0].length ?? 0
        const body = part.text.slice(leading).replace(/\n\s*$/, '')
        if (!body.trim() && cards.length > 0) continue
        let count = 0
        let offset = part.start + leading
        const cues = cueRanges(body)
        const segments = segmentText(body, language).map((s) => {
            // Words of a cue keep their text and place, but no word number, so
            // the matcher and the highlight never count them
            const cue = s.word !== -1 && insideCue(cues, offset - part.start - leading)
            const segment: CardSegment = {
                ...s,
                word: s.word === -1 || cue ? -1 : firstWord + count++,
                offset,
                ...(cue ? { cue: true } : {}),
            }
            offset += s.text.length
            return segment
        })
        cards.push({ segments, firstWord, wordCount: count })
        firstWord += count
    }
    return cards
}

// The card holding the next word to be read, so a card counts as done as soon
// as its last word has been spoken
export function currentCardIndex(cards: Card[], currentWord: number): number {
    const next = currentWord + 1
    let index = 0
    for (let i = 0; i < cards.length; i++) {
        if (cards[i].wordCount > 0 && cards[i].firstWord <= next) index = i
    }
    return index
}
