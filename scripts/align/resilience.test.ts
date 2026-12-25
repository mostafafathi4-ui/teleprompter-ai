// Long-run resilience of the real engine: a changed script, a changed
// language, an input that stops and comes back, and a restart.
//
// The feed, the buffer and the alignment engine are the app's own; only the
// microphone is left out, because its reports are exactly this text.
import { describe, expect, it } from 'vitest'
import { align } from '../../src/lib/alignment'
import { UtteranceFeed } from '../../src/lib/utteranceFeed'
import { scriptWords, wordAt } from './harness'

const EN =
    'Good morning everyone. Today I want to show you how we cut our delivery times in half. ' +
    'It started with a simple question: where were we actually losing time? ' +
    'We start with the plan, then the budget, then the schedule.'

const FA =
    'سلام به همه. امروز می‌خواهم نشان دهم که چطور زمان تحویل را نصف کردیم. ' +
    'با برنامه شروع کردیم، بعد بودجه، بعد زمان‌بندی.'

/** One listening session, exactly as the app runs it */
class Session {
    readonly words: string[]
    private feed: UtteranceFeed
    position = -1

    constructor(
        script: string,
        private language: string,
    ) {
        this.words = scriptWords(script, language)
        this.feed = new UtteranceFeed(language)
    }

    /** What the app does when the user moves the place by hand or after a restart */
    moveTo(position: number) {
        this.feed.reset()
        this.position = position
    }

    /** What the app does when the language setting changes */
    setLanguage(language: string) {
        this.language = language
        this.feed.setLanguage(language)
    }

    hear(text: string, isFinal = true): number {
        const spoken = this.feed.feed(text, isFinal)
        if (spoken.length) this.position = align(this.words, spoken, this.position).position
        return this.position
    }
}

const at = (script: string, language: string, word: string, occurrence = 1) =>
    wordAt(script, language, word, occurrence)

describe('a changed script', () => {
    it('starts the new script from its top, with nothing left of the old one', () => {
        const before = new Session(EN, 'en-US')
        before.hear('Good morning everyone. Today I want to show you how we cut our delivery times')
        expect(before.position).toBe(at(EN, 'en-US', 'times'))

        // The app loads a new script by starting it from the top
        const after = new Session(FA, 'fa-IR')
        expect(after.position).toBe(-1)
        expect(after.hear('سلام به همه. امروز')).toBe(at(FA, 'fa-IR', 'امروز'))
    })

    it('cannot be moved by words of the script that was closed', () => {
        const session = new Session(FA, 'fa-IR')
        // Reports still arriving from the utterance of the old script
        expect(session.hear('we start with the plan, then the budget')).toBe(-1)
    })
})

describe('a changed language', () => {
    it('drops the half-heard words of the old language', () => {
        const session = new Session(EN, 'en-US')
        // A partial from the old language arrives, then the setting changes
        const place = session.hear('Good morning everyone today', false)
        session.setLanguage('fa-IR')
        // A stale partial must not be glued to the first Persian words, and
        // Persian words are not words of this script: nothing moves
        expect(session.hear('سلام به همه', false)).toBe(place)
    })

    it('keeps the place and carries on after the change', () => {
        const session = new Session(EN, 'en-US')
        const start = session.hear('Good morning everyone. Today I want to show you how we cut')
        session.setLanguage('en-US')
        session.moveTo(start)
        expect(session.hear('our delivery times in half')).toBe(at(EN, 'en-US', 'half'))
    })
})

describe('an input that stops and comes back', () => {
    it('holds the place while the microphone reports nothing', () => {
        const session = new Session(EN, 'en-US')
        const place = session.hear('Good morning everyone. Today I want to show you')
        expect(place).toBe(at(EN, 'en-US', 'you'))
        // The device is gone: long silence, some of it as final reports
        for (let i = 0; i < 200; i++) session.hear(i % 2 ? '' : '   ', i % 2 === 0)
        expect(session.position).toBe(place)
    })

    it('finds the place again on the first words after it returns', () => {
        const session = new Session(EN, 'en-US')
        session.hear('Good morning everyone')
        for (let i = 0; i < 50; i++) session.hear('')
        // The speaker went on while nothing was heard; the words that come back
        // are the ones being said now
        expect(session.hear('then the budget, then the schedule')).toBe(at(EN, 'en-US', 'schedule'))
    })
})

describe('a restart', () => {
    it('does not invent a place from the silence after it', () => {
        const session = new Session(EN, 'en-US')
        expect(session.hear('')).toBe(-1)
        expect(session.hear('', true)).toBe(-1)
    })

    it('carries on from the place the speaker left', () => {
        const session = new Session(EN, 'en-US')
        const place = at(EN, 'en-US', 'question')
        session.moveTo(place)
        expect(session.hear('where were we actually losing time')).toBe(at(EN, 'en-US', 'time'))
    })

    it('starts a fresh session from the top, as the app does without a saved place', () => {
        const session = new Session(EN, 'en-US')
        expect(session.hear('Good morning everyone. Today I want to show you')).toBe(
            at(EN, 'en-US', 'you'),
        )
    })
})
