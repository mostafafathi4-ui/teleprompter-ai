# Third-party notices for this work

No third-party code was copied into this branch. The changes are original code
in the project's own style.

## Used as a reference only (no code taken)

| Source | Version checked | License | What was used |
|---|---|---|---|
| https://github.com/larsbaunwall/promptme-ai | commit `fe1de13`, main | Apache-2.0 | reading the alignment design; no code copied |
| https://github.com/Emad211/hamgam | main | GPL-3.0 (app), CC BY-NC 4.0 (its Persian model) | reading the Persian normalization rules; no code copied |

Because no GPL-3.0 code and no non-commercial model weights were copied, this
branch adds no new license obligation to Vocal (MIT).

## Models

- Vosk small models, including `vosk-model-small-fa-0.42`, are published by
  Alpha Cephei under **Apache-2.0** (https://alphacephei.com/vosk/models).
  Vocal already maps every speech language to one of them and downloads it on
  first use; no model file is stored in this repository.

## Dependencies

This branch adds **no** npm, Cargo or system dependency. `package.json` only
gains the `test:align` script.
