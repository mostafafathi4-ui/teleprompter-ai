import { afterAll, describe, expect, it } from 'vitest'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { runScenario, type Result, type Scenario } from './harness'
import { SCENARIOS } from './scenarios'

const results: { scenario: Scenario; result: Result }[] = SCENARIOS.map((scenario) => ({
    scenario,
    result: runScenario(scenario),
}))

describe('alignment scenarios (real matcher, no mock)', () => {
    for (const { scenario, result } of results) {
        it(`${scenario.kind}: ${scenario.name}`, () => {
            expect(
                result.position,
                `${scenario.name}: expected word ${result.expected}, stopped at ${result.position}`,
            ).toBe(result.expected)
        })
    }

    // Level A only: the matcher is checked on text, not on speech. The report
    // says so, so nobody reads a green run as proof of audio quality.
    it('is a text level harness', () => {
        expect(SCENARIOS.every((s) => s.utterances.length > 0)).toBe(true)
    })

    // The harness must fail when the expectation is wrong, or it proves nothing
    it('reports a wrong expectation as a failure', () => {
        const broken = runScenario({ ...SCENARIOS[0], expected: 0 })
        expect(broken.pass).toBe(false)
        expect(broken.position).not.toBe(0)
    })
})

function report() {
    const commit = (() => {
        try {
            return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
        } catch {
            return 'unknown'
        }
    })()
    const passed = results.filter((r) => r.result.pass).length
    const data = {
        generatedAt: new Date().toISOString(),
        commit,
        level: 'A (text in, position out; the real matcher, no ASR)',
        scenarios: results.length,
        passed,
        failed: results.length - passed,
        results: results.map(({ scenario, result }) => ({
            name: scenario.name,
            kind: scenario.kind,
            language: scenario.language,
            pass: result.pass,
            expected: result.expected,
            position: result.position,
            scriptWords: result.scriptWords,
            backwards: result.backwards,
            maxJump: result.jump,
            steps: result.steps.length,
        })),
    }
    mkdirSync('reports/TEST-RESULTS', { recursive: true })
    writeFileSync('reports/TEST-RESULTS/align-report.json', `${JSON.stringify(data, null, 2)}\n`)
    const lines = [
        '# Alignment harness report (level A)',
        '',
        `- Commit: \`${commit}\``,
        `- Generated: ${data.generatedAt}`,
        '- Level A: script text and recognized text go into the real matcher. No speech, no ASR.',
        `- Scenarios: ${data.scenarios}, passed: ${passed}, failed: ${data.scenarios - passed}`,
        '',
        '| Scenario | Kind | Language | Result | Expected word | Final word | Backtracks | Max jump |',
        '|---|---|---|---|---|---|---|---|',
        ...data.results.map(
            (r) =>
                `| ${r.name} | ${r.kind} | ${r.language} | ${r.pass ? 'pass' : 'FAIL'} | ${r.expected} | ${r.position} | ${r.backwards} | ${r.maxJump} |`,
        ),
        '',
    ]
    writeFileSync('reports/TEST-RESULTS/align-report.md', lines.join('\n'))
}

afterAll(() => {
    if (process.env.ALIGN_REPORT === '1') report()
})
