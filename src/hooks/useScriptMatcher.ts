import { useState, useCallback, useRef, useMemo } from 'react'
import { splitWords } from '../lib/segment'
import { nextPosition, normalize } from '../lib/matcher'
import { align, type MatchEvent } from '../lib/alignment'
import { UtteranceBuffer } from '../lib/utterance'

// Counters for the debug panel: they never hold the words themselves
export interface MatchStats {
    advances: number
    jumps: number
    skips: number
    backtracks: number
    holds: number
    fallbacks: number
}

export function useScriptMatcher(scriptWords: string[], language: string) {
    const [currentWordIndex, setCurrentWordIndex] = useState(-1)
    // Whether the current word was reached by voice, or placed by hand
    // (click, arrows, slide buttons) as the spot to continue from
    const [heard, setHeard] = useState(false)
    const currentRef = useRef(-1)
    const bufferRef = useRef(new UtteranceBuffer())
    const stats = useRef<MatchStats>({
        advances: 0,
        jumps: 0,
        skips: 0,
        backtracks: 0,
        holds: 0,
        fallbacks: 0,
    })
    const normalizedScript = useMemo(() => scriptWords.map(normalize), [scriptWords])

    const moveTo = useCallback((index: number, byVoice: boolean) => {
        currentRef.current = index
        setCurrentWordIndex(index)
        setHeard(byVoice)
    }, [])

    const processTranscript = useCallback(
        (transcript: string, isFinal = false) => {
            const current = currentRef.current
            const window = bufferRef.current.feed(transcript, isFinal)
            const spoken = splitWords(window.join(' '), language).map(normalize).filter(Boolean)
            if (!spoken.length) return
            let result: { position: number; event: MatchEvent }
            try {
                result = align(normalizedScript, spoken, current)
            } catch (error) {
                // The confirmed position must stay usable even if the detailed
                // engine fails: the simple matcher takes this one update
                stats.current.fallbacks++
                console.warn('Alignment failed, using the simple matcher:', error)
                result = {
                    position: nextPosition(normalizedScript, spoken, current),
                    event: 'hold',
                }
            }
            if (result.position !== current) {
                moveTo(result.position, true)
                if (result.event === 'advance') stats.current.advances++
                else if (result.event === 'skip') stats.current.skips++
                else if (result.event === 'backtrack') stats.current.backtracks++
                else stats.current.jumps++
            } else {
                stats.current.holds++
            }
        },
        [normalizedScript, language, moveTo],
    )

    const reset = useCallback(() => {
        bufferRef.current.reset()
        moveTo(-1, false)
    }, [moveTo])

    // Manual repositioning; matching resumes from the chosen word
    const jumpTo = useCallback(
        (index: number) => {
            bufferRef.current.reset()
            moveTo(Math.max(-1, Math.min(index, scriptWords.length - 1)), false)
        },
        [moveTo, scriptWords.length],
    )

    return { currentWordIndex, heard, processTranscript, reset, jumpTo, stats: stats.current }
}
