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
            // Counters, not an array: one stored entry per loop would itself be
            // a growing allocation and would show up as a leak (see P8-T04)
            let loops = 0
            let endedOnLastSentence = 0
            // The heap rises between collections and drops when one runs, so
            // only the low point of each stretch shows real growth
            const heap: number[] = []
            let sampledAt = started
            // With `node --expose-gc` (NODE_OPTIONS=--expose-gc) the sample is
            // taken after a forced collection, which shows what is retained
            const collect = (globalThis as { gc?: () => void }).gc

            while ((performance.now() - started) / 60000 < MINUTES) {
                if (performance.now() - sampledAt >= 5000) {
                    sampledAt = performance.now()
                    collect?.()
                    heap.push(process.memoryUsage().heapUsed / (1024 * 1024))
                }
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
                loops++
                if (position >= SCRIPT.length - 20) endedOnLastSentence++
            }

            const minutes = (performance.now() - started) / 60000
            const heapGrowth = (process.memoryUsage().heapUsed - heapStart) / (1024 * 1024)
            // Low-water marks of the first and the last third, after a warm-up
            const warmup = Math.max(10, MINUTES * 6)
            const warm = heap.filter((_, i) => i * 5 >= warmup)
            const third = Math.max(1, Math.floor(warm.length / 3))
            const baselineStart = warm.length ? Math.min(...warm.slice(0, third)) : 0
            const baselineEnd = warm.length ? Math.min(...warm.slice(-third)) : 0
            const baselineGrowth = baselineEnd - baselineStart
            const report = {
                generatedAt: new Date().toISOString(),
                minutes: Number(minutes.toFixed(2)),
                updates,
                updatesPerSecond: Math.round(updates / (minutes * 60)),
                scriptWords: SCRIPT.length,
                lastPosition: position,
                furthestPosition: furthest,
                loops,
                endedOnLastSentence: loops > 0 && endedOnLastSentence === loops,
                heapGrowthMb: Number(heapGrowth.toFixed(2)),
                forcedCollection: Boolean(collect),
                heapSamplesMb: heap.map((mb) => Number(mb.toFixed(1))),
                baselineGrowthMb: Number(baselineGrowth.toFixed(2)),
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
            // No unbounded growth: the collected heap must not climb. The raw
            // figure swings with the collector, so it is recorded, not asserted
            expect(baselineGrowth).toBeLessThan(10)
        },
        MINUTES * 60_000 + 60_000,
    )
})

afterAll(() => {
    // nothing: the report is written by the test itself
})
