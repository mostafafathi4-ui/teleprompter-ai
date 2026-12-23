# Alignment harness report (level A)

- Commit: `0fe3e43`
- Generated: 2026-12-23T23:02:26.427Z
- Level A: script text and recognized text go into the real matcher. No speech, no ASR.
- Scenarios: 14, passed: 14, failed: 0

| Scenario | Kind | Language | Result | Expected word | Final word | Backtracks | Max jump |
|---|---|---|---|---|---|---|---|
| read-through | baseline | en-US | pass | 64 | 64 | 0 | 2 |
| read-in-sentences | baseline | en-US | pass | 64 | 64 | 0 | 2 |
| short-pause-keeps-position | pause | en-US | pass | 14 | 14 | 0 | 2 |
| repeated-phrase-does-not-jump | repetition | en-US | pass | 36 | 36 | 0 | 32 |
| single-word-never-moves-far | repetition | en-US | pass | 2 | 2 | 0 | 2 |
| skipped-words | skip | en-US | pass | 28 | 28 | 0 | 4 |
| ad-lib-words | ad-lib | en-US | pass | 16 | 16 | 0 | 2 |
| retake-previous-sentence | retake | en-US | pass | 8 | 8 | 1 | 2 |
| misheard-words | asr-error | en-US | pass | 28 | 28 | 0 | 3 |
| cue-words-never-matched | cue | en-US | pass | 8 | 8 | 0 | 5 |
| persian-read-through | persian | fa-IR | pass | 52 | 52 | 0 | 2 |
| persian-as-recognizer-writes-it | persian | fa-IR | pass | 38 | 38 | 0 | 18 |
| persian-english-mixed | persian | fa-IR | pass | 20 | 20 | 0 | 2 |
| silence-never-moves | pause | en-US | pass | -1 | -1 | 0 | 0 |
