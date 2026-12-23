// Where the speaker is in the script, with candidates and confidence.
//
// This is the engine the app uses. `nextPosition` in matcher.ts stays as the
// simple fallback: if this module ever throws, the caller keeps the confirmed
// position visible on screen and falls back to it.
//
// Two rules decide everything:
//  - the confirmed position only moves on evidence, never on a guess;
//  - a large jump needs more evidence than a small step.

import { similar, weight } from './matcher'

// Every tunable number lives here, so a scenario test can point at one
const ALIGN = {
    // How far ahead of the confirmed position a match is looked for
    lookahead: 25,
    // How far a mistaken jump can be undone
    behind: 20,
    // Trailing spoken words compared against the script
    context: 3,
    // A lone distinctive word may move the position this far
    near: 3,
    // Seconds thought about before committing a jump that is not a step
    jumpMargin: 2,
    // Weight of one matching word in the score
    wordScore: 2,
    // Penalty for moving away from the confirmed position
    distancePenalty: 0.1,
    // Below this, a candidate is not worth showing
    minConfidence: 0.5,
} as const

export { ALIGN }

export type MatchEvent = 'hold' | 'advance' | 'jump' | 'skip' | 'backtrack'

export interface Candidate {
    // Word number in the script that the last spoken word matched
    position: number
    score: number
    // How many trailing spoken words line up there (1..context)
    context: number
}

export interface MatchResult {
    // Where the speaker is now. Equal to the confirmed position on 'hold'.
    position: number
    event: MatchEvent
    // 0..1, from the winning candidate's score
    confidence: number
    // Score gap to the runner-up; small gaps mean an ambiguous place
    margin: number
    candidates: Candidate[]
}

const EMPTY: MatchResult = {
    position: -1,
    event: 'hold',
    confidence: 0,
    margin: 0,
    candidates: [],
}

// How many trailing spoken words line up with the script ending at `i`
function contextAt(script: string[], spoken: string[], i: number): number {
    let found = 1
    for (let j = 1; j < ALIGN.context && j < spoken.length && i - j >= 0; j++) {
        if (!similar(script[i - j], spoken[spoken.length - 1 - j])) break
        found++
    }
    return found
}

function scoreOf(context: number, distance: number): number {
    return context * ALIGN.wordScore - Math.abs(distance) * ALIGN.distancePenalty
}

function candidateAt(script: string[], spoken: string[], i: number, current: number): Candidate {
    const context = contextAt(script, spoken, i)
    return { position: i, score: scoreOf(context, i - current), context }
}

// Keeps the best two, so an ambiguous place can be told from a clear one
function rank(candidates: Candidate[]): Candidate[] {
    return candidates
        .sort((a, b) => b.score - a.score || Math.abs(a.position) - Math.abs(b.position))
        .slice(0, 2)
}

/**
 * The script word the speaker just reached.
 * `script` and `spoken` are normalized words, `current` the confirmed position.
 */
export function align(script: string[], spoken: string[], current: number): MatchResult {
    if (!spoken.length || !script.length) return { ...EMPTY, position: current }
    const last = spoken[spoken.length - 1]
    const lastWeight = weight(last)

    const local: Candidate[] = []
    const from = Math.max(0, current)
    const to = Math.min(from + ALIGN.lookahead, script.length)
    for (let i = from; i < to; i++) {
        if (!similar(script[i], last)) continue
        const candidate = candidateAt(script, spoken, i, current)
        const distance = i - current
        // A lone word may only move the position a few words, and only when it
        // is distinctive: "the" said again must not drag the text a line ahead
        const reliable =
            candidate.context >= 2 || distance <= 2 || (lastWeight >= 4 && distance <= ALIGN.near)
        if (reliable) local.push(candidate)
    }

    const ranked = rank(local)
    const best = ranked[0]
    if (best) {
        const margin = best.score - (ranked[1]?.score ?? 0)
        const distance = best.position - current
        const confident = best.score / (ALIGN.context * ALIGN.wordScore) >= ALIGN.minConfidence
        // A big jump on a thin margin waits for the next words: they will
        // either confirm it or show it was a repeated phrase
        if (
            confident &&
            (distance <= ALIGN.near || best.context >= ALIGN.context || margin >= ALIGN.jumpMargin)
        ) {
            return {
                position: best.position,
                event: distance <= 1 ? 'advance' : 'jump',
                confidence: Math.min(
                    1,
                    confident ? best.score / (ALIGN.context * ALIGN.wordScore) : 0,
                ),
                margin,
                candidates: ranked,
            }
        }
    }

    // Nothing near: the speaker may have skipped a paragraph. Only a run of
    // three words in a row, with no rival place, is enough to follow them.
    if (spoken.length >= ALIGN.context) {
        const wide: Candidate[] = []
        for (let i = 0; i < script.length; i++) {
            if (i >= from && i < to) continue
            if (!similar(script[i], last)) continue
            const candidate = candidateAt(script, spoken, i, current)
            if (candidate.context >= ALIGN.context) wide.push(candidate)
        }
        const wideRanked = rank(wide)
        const wideBest = wideRanked[0]
        if (wideBest && wideBest.score - (wideRanked[1]?.score ?? 0) >= ALIGN.jumpMargin) {
            return {
                position: wideBest.position,
                event: wideBest.position < current ? 'backtrack' : 'skip',
                confidence: Math.min(1, wideBest.score / (ALIGN.context * ALIGN.wordScore)),
                margin: wideBest.score - (wideRanked[1]?.score ?? 0),
                candidates: wideRanked,
            }
        }
    }

    // Behind the confirmed position: only a full run of words brings the text
    // back, so a single repeated word is not mistaken for a retake
    for (let i = current - 1; i >= Math.max(0, current - ALIGN.behind); i--) {
        if (!similar(script[i], last)) continue
        const candidate = candidateAt(script, spoken, i, current)
        if (candidate.context < ALIGN.context) continue
        return {
            position: i,
            event: 'backtrack',
            confidence: 1,
            margin: candidate.score,
            candidates: [candidate],
        }
    }

    return { ...EMPTY, position: current, candidates: ranked }
}
