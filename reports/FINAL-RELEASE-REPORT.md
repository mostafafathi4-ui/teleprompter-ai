# Final release report

**Status: not a release.** The code in this branch is checked and buildable, but
the mission's release gate needs a Windows installer, a real Vosk run and UI
tests. None of those can happen in this Linux sandbox. Below is exactly what is
done and what is not.

## Done, with evidence

| Item | Evidence |
|---|---|
| Baseline fixed and measured | `reports/BASELINE-REPORT.md`: 141 unit tests, tsc, eslint, prettier, `vite build` — all pass |
| Source audited | `reports/SOURCE-AUDIT.md` |
| Alignment harness (level A) | `scripts/align/`, 14 scenarios, 16 tests, JSON + Markdown report |
| Matcher latency measured | `scripts/align/bench.test.ts`, `reports/TEST-RESULTS/bench-report.json` |
| Algorithm research and decision | `reports/ALIGNMENT-RESEARCH.md`, decisions D-004…D-008 |
| Persian interface | `src/i18n/fa.ts`, `src/i18n/fa.test.ts`, selectable in settings |
| Right-to-left script text | `src/lib/direction.ts`, `src/lib/direction.test.ts`, applied in `src/App.tsx` |
| Cue text shown but never matched | `src/lib/cards.ts`, `src/lib/cue.test.ts` |
| Persian normalization extended | tatweel stripped; alef forms, harakat, yeh/kaf, digits covered by `src/lib/persian.test.ts` |
| No new dependency, no new license duty | `reports/THIRD-PARTY-NOTICES.md` |

Final numbers from this branch: **174 unit tests** and **16 harness tests** pass;
`tsc --noEmit`, `eslint`, `prettier --check` and `pnpm build` exit 0.

## Not done, and why

| Missing | Blocks | Why |
|---|---|---|
| `cargo test`, `cargo check`, `src-tauri/tests` | ASR path verification | no Rust toolchain installed |
| Installer (MSI/NSIS) and install test | release | no Windows, no WebView2, no Tauri bundler target |
| Window, capture-exclusion, microphone permission tests | release | no Windows display, no microphone |
| Vosk run on WAV, Persian WER/CER | ASR quality claims | no toolchain, no model download |
| 30–60 minute soak test | stability claims | needs the running desktop app |
| Interface layout mirrored for RTL | polish | could not be looked at; flipping untested layout is riskier than leaving it |

## How to check this work yourself

```bash
pnpm install --frozen-lockfile
pnpm test              # 174 tests
pnpm test:align        # 16 scenario tests, writes reports/TEST-RESULTS/align-report.md
pnpm build             # frontend build
```

On Windows, with Rust and the Tauri prerequisites:

```bash
pnpm tauri build
```

Then the remaining gate items — installer, microphone, window behaviour, capture
exclusion, offline model run — can be tested as the plan requires.
