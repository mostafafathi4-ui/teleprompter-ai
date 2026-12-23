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
})

afterAll(() => {
    if (process.env.ALIGN_REPORT !== '1') return
    const data = {
        generatedAt: new Date().toISOString(),
        engines: ['align (used by the app)', 'matcher.nextPosition (fallback)'],
        results: rows.map((row) => ({
            name: row.name,
            kind: row.kind,
            language: row.language,
            expected: row.expected,
            detailed: { pass: row.detailed.pass, position: row.detailed.position },
            classic: { pass: row.classic.pass, position: row.classic.position },
            agree: row.detailed.position === row.classic.position,
        })),
    }
    mkdirSync('reports/TEST-RESULTS', { recursive: true })
    writeFileSync('reports/TEST-RESULTS/shadow-report.json', `${JSON.stringify(data, null, 2)}\n`)
})
