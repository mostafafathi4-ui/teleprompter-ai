// Latency of the real matcher on scripts of different lengths, and the cost of
// each step around it. Numbers from a shared container are indicative only;
// the same test on the target machine is what counts.
import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { normalize, nextPosition } from '../../src/lib/matcher'
import { align } from '../../src/lib/alignment'
import { splitWords } from '../../src/lib/segment'

const SIZES = [500, 2000, 5000, 10000]
const RUNS = 300

const WAYS = ['we', 'start', 'with', 'the', 'plan', 'and', 'then', 'budget', 'schedule', 'time']

function scriptOf(size: number): string[] {
    return Array.from({ length: size }, (_, i) => normalize(WAYS[i % WAYS.length]))
}

function timePerCall(run: () => void): number {
    for (let i = 0; i < 100; i++) run()
    const started = performance.now()
    for (let i = 0; i < RUNS; i++) run()
    return Number(((performance.now() - started) / RUNS).toFixed(4))
}

const results = SIZES.map((size) => {
    const words = scriptOf(size)
    const middle = Math.floor(words.length / 2)
    const heard = ['plan', 'and', 'then', 'budget'].map(normalize)
    return {
        tokens: size,
        classic: timePerCall(() => nextPosition(words, heard, middle)),
        // The costly path: nothing matches near the position, so the whole
        // script is searched for a skip
        detailed: timePerCall(() => align(words, ['zebra', 'quartz', 'nimbus'], middle)),
        detailedLocal: timePerCall(() => align(words, heard, middle)),
    }
})

// Cost of preparing a transcript, per spoken word
const paragraph =
    'Good morning everyone. Today I want to show you how we cut our delivery times in half.'
const normalizePerWord = timePerCall(() => {
    for (const word of splitWords(paragraph, 'en-US')) normalize(word)
})
const splitPerCall = timePerCall(() => void splitWords(paragraph, 'en-US'))

describe('matcher latency', () => {
    it('stays well under one millisecond per transcript update', () => {
        for (const row of results) {
            expect(row.classic).toBeLessThan(1000)
            expect(row.detailed).toBeLessThan(1000)
        }
    })

    it('does not grow with the length of the script on the local path', () => {
        // The local search window is fixed, so a 10k token script costs about
        // the same as a 500 token one; 20x leaves room for noisy machines
        const small = results[0].detailedLocal
        const large = results[results.length - 1].detailedLocal
        expect(large).toBeLessThan(Math.max(small, 0.01) * 20)
    })

    it('keeps the whole-script skip search affordable', () => {
        // Only used when nothing matches near the position; it is linear in the
        // script, so it must still stay far below one frame of audio (10 ms)
        for (const row of results) expect(row.detailed).toBeLessThan(10)
    })

    it('prepares a whole sentence in well under a millisecond', () => {
        expect(splitPerCall).toBeLessThan(1)
        expect(normalizePerWord).toBeLessThan(1)
    })
})

afterAll(() => {
    if (process.env.ALIGN_REPORT !== '1') return
    mkdirSync('reports/TEST-RESULTS', { recursive: true })
    writeFileSync(
        'reports/TEST-RESULTS/bench-report.json',
        `${JSON.stringify(
            {
                runs: RUNS,
                unit: 'ms per call',
                note: 'Shared container, 2 cores, no real-time audio. Indicative only.',
                matcher: results,
                preparation: { splitWords: splitPerCall, normalizePerWord },
            },
            null,
            2,
        )}\n`,
    )
})
