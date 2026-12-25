# Final release report

**Status: not a release.** The code is checked and builds, but the mission's
release gate needs a Windows installer and a run of the installed app. That
cannot happen in this Linux sandbox. Below is exactly what is done, what was
measured, and what is not.

## Done, with evidence

| Item | Evidence |
|---|---|
| Baseline fixed and measured | `reports/BASELINE-REPORT.md` |
| Source audited | `reports/SOURCE-AUDIT.md` |
| Alignment harness (level A) | `scripts/align/`, 14 scenarios, `reports/TEST-RESULTS/align-report.md` |
| New alignment engine | `src/lib/alignment.ts`; design and limits in `reports/ALIGNMENT-ENGINE.md` |
| Shadow comparison, new engine vs old | `scripts/align/shadow.test.ts`, `reports/TEST-RESULTS/shadow-report.json` |
| Transcript stream: pause, repeated final, late partial | `src/lib/utterance.ts`, `scripts/align/stream.test.ts` |
| Matcher latency at 500–10 000 tokens | `reports/TEST-RESULTS/bench-report.json` |
| 30-minute soak, 120 million updates, retained memory inside the budget | `reports/TEST-RESULTS/soak-report-30min.json` |
| 60-minute soak: 221 million updates, stayed on the last sentence | `reports/TEST-RESULTS/soak-report-60min.json` |
| Script and language change, input lost and restored, engine restart, at the engine level | `scripts/align/resilience.test.ts` (9 tests) |
| Damaged download, read-only model folder, missing model, silence, cut stream, recognizer restart | `src-tauri/tests/resilience.rs` (9 tests) |
| Competitive benchmark of the two engines on the same 14 scenarios | `reports/TEST-RESULTS/shadow-report.json` |
| Real Vosk on real WAV, three languages | `scripts/asr/`, `reports/SPEECH-TESTS.md`, `reports/TEST-RESULTS/speech-chain-report.md` |
| Persian interface | `src/i18n/fa.ts`, selectable in settings |
| Right-to-left script text | `src/lib/direction.ts`, applied in `src/App.tsx` |
| Cue text shown but never matched | `src/lib/cards.ts`, `src/lib/cue.test.ts` |
| Persian normalization extended | `src/lib/matcher.ts`, `src/lib/persian.test.ts` |
| No new runtime dependency | `reports/THIRD-PARTY-NOTICES.md` |
| Rust tests, 40 of them, none failing | `reports/TEST-RESULTS/cargo-test.md` |
| Model download: retry, truncated zip, incomplete model, no overwrite of a good model | `src-tauri/src/speech/models.rs`, `src-tauri/tests/models.rs` |
| Corrupt or old stored settings cannot break the UI, and the bad value is kept | `src/lib/settingsGuard.ts`, `src/hooks/usePersistentState.ts` |
| Settings window and prompter drawn in Chromium with a mocked native layer: Persian interface kept across a reload, opacity, line spacing, text width and 44 px font written and then applied in the prompter | `reports/TEST-RESULTS/ui-browser-report.md`; not the Windows app, see decision D-024 |

Measured in this branch: script-vocabulary WER — English 13.8 %, Spanish
20.0 %, Persian 20.7 % — on **synthetic** speech of the fixture scripts. The
matcher follows all three recordings to their end (Persian stops two tokens
early because the recognizer misheard the last word). The matcher costs
0.004–0.02 ms per update on the local path; the whole-script skip search costs
2.3 ms at 10 000 tokens.

## Not done, and why

| Missing | Blocks | Why |
|---|---|---|
| Installer (MSI/NSIS), install test | release | no Windows, no WebView2, no bundler target |
| Window, capture-exclusion, microphone permission tests | release | no Windows display, no microphone |
| Human speech, human WER | honest accuracy claim | all recordings are synthetic |
| Real full disk, a file locked by another program, a process kill | robustness | the branches they reach are tested with a damaged zip, an incomplete zip and a read-only folder; the operating-system condition itself needs Windows — decision D-020 |
| Script and settings kept across an update | install test | needs an installer and a previous version installed |
| Script editing, speech start/stop, highlight, cue separators and shortcuts in the drawn window | interface check | the Chromium run could not click the edit item; the rest needs the native engine — decision D-024 |
| Official model checksum | integrity | Vosk publishes no checksum, so only the model's structure is checked |
| Interface layout mirrored for RTL | polish | flipping an unviewed layout is riskier than leaving it |

## How to check this work yourself

```bash
pnpm install --frozen-lockfile
pnpm test              # all unit and harness tests (268 passed, 1 skipped)
pnpm test:align        # scenario harness, writes reports/TEST-RESULTS/align-report.md
pnpm build             # frontend build

# Rust tests, in a container without root: fetch the Ubuntu development
# packages into /tmp/uidx first, then source the environment it prints
python3 scripts/rust-sysroot.py
. /tmp/uidx/env.sh
cd src-tauri && CARGO_PROFILE_TEST_DEBUG=0 VOSK_MODELS_DIR=/tmp/models cargo test --offline

# the speech chain, with the official small models unpacked in /tmp/models
python3 scripts/asr/run_asr.py --models /tmp/models
npx vitest run scripts/asr

# the long soak (minutes)
NODE_OPTIONS=--expose-gc SOAK=1 ALIGN_REPORT=1 SOAK_MINUTES=30 npx vitest run scripts/align/soak.test.ts
```

On Windows, with Rust and the Tauri prerequisites:

```bash
pnpm tauri build
```

Then the remaining gate items — installer, microphone, window behaviour,
capture exclusion, offline model run — can be tested as the plan requires.
