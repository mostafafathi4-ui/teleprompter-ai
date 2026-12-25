# Interface check in Chromium against the real frontend

Date: 2026-12-25. Environment: Linux sandbox, Chromium, Vite dev server on
port 3000. This is **not** the Windows application. It shows what the React
interface does on its own. The native layer (Tauri IPC) was replaced by a small
mock, because the real window API does not exist in a browser.

## Method

1. `pnpm dev` (Vite, port 3000).
2. A script ran before page load and defined `window.__TAURI_INTERNALS__` with
   `metadata`, `transformCallback`, `invoke`. `invoke` answered two commands:
   `speech_model_status` -> installed, `list_microphones` -> one fake input.
   Every other command returned `undefined`.
3. The settings page was opened at `/?view=settings`, the prompter at `/`.
4. Changes were made with the page's own `<select>`, `<input>` and buttons, then
   `localStorage` was read, then the page was reloaded.

## Results

| Check | What was seen |
|---|---|
| Settings window renders | Left navigation, General and Appearance pages drew: SIZE, BACKGROUND, TEXT, TYPOGRAPHY, "Restore defaults". |
| Interface language switch | Choosing `fa` (فارسی) in the language `<select>` changed the UI to Persian (عمومی، ظاهر، خواندن، متن‌های من) and wrote `uiLanguage = "fa"`. |
| Language survives a reload | After reload the UI was still Persian and `document.documentElement.lang` was `fa`. |
| Opacity | Range set to 0.5 -> `bgOpacity = "0.5"`. |
| Line spacing and text width | Ranges set to 2.2 and 70 -> `typography = {"font":"sans","weight":400,"lineHeight":2.2,"width":70,"align":"center"}`. |
| Font size | Number field set to 44 -> `fontSize = "44"`. |
| Settings reach the prompter window | With the same storage, the prompter at `/` drew the sample script and its words computed to `44px`. |
| Prompter window content | Title bar, script text and "≈ 0:32 to read" status drew. The toolbar opened and showed START, Speech language, Microphone, Settings and "Script and help"; that menu showed New script, Edit script, Paste, Import, Clear and the saved scripts. |

Not covered: script editing (the menu item could not be clicked reliably in this
automation session), speech start/stop, highlight following, cue and slide
separator behaviour in the drawing window, and shortcuts. Those need the native
engine or a dedicated test harness.

## What this does and does not show

It shows that the settings page of the real frontend writes its values, keeps
them across a reload, and that the prompter window of the real frontend reads
and applies them at 44 px. The code path is the same one the Windows build uses.

It does not show the Windows window (always-on-top, click-through, mirror, DPI),
the installer, the microphone permission, or the screen-capture exclusion. Those
stay open in phase 7 and phase 10 (decision D-024).

A plain browser without the mock fails at load: `getCurrentWindow().metadata` is
undefined, so the page stays blank. That is expected, because the application is
built to run inside Tauri, and it is the reason the mock was needed.
