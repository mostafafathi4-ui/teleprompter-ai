# Persian support report

## What exists now

| Item | State | Evidence |
|---|---|---|
| `fa-IR` in the speech language list | was already there | `src/constants/languages.ts` |
| Vosk model mapping | `vosk-model-small-fa-0.42` | `src-tauri/src/speech/models.rs` |
| Interface in Persian | **added** | `src/i18n/fa.ts`, selectable as `فارسی` |
| Right-to-left script text | **added** | `src/lib/direction.ts`, applied around the canvas in `src/App.tsx` |
| Cue words kept out of matching | **added** | `src/lib/cards.ts` |
| Persian normalization | extended: tatweel stripped; alef forms, harakat, yeh/kaf, digits verified by test | `src/lib/matcher.ts`, `src/lib/persian.test.ts` |
| ZWNJ handling | split for matching only, text untouched | `src/lib/segment.ts` (existing) |

## Tests (level A, real code)

- `src/lib/persian.test.ts`: harakat, tatweel, alef forms, yeh/kaf, punctuation,
  three digit systems, ZWNJ splitting, mixed Persian/English line.
- `src/lib/direction.test.ts`: Persian, Arabic, Hebrew go right to left; English,
  Japanese, Chinese stay left to right.
- `src/i18n/fa.test.ts`: the Persian interface has every key of the English one,
  keeps the functions, and is reachable through `getMessages('fa')`.
- `scripts/align/scenarios.ts`: Persian read-through, Persian written the way the
  recognizer writes it (no ZWNJ, Arabic yeh and kaf), and a mixed
  Persian/English script.

## How right-to-left is done

The script direction comes from the **speech** language, not the interface
language, so a Persian speaker can keep an English interface. The canvas is
wrapped in an element with `dir` and `display: contents`: the layout of the
window is untouched, and the text inherits `direction: rtl`. Text alignment uses
CSS `start`/`center` instead of hard `left`, so a left-aligned setting follows
the reading side.

## Persian speech result (level B/C)

`src-tauri/tests/fixtures/fa-IR.wav` (Piper `fa_IR-amir-medium`, 9.5 s) decoded
with `vosk-model-small-fa-0.42` (official, 97 MB unpacked):

| Run | WER | CER |
|---|---|---|
| plain model | 34.5 % | 21.9 % |
| limited to the script's words (what the app sends) | **20.7 %** | 15.4 % |

Heard: «سلام به همه امروز نشان نشان دهم که چطور زمان تحویل را نصف کردیم …»
(the two «نشان» and the misheard ending «کردیم» for «می‌دادیم» are the errors).
The marker reached word 29 of 31. Details: `reports/SPEECH-TESTS.md`,
`scripts/asr/transcripts/fa-IR.json`.

This is synthetic speech. It shows the Persian chain works end to end; it is
**not** a measure of how well a person is recognized.

## What is not finished

1. **No human Persian speaker was recorded.** The model's published WER is in
   `ALIGNMENT-RESEARCH.md`; that is the model author's claim, not a result of
   this project.
2. **Interface direction.** Persian interface strings are translated, but the
   window layout (toolbar, panels) is still laid out left to right. This is a
   deliberate choice: flipping the whole window could not be checked without
   running the app on Windows. Persian text inside the panels renders correctly
   through normal bidi rules; the arrangement of the controls does not mirror.
3. **Persian sample script.** The Persian interface shows a Persian sample text.
4. **Font.** The typography options are Latin-oriented families; Persian text
   falls back to a system font that supports Arabic script. No Persian font is
   bundled.
