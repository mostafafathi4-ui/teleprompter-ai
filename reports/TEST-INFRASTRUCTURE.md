# Test infrastructure — alignment harness

## What it is

`scripts/align/` runs the **real** matcher (`src/lib/matcher.ts` through
`splitCards` and `normalize`) on the kind of text the recognizer reports. The
matcher path is not mocked.

| File | Job |
|---|---|
| `scripts/align/scenarios.ts` | 14 fixed scenarios: read-through, pauses, repetition, skip, ad-lib, retake, ASR errors, cues, Persian, mixed script |
| `scripts/align/harness.ts` | builds the word list exactly as the app does, feeds growing partials, records each move |
| `scripts/align/harness.test.ts` | one test per scenario, plus a self-check that a wrong expectation fails |
| `scripts/align/bench.test.ts` | matcher latency on 500 / 2 000 / 5 000 / 10 000 token scripts |

## Commands

```bash
pnpm test:align              # every scenario, writes reports/TEST-RESULTS/align-report.{json,md}
pnpm test:align -t retake    # one scenario by name
pnpm test                    # the project's unit tests (the harness is not included)
```

`test:align` sets `ALIGN_REPORT=1` with POSIX shell syntax. On Windows
PowerShell, set the variable first:

```powershell
$env:ALIGN_REPORT = '1'; pnpm vitest run scripts/align
```

## Results in this branch

- 14 scenarios, 16 tests, all pass.
- The harness fails as expected when an expectation is wrong (proved by
  `reports a wrong expectation as a failure`).
- Report files are reproducible: the scenarios hold no random data.

## Limits (stated, not hidden)

- **Level A only.** Text goes in, a word index comes out. No audio, no Vosk, no
  microphone. A green run is not proof of speech accuracy.
- Levels B (real ASR on WAV) and C (audio to position) need a Rust toolchain and
  the Vosk models, which this environment does not have.
- Level D (Windows UI) needs a Windows machine.
