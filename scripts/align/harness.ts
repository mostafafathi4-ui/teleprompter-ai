// Alignment test harness (level A): the real script matcher, fed with the kind
// of text the recognizer reports. No mock is used in the matcher path; if the
// matcher changes, these scenarios change with it.
//
// Run all scenarios:   pnpm test:align
// Run one scenario:    pnpm test:align -t "retake"
// The report is written to reports/TEST-RESULTS when ALIGN_REPORT=1.

import { splitCards } from '../../src/lib/cards'
import { splitWords } from '../../src/lib/segment'
import { normalize, nextPosition } from '../../src/lib/matcher'
import { align } from '../../src/lib/alignment'

// Which engine drives the scenario: the app's detailed one, or the simple
// matcher kept as its fallback
export type Engine = 'align' | 'classic'

export interface Utterance {
    text: string
    isFinal: boolean
}

export interface Scenario {
    name: string
    // What the scenario proves
    kind: string
    language: string
    script: string
    utterances: Utterance[]
    // Word number in the script the speaker must end on (-1: nothing spoken yet)
    expected: number
}

export interface Step {
    utterance: number
    partial: number
    position: number
}

export interface Result {
    name: string
    kind: string
    language: string
    pass: boolean
    expected: number
    position: number
    scriptWords: number
    // How many times the confirmed position moved backwards
    backwards: number
    // Largest single forward move
    jump: number
    steps: Step[]
}

// Normalized words of the script, exactly as the app builds them: slide cards,
// cue handling and word numbering included
export function scriptWords(script: string, language: string): string[] {
    return splitCards(script, language)
        .flatMap((card) => card.segments.filter((s) => s.word !== -1).map((s) => s.text))
        .map(normalize)
        .filter(Boolean)
}

// Word number of the nth occurrence of a word, for readable expectations
export function wordAt(script: string, language: string, word: string, occurrence = 1): number {
    const target = normalize(word)
    const words = scriptWords(script, language)
    let seen = 0
    for (let i = 0; i < words.length; i++) {
        if (words[i] !== target) continue
        seen++
        if (seen === occurrence) return i
    }
    throw new Error(`"${word}" #${occurrence} is not in the script`)
}

// One transcript update through the chosen engine
function step(engine: Engine, words: string[], spoken: string[], current: number): number {
    if (engine === 'classic') return nextPosition(words, spoken, current)
    return align(words, spoken, current).position
}

// Feeds every utterance the way the app does: each partial grows word by word,
// and a pause starts a new utterance
export function runScenario(scenario: Scenario, engine: Engine = 'align'): Result {
    const words = scriptWords(scenario.script, scenario.language)
    let position = -1
    const steps: Step[] = []
    scenario.utterances.forEach((utterance, index) => {
        const spoken = splitWords(utterance.text, scenario.language).map(normalize).filter(Boolean)
        for (let n = 1; n <= spoken.length; n++) {
            const before = position
            position = step(engine, words, spoken.slice(0, n), before)
            if (position !== before) steps.push({ utterance: index, partial: n, position })
        }
    })
    let backwards = 0
    let jump = 0
    for (let i = 0; i < steps.length; i++) {
        if (i > 0 && steps[i].position < steps[i - 1].position) backwards++
        const move = steps[i].position - (i > 0 ? steps[i - 1].position : -1)
        jump = Math.max(jump, move)
    }
    return {
        name: scenario.name,
        kind: scenario.kind,
        language: scenario.language,
        pass: position === scenario.expected,
        expected: scenario.expected,
        position,
        scriptWords: words.length,
        backwards,
        jump,
        steps,
    }
}
