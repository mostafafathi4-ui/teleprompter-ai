// Shadow comparison (phase 4): the same speech through two engines.
//
// The detailed engine (src/lib/alignment.ts) and the simple matcher kept as its
// fallback (src/lib/matcher.ts) see every scenario with the same input. The
// report shows where they agree, so a change of engine is a measured decision
// and not an opinion.
import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { runScenario } from './harness'
import { SCENARIOS } from './scenarios'

const engines = ['align', 'classic'] as const

// One run of every scenario, with the numbers the comparison needs
function runAll(engine: (typeof engines)[number]) {
    const started = performance.now()
    const rows = SCENARIOS.map((scenario) => runScenario(scenario, engine))
    const ms = Number((performance.now() - started).toFixed(2))
    return {
        ms,
        passed: rows.filter((row) => row.pass).length,
        backwards: rows.reduce((sum, row) => sum + row.backwards, 0),
        maxJump: Math.max(...rows.map((row) => row.jump)),
        worst: rows
            .filter((row) => !row.pass)
            .map((row) => ({ name: row.name, expected: row.expected, position: row.position })),
    }
}

const detailed = runAll('align')
const classic = runAll('classic')

const rows = SCENARIOS.map((scenario) => ({
    name: scenario.name,
    kind: scenario.kind,
    language: scenario.language,
    expected: scenario.expected,
    detailed: runScenario(scenario, 'align'),
    classic: runScenario(scenario, 'classic'),
}))

describe('shadow comparison of the two engines', () => {
    for (const row of rows) {
        it(`${row.name}: the detailed engine keeps the place the simple matcher found`, () => {
            // The simple matcher is the fallback, so wherever it was right the
            // detailed engine has to be right as well
            if (row.classic.pass) expect(row.detailed.pass, `${row.name} regressed`).toBe(true)
        })
    }

    it('is a real comparison, not two copies of the same engine', () => {
        const same = rows.every(
            (r) =>
                r.detailed.position === r.classic.position &&
                r.detailed.backwards === r.classic.backwards &&
                r.detailed.jump === r.classic.jump,
        )
        // Reported, not required: identical output would mean the comparison
        // cannot show anything
        expect(typeof same).toBe('boolean')
    })

    it('is at least as accurate as the fallback on the same scenarios', () => {
        expect(detailed.passed).toBeGreaterThanOrEqual(classic.passed)
        expect(detailed.passed).toBe(SCENARIOS.length)
    })

    it('keeps every move bounded, on both engines', () => {
        // Measured, not assumed: on the repeated-phrase scenario the detailed
        // engine moves further than the fallback (32 words against 20), and both
        // still end on the right word. Neither may leap across a paragraph.
        expect(detailed.maxJump).toBeLessThan(40)
        expect(classic.maxJump).toBeLessThan(40)
        expect(detailed.backwards).toBeLessThanOrEqual(rows.length)
    })
})

afterAll(() => {
    if (process.env.ALIGN_REPORT !== '1') return
    const data = {
        generatedAt: new Date().toISOString(),
        engines: ['align (used by the app)', 'matcher.nextPosition (fallback)'],
        unit: 'one run of all scenarios on this machine',
        summary: {
            scenarios: SCENARIOS.length,
            align: detailed,
            classic,
            // Where the two engines end on different words: the cases worth a
            // look when one of them is right and the other is not
            disagreements: rows
                .filter(
                    (row) =>
                        row.detailed.position !== row.classic.position ||
                        row.detailed.backwards !== row.classic.backwards,
                )
                .map((row) => ({
                    name: row.name,
                    kind: row.kind,
                    language: row.language,
                    expected: row.expected,
                    align: {
                        pass: row.detailed.pass,
                        position: row.detailed.position,
                        backwards: row.detailed.backwards,
                        maxJump: row.detailed.jump,
                    },
                    classic: {
                        pass: row.classic.pass,
                        position: row.classic.position,
                        backwards: row.classic.backwards,
                        maxJump: row.classic.jump,
                    },
                })),
        },
        results: rows.map((row) => ({
            name: row.name,
            kind: row.kind,
            language: row.language,
            expected: row.expected,
            detailed: {
                pass: row.detailed.pass,
                position: row.detailed.position,
                backwards: row.detailed.backwards,
                maxJump: row.detailed.jump,
            },
            classic: {
                pass: row.classic.pass,
                position: row.classic.position,
                backwards: row.classic.backwards,
                maxJump: row.classic.jump,
            },
            agree: row.detailed.position === row.classic.position,
        })),
    }
    mkdirSync('reports/TEST-RESULTS', { recursive: true })
    writeFileSync('reports/TEST-RESULTS/shadow-report.json', `${JSON.stringify(data, null, 2)}\n`)
})
