import { normalize } from './matcher'
import { splitWords } from './segment'
import { UtteranceBuffer } from './utterance'

// The words of the utterance in progress, ready for the matcher. It also holds
// the language they were heard in: text heard in one language must never be
// glued to the first words of another, so changing the language starts a new
// utterance.
export class UtteranceFeed {
    private buffer = new UtteranceBuffer()
    private language: string

    constructor(language: string) {
        this.language = language
    }

    /** Follows the current language, dropping a half-heard utterance when it changes */
    setLanguage(language: string) {
        if (language === this.language) return
        this.language = language
        this.buffer.reset()
    }

    /** Forgets what was heard so far: a pause, a manual move or a restart */
    reset() {
        this.buffer.reset()
    }

    /** Normalized words of the utterance now in progress */
    feed(text: string, isFinal: boolean): string[] {
        const window = this.buffer.feed(text, isFinal)
        return splitWords(window.join(' '), this.language).map(normalize).filter(Boolean)
    }
}
