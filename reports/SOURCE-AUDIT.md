# Source audit — how Vocal works today

Audited at commit `7eb2231` (v1.9.0), by reading the source. Statements are tied
to files; anything unread stays unclaimed.

## 1. Data flow, microphone to highlight

1. `src-tauri/src/speech/mod.rs` opens the device with `cpal`, feeds PCM to a
   Vosk `Recognizer` whose grammar is the script's own vocabulary, and emits
   `speech` (`{ text, isFinal }`) and `mic-level` events.
2. `src/hooks/useSpeechRecognition.ts` listens to `speech` and calls
   `onTranscript` for **both** partial and final results. Nothing separates the
   two, so the same words arrive more than once by design.
3. `src/hooks/useScript.ts` builds slide cards with `splitCards`, then a flat
   `words` array from segments whose `word !== -1`.
4. `src/hooks/useScriptMatcher.ts` normalizes each script word once
   (`useMemo`), splits each transcript with `Intl.Segmenter`, normalizes the
   spoken words, and calls `nextPosition` with the whole utterance.
5. `nextPosition` (`src/lib/matcher.ts`) returns one confirmed index. The hook
   moves only when the index changes, so a repeated identical transcript is
   harmless.
6. `src/components/Canvas.tsx` paints the confirmed word and `useFollowWord`
   scrolls it into view. Manual moves (`jumpTo`) mark the position as not
   `heard`, so it is underlined rather than highlighted.

## 2. Current matcher, measured from the code

| Rule | Value | Where |
|---|---|---|
| Lookahead window | 25 words | `LOOKAHEAD` |
| Context words compared | 3 | `CONTEXT` |
| Lone-word reach | 2 words, or 3 if the word weighs ≥ 4 | `NEAR` |
| Backtrack window | 20 words, requires a full context match | `BACKTRACK` |
| Edit budget | 0 edits ≤ 3 letters, 1 ≤ 6, 2 longer | `maxEdits` |
| Prefix match | accepted when the shorter side has ≥ 4 letters | `similar` |
| Confidence | count of trailing words that line up (1–3) | `contextAt` |
| Tie-break | nearest candidate wins | `context > bestContext` |

Cost per transcript update: at most 25 × 3 × edit-distance calls, independent of
script length. `scripts/align/bench.test.ts` measures this.

## 3. Gaps found (and what was done in this branch)

| Gap | Evidence | Action |
|---|---|---|
| Stage directions in `[...]` were part of the matched word list | `splitCards` numbered every word | **Fixed:** cue words keep their text and offsets but get no word number (`cards.ts`, `cue.test.ts`) |
| Tatweel (`U+0640`) survived normalization | `normalize` kept letters, tatweel is a letter | **Fixed:** stripped (`matcher.ts`, `persian.test.ts`) |
| Persian interface missing | `UI_LANGUAGES` had no `fa` | **Fixed:** `src/i18n/fa.ts` |
| Persian script text not right-to-left | `Canvas` had no direction | **Fixed:** `src/lib/direction.ts`, applied around the canvas |
| No scenario test harness | only unit tests | **Added:** `scripts/align/` |
| Single hypothesis only | one `best` candidate in `nextPosition` | Open, see `ALIGNMENT-RESEARCH.md` |
| No ASR/Vosk test run | no Rust toolchain in this environment | Open, environment limit |

## 4. Risk map for future changes

- **Low risk:** `src/lib/*` pure functions (tested, no Tauri dependency).
- **Medium:** `useScriptMatcher` contract (position + `heard`).
- **High:** `src-tauri/src/speech/*` (audio path, no tests runnable here) and
  Windows-only modules (`glass/`, `region.rs`, `screen_stream.rs`).
- Rollback for every change in this branch is a plain `git revert`; no data
  format changed and no dependency was added.
