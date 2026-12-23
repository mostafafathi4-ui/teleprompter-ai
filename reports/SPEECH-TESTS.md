# Speech tests (phases 2, 6, 8)

## How the levels are covered now

| Level | What it means | Covered by | Status |
|---|---|---|---|
| A | recognized text in, position out | `scripts/align/*`, `src/lib/*.test.ts` | done |
| B | real WAV in, real Vosk text out | `scripts/asr/run_asr.py` | done for en-US, es-ES, fa-IR |
| C | WAV -> Vosk -> buffer -> matcher -> position | `scripts/asr/run_asr.py` writes JSON, `scripts/asr/transcripts.test.ts` replays it | done, one seam (a JSON file between Python and TypeScript) |
| D | installed Windows app, window, microphone, capture | not possible here | open |

## Level B/C results

Run on 2026-12-23 in this container (Linux gVisor, 2 cores, 4 GiB), with
`vosk` 0.3.45 and the official small models:

```
python3 scripts/asr/run_asr.py --models /tmp/models
npx vitest run scripts/asr
```

| Language | Model | Audio | WER plain | WER with script words | CER | Marker reached |
|---|---|---|---|---|---|---|
| en-US | vosk-model-small-en-us-0.15 | 11.4 s | 17.2% | 13.8% | 6.2% | 29/29 |
| es-ES | vosk-model-small-es-0.42 | 9.4 s | 23.3% | 20.0% | 11.0% | 30/30 |
| fa-IR | vosk-model-small-fa-0.42 | 9.5 s | 34.5% | 20.7% | 15.4% | 29/31 |

The vocabulary built from the script lowers WER in all three languages. The
Persian marker stops two tokens before the end because Vosk heard
«کردیم» where the script says «می‌دادیم»; the test allows the last three words
and this is recorded, not hidden.

Full text, hashes and per-utterance details: `TEST-RESULTS/asr-report.json`,
`TEST-RESULTS/speech-chain-report.md`, `scripts/asr/transcripts/*.json`.

## The Persian recording

`src-tauri/tests/fixtures/fa-IR.wav` is new: Piper voice
`fa_IR-amir-medium` (MIT-licensed voice data, CC BY-NC model card on the
upstream repository is a *model* restriction; the generated audio is only used
as a test fixture here), resampled to 16 kHz mono. It is synthetic speech, like
the existing English (Windows synthesizer) and Spanish (Piper) fixtures. It
shows the pipeline works in Persian; **it is not evidence about recognizing a
person**. Nothing here measures a human speaker.

Regenerate it with:

```
python3 scripts/asr/say.py --voice /tmp/piper/fa_IR-amir-medium.onnx \
    --text src-tauri/tests/fixtures/fa-IR.txt --out src-tauri/tests/fixtures/fa-IR.wav
```

## What is still missing

- No human speech was recorded or used. All numbers are about a synthesizer.
- The Rust tests (`src-tauri/tests/speech.rs`), which also check the live
  48 kHz microphone path, the automatic gain and the Windows extended-length
  model path, did not run: the container has no GTK/WebKit libraries and cannot
  install them. See `TEST-RESULTS/cargo-test.md`.
- The Windows app (window, microphone permission, capture exclusion) was not
  built or run.
