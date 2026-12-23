# Test infrastructure

## Level A — text in, position out

`scripts/align/` runs the **real** matcher on the kind of text the recognizer
reports. Nothing in the matcher path is mocked.

| File | Job |
|---|---|
| `scripts/align/scenarios.ts` | 14 fixed scenarios: read-through, pauses, repetition, skip, ad-lib, retake, ASR errors, cues, Persian, mixed script |
| `scripts/align/harness.ts` | builds the word list exactly as the app does, feeds growing partials, records each move; can drive either engine (`align` or `classic`) |
| `scripts/align/harness.test.ts` | one test per scenario, plus a self-check that a wrong expectation fails |
| `scripts/align/shadow.test.ts` | the same scenarios through both engines; a regression against the fallback fails |
| `scripts/align/stream.test.ts` | partial/final events, repeated finals, late partials, long pauses |
| `scripts/align/bench.test.ts` | latency at 500 / 2 000 / 5 000 / 10 000 tokens, local and whole-script search |
| `scripts/align/soak.test.ts` | minutes-long run with retakes, watching memory (off unless `SOAK=1`) |

## Level B and C — real Vosk on real WAV

| File | Job |
|---|---|
| `scripts/asr/run_asr.py` | decodes every `src-tauri/tests/fixtures/*.wav` with real Vosk, plain and with the script's words; writes WER, CER and the utterance list to `scripts/asr/transcripts/` and `reports/TEST-RESULTS/asr-report.json` |
| `scripts/asr/transcripts.test.ts` | replays that text through the real buffer and the real matcher, to the end of the script |
| `scripts/asr/say.py` | makes a new fixture with Piper, at 16 kHz mono |
| `scripts/asr/model_names.py` | the model table, mirroring `src-tauri/src/speech/models.rs` |

The only seam between the two runtimes is the transcript JSON file. Results:
`reports/SPEECH-TESTS.md`.

## Commands

```bash
pnpm test                       # every unit and harness test
pnpm test:align                 # scenario harness only, writes reports/TEST-RESULTS/align-report.md
pnpm test:align -t retake       # one scenario by name
npx vitest run scripts/asr      # level C replay (needs transcripts, not models)
python3 scripts/asr/run_asr.py --models /path/to/models   # level B/C, needs the models
SOAK=1 ALIGN_REPORT=1 npx vitest run scripts/align/soak.test.ts
```

`test:align` sets `ALIGN_REPORT=1` with POSIX shell syntax. On Windows
PowerShell, set the variable first:

```powershell
$env:ALIGN_REPORT = '1'; pnpm vitest run scripts/align
```

## Limits (stated, not hidden)

- No recording of a person is used. Every WAV is synthesized speech.
- Level D (Windows app, window, microphone, capture) is not covered here.
- `src-tauri/tests/speech.rs` did not run: the container has no GTK/WebKit
  libraries and cannot install them (`reports/TEST-RESULTS/cargo-test.md`).
