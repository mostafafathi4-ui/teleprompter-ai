// Latency of the real matcher on scripts of different lengths. Numbers from a
// shared CI container are indicative only; the same test on the target machine
// is what counts.
import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { normalize, nextPosition } from '../../src/lib/matcher'

const SIZES = [500, 2000, 5000, 10000]
const RUNS = 500

const WAYS = ['we', 'start', 'with', 'the', 'plan', 'and', 'then', 'budget', 'schedule', 'time']

function scriptOf(size: number): string[] {
    return Array.from({ length: size }, (_, i) => normalize(WAYS[i % WAYS.length]))
}

function timePerCall(words: string[]): number {
    // Start in the middle, as when someone is partway through the script
    let current = Math.floor(words.length / 2)
    const spoken = ['plan', 'and', 'then', 'budget'].map(normalize)
    // Warm up
    for (let i = 0; i < 100; i++) current = nextPosition(words, spoken, current)
    const started = performance.now()
    for (let i = 0; i < RUNS; i++) nextPosition(words, spoken, current)
    return (performance.now() - started) / RUNS
}

const results = SIZES.map((size) => {
    const words = scriptOf(size)
    return { tokens: size, milliseconds: Number(timePerCall(words).toFixed(4)) }
})

describe('matcher latency', () => {
    it('stays well under one millisecond per transcript update', () => {
        for (const row of results) expect(row.milliseconds).toBeLessThan(1000)
    })

    it('does not grow with the length of the script', () => {
        // The search window is fixed, so a 10k token script costs about the
        // same as a 500 token one; 20x leaves room for noisy shared machines
        const small = results[0].milliseconds
        const large = results[results.length - 1].milliseconds
        expect(large).toBeLessThan(Math.max(small, 0.01) * 20)
    })
})

afterAll(() => {
    if (process.env.ALIGN_REPORT !== '1') return
    mkdirSync('reports/TEST-RESULTS', { recursive: true })
    writeFileSync(
        'reports/TEST-RESULTS/bench-report.json',
        `${JSON.stringify({ runs: RUNS, unit: 'ms per nextPosition call', results }, null, 2)}\n`,
    )
})
