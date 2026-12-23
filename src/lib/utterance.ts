// The words the recognizer is saying right now.
//
// Vosk reports one growing partial result per utterance and a final result
// when it closes it. The matcher needs the recent words in order, with no
// utterance counted twice and no unbounded growth during a long talk.

export interface UtteranceOptions {
    // Words kept for matching; longer history is not needed
    maxWords?: number
}

export class UtteranceBuffer {
    private readonly maxWords: number
    private finals: string[] = []
    private partial = ''

    constructor(options: UtteranceOptions = {}) {
        this.maxWords = options.maxWords ?? 12
    }

    /** Adds one report and returns the recent spoken window, trimmed. */
    feed(text: string, isFinal: boolean): string[] {
        const words = text.trim().split(/\s+/).filter(Boolean)
        if (isFinal) {
            // A final result repeats what the last partial already said, and a
            // duplicated event must not count the utterance twice
            if (words.length && words.join(' ') !== this.finals[this.finals.length - 1]) {
                this.finals.push(words.join(' '))
            }
            this.partial = ''
        } else if (words.length) {
            // A late, shorter partial for the same utterance must not move the
            // speaker back to where they were two words ago
            if (!this.stale(words.join(' '))) this.partial = words.join(' ')
        }
        const all = [...this.finals, this.partial].join(' ').trim().split(/\s+/).filter(Boolean)
        return all.slice(-this.maxWords)
    }

    /** True when a partial is older than the one already held. */
    private stale(text: string): boolean {
        if (!this.partial) return false
        return this.partial.startsWith(text) && this.partial !== text
    }

    reset() {
        this.finals = []
        this.partial = ''
    }
}
