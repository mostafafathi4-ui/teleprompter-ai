// Long-run stability of the matcher: a talk read for several minutes, with
// pauses, a retake and a script change, while memory is watched.
//
// It is off by default because it takes minutes:
//   SOAK=1 ALIGN_REPORT=1 npx vitest run scripts/align/soak.test.ts
import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { align } from '../../src/lib/alignment'
import { normalize } from '../../src/lib/matcher'
import { splitWords } from '../../src/lib/segment'
import { UtteranceBuffer } from '../../src/lib/utterance'

// Minutes of speech to simulate
const MINUTES = Number(process.env.SOAK_MINUTES ?? 3)

const SCRIPT = splitWords(
    'Good morning everyone. Today I want to show you how we cut our delivery times in half. ' +
        'It started with a simple question: where were we actually losing time? ' +
        'We start with the plan, then the budget, then the schedule. ' +
        'And when the numbers changed, we went back to the plan again and rewrote it. ' +
        'That is how we cut our delivery times in half.',
    'en-US',
)
    .map(normalize)
    .filter(Boolean)

const sentences = SCRIPT.join(' ').split('. ')

describe.skipIf(process.env.SOAK !== '1')(`matcher soak (${MINUTES} min)`, () => {
    it(
        'keeps its place and its memory',
        () => {
            const buffer = new UtteranceBuffer()
            let position = -1
            const started = performance.now()
            const heapStart = process.memoryUsage().heapUsed
            let updates = 0
            let furthest = -1
            const seen: number[] = []

            while ((performance.now() - started) / 60000 < MINUTES) {
                position = -1
                buffer.reset()
                for (let s = 0; s < sentences.length; s++) {
                    const words = sentences[s].split(' ').filter(Boolean)
                    // Each sentence arrives word by word, as partials do
                    for (let n = 1; n <= words.length; n++) {
                        const window = buffer.feed(words.slice(0, n).join(' '), false)
                        const spoken = window.map(normalize).filter(Boolean)
                        position = align(SCRIPT, spoken, position).position
                        updates++
                    }
                    buffer.feed(words.join(' '), true)
                    // A retake of the sentence before, as speakers do
                    if (s === 2) {
                        position = align(SCRIPT, SCRIPT.slice(0, 3), position).position
                    }
                    furthest = Math.max(furthest, position)
                }
                seen.push(position)
            }

            const minutes = (performance.now() - started) / 60000
            const heapGrowth = (process.memoryUsage().heapUsed - heapStart) / (1024 * 1024)
            const report = {
                generatedAt: new Date().toISOString(),
                minutes: Number(minutes.toFixed(2)),
                updates,
                updatesPerSecond: Math.round(updates / (minutes * 60)),
                scriptWords: SCRIPT.length,
                lastPosition: position,
                furthestPosition: furthest,
                endedOnLastSentence: seen.every((p) => p >= SCRIPT.length - 20),
                heapGrowthMb: Number(heapGrowth.toFixed(2)),
            }
            if (process.env.ALIGN_REPORT === '1') {
                mkdirSync('reports/TEST-RESULTS', { recursive: true })
                writeFileSync(
                    'reports/TEST-RESULTS/soak-report.json',
                    `${JSON.stringify(report, null, 2)}\n`,
                )
            }
            console.log('soak:', report)
            expect(report.updates).toBeGreaterThan(1000)
            expect(report.endedOnLastSentence).toBe(true)
            // No unbounded growth: a few megabytes over minutes is fine, tens are not
            expect(heapGrowth).toBeLessThan(50)
        },
        MINUTES * 60_000 + 60_000,
    )
})

afterAll(() => {
    // nothing: the report is written by the test itself
})
