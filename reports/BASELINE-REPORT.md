# Baseline report — Vocal Teleprompter 1.9.0

**Date:** 2026-12-23 (UTC)
**Branch:** `freebuff/33b39d622d771774fd57557a`
**Commit:** `7eb2231` (same as `main` on GitHub)
**Source:** https://github.com/mostafafathi4-ui/teleprompter-ai

## Environment used for this report

| Item | Value |
|---|---|
| OS | Linux (gVisor sandbox), kernel 4.19 |
| CPU | 2 cores |
| RAM | 4 GiB |
| Node | v24.22.1 |
| pnpm | 11.4.0 (installed into `~/.local`, project requires `pnpm@11.4.0`) |
| Rust / Cargo | **not installed** |
| Windows | **not available** |
| WebView2 | not available |

This is the development sandbox, not the Windows target machine. Every result
below was produced here. Nothing in this report was measured on Windows.

## Commands and results

| Command | Exit | Result | Log |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | 0 | 13.7 s, lockfile respected | `reports/TEST-RESULTS/install.log` |
| `pnpm test` (vitest) | 0 | 21 files, **141 tests passed** | `test-baseline.log` |
| `pnpm exec tsc --noEmit` | 0 | no type errors | `tsc-baseline.log` |
| `pnpm lint` (eslint) | 0 | no problems | `lint-baseline.log` |
| `pnpm format:check` | 0 | clean | `format-baseline.log` |
| `pnpm build` (`tsc && vite build`) | 0 | built in 7.7 s, `dist/index.js` 576 kB (warning: chunk > 500 kB) | — |

Logs are not committed (`.gitignore` has `*.log`); run the commands again to
reproduce them.

## What the code does today (from source, not the README)

- Native side (Rust/Tauri): microphone (`cpal`) → Vosk recognizer with a
  grammar restricted to the script's words → `speech` events
  `{ text, isFinal }` and `mic-level` events.
- Frontend: the script is split into slide cards and numbered words
  (`src/lib/cards.ts`), the words are normalized (`src/lib/matcher.ts`), and
  each partial transcript is passed to `nextPosition`.
- `nextPosition` searches a fixed window of 25 words ahead of the current
  position, scores a candidate by how many of the last 3 spoken words line up,
  and only accepts a lone word within a few words of the position. It can step
  back up to 20 words on a full-context match.
- Highlight and scroll follow the confirmed word index only; there is no
  optimistic (unconfirmed) movement.

## Baseline limits (honest list)

1. No Rust toolchain here, so `cargo test`, `cargo check` and the Vosk
   integration tests in `src-tauri/tests` were **not** run.
2. No Windows, so the installer, window behaviour, screen-capture exclusion and
   microphone permissions were **not** tested.
3. No microphone and no speech model downloads were used, so no ASR accuracy
   number exists in this report.
4. The frontend web build passes, but the app is a Tauri program; the web build
   alone does not prove the desktop app starts.
