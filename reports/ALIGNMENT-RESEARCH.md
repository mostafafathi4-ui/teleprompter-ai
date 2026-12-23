# Alignment research — PromptMe AI, Hamgam, and the decision

Checked 2026-12-23 against the public source of both projects. Claims below are
from code, and the file paths are given so they can be re-checked.

## PromptMe AI

Repository: https://github.com/larsbaunwall/promptme-ai — **Apache-2.0**.
Commit checked: `fe1de139b4266f5aac8edb9406c61a4ecf006d33` (main, 2026-03-15).

| Question | Finding in `src/app.js` |
|---|---|
| Banded Levenshtein over token windows | Yes: `bandedSim`, `_bandedSimRange`, edit budget `ceil(maxLen * 0.55)`, window length `spoken ± slack` |
| Inverted token index | Yes: `buildTokenIndex`, `getCandidates` |
| Double Metaphone | Yes, imported and used in token normalization; no switch found to turn it off |
| Locality-aware scoring | Yes: `1 / (1 + distAhead / 20)` in `ariaMatch` |
| Multi-hypothesis | Yes: `updateBeam` with `BEAM_SIZE: 3`, `pickBestHypothesis` |
| Optimistic cursor | Yes: `creepTick` / `moveCreep`, capped at `CREEP_MAX_LOOKAHEAD: 2`, kept separate from confirmed words |

## Hamgam

Repository: https://github.com/Emad211/hamgam — application **GPL-3.0**;
bundled Persian speech model **CC BY-NC 4.0 (non-commercial)**.

| Question | Finding |
|---|---|
| Persian normalization | `app/src/main/java/com/olerast/suflyor/script/WordNorm.kt` (`WordNorm.FA`): yeh/kaf/heh/woh unification, alef forms folded, tatweel removed, harakat removed, Persian and Arabic digits to ASCII, NFC, ZWNJ treated as a word boundary |
| Extra comparison folds | `ص/ث→س`, `ذ/ض/ظ→ز`, `ط→ت`, `ح→ه`, `غ→ق`, `ء→ا` — used for matching only |
| Speech engine | `sherpa-onnx` (`SherpaAsr.kt`), not Vosk |
| RTL | Android `StaticLayout` with normal alignment, `supportsRtl`; no custom bidi code |
| Persian tests | `app/src/test/java/com/olerast/suflyor/PersianBoundaryTest.kt`, `TrackerStressTest.kt` |

## Vosk Persian model

`vosk-model-small-fa-0.42`, https://alphacephei.com/vosk/models/vosk-model-small-fa-0.42.zip
— listed size 53 MB, **Apache-2.0**, published WER 23.4 (CV17) / 14.0 (Fleurs).
The archive's checksum is not published, so the app's existing
"extract to a staging folder, then move it in place" rule is what protects
against a broken download.

## Decisions

**D-004 — keep the current matcher as the default.**
The existing matcher costs at most 25 × 3 word comparisons per partial
(measured in `bench.test.ts`), needs no index, and passes all 14 scenarios
including repetition, skip, retake and ad-lib. Porting PromptMe's beam search
would add a second hypothesis store and a score scale with no evidence — in this
code base — that it lowers false jumps. It stays a documented option.

**D-005 — do not use Double Metaphone.**
It is built for English phonetics and PromptMe applies it unconditionally. For
Persian and the other nine languages here it would merge unrelated words. Rule
from the plan (§3.4) followed.

**D-006 — do not copy Hamgam's homophone folds.**
`ص/ث→س` and friends lower Persian errors in Hamgam, but they also make more
words equal while the current matcher already allows 1–2 edits on longer words.
Adopting them needs a scenario set that proves fewer false jumps; that set does
not exist yet. The safe, testable subset (alef forms, tatweel, harakat, digits)
was adopted instead.

**D-007 — no optimistic cursor movement.**
Vocal moves the highlight only on confirmed speech. PromptMe's creep is capped
at 2 words and separated from confirmed progress; for a teleprompter used while
speaking, an unconfirmed jump is the behaviour the plan forbids (§3.4).
