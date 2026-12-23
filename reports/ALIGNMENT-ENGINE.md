# Alignment engine (phase 4)

## What changed

| File | Role |
|---|---|
| `src/lib/alignment.ts` | New engine: position, event, confidence, margin, candidates. All tunables in one `ALIGN` object. |
| `src/lib/utterance.ts` | Transcript buffer: partial/final merging, no double counting, bounded window. |
| `src/hooks/useScriptMatcher.ts` | Uses the new engine, keeps stats, falls back to `nextPosition` if it ever throws. |
| `src/lib/matcher.ts` | Unchanged behaviour, kept as the fallback; `weight` is now exported for the new engine. |

The confirmed position is still the only position the UI sees. There is no
predicted or guessed cursor.

## What the engine does

1. **Local window.** Looks `lookahead` (25) words ahead of the confirmed
   position for the last spoken word.
2. **Context.** Counts how many trailing spoken words line up at that place.
   One word may move the position 3 words; a larger jump needs two words in a
   row, and a fully lined-up phrase needs no margin.
3. **Margin and hysteresis.** A jump is committed only when the best score is
   at least `jumpMargin` (2) above the runner-up, so a phrase that occurs twice
   does not pull the text to the wrong one.
4. **Skip.** When nothing matches in the window, the whole script is searched
   for a run of three words in a row with no rival place. This is what lets a
   speaker skip a paragraph; before, the position was stuck.
5. **Backtrack.** A mistaken jump is undone only by a full run of words, never
   by one repeated word.
6. **Events.** `advance`, `jump`, `skip`, `backtrack`, `hold`; `confidence` and
   `margin` come with every result, and `hold` keeps the place.

## Evidence

| Check | Command | Result |
|---|---|---|
| Level A scenarios, new engine | `pnpm test:align` | 14/14 scenarios |
| Unit tests of the engine | `npx vitest run src/lib/alignment.test.ts` | 10/10 |
| Transcript stream | `npx vitest run scripts/align/stream.test.ts` | 5/5 |
| Shadow comparison against the fallback | `npx vitest run scripts/align/shadow.test.ts` | no scenario regressed |
| Level C, real Vosk | `npx vitest run scripts/asr` | 3 languages, see `TEST-RESULTS/speech-chain-report.md` |
| Latency | `ALIGN_REPORT=1 npx vitest run scripts/align/bench.test.ts` | local path 0.004–0.02 ms; whole-script skip 0.2–2.3 ms at 500–10k tokens |

The whole-script skip search is the only part that grows with the script, and
it runs only when nothing matches near the position. At 10k tokens it costs
2.3 ms on this shared container, still a fraction of one 10 ms audio frame.

## Limits

- Level A and C use text from a synthesizer, not a person.
- The Rust boundary (`src-tauri/tests/speech.rs`) was not run: this container
  has no system GTK/WebKit libraries, and the sandbox forbids installing them.
  Log: `reports/TEST-RESULTS/cargo-test.md`.
- The skip search scans the whole script. A cached 3-word index would make it
  independent of script length, but no measurement shows the current cost is a
  problem, so it was not added.
