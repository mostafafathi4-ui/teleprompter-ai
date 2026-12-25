# Rust tests: run in this sandbox

Date: 2026-12-24. Container: Linux gVisor, 2–8 cores, 4–8 GiB, no root, no `apt-get`.

## How the build was made possible

`apt-get` is blocked here, so the native libraries came from Ubuntu's own
archive: `Packages.xz` for `noble` and `noble-updates` (main, universe) was
downloaded, dependencies were resolved recursively, 488 `.deb` files were
unpacked with `dpkg-deb -x` into `/tmp/uidx/sysroot`, and the `/usr` paths
inside the `.pc` files were rewritten to that root. `scripts/rust-sysroot.py`
does this in one step. `pkg-config` then reports
gtk+-3.0 3.4.4, webkit2gtk-4.1 2.52.6, javascriptcoregtk-4.1 2.52.6,
libsoup-3.0 3.4.4 and alsa 1.2.11. Reproduction steps:
`reports/WINDOWS-HANDOFF.md`, section 1.

`cargo check --tests --offline` passes. Linking the binary needs more memory
than 4 GiB with full debug info, and the linker was killed once (`signal 9`);
with `CARGO_PROFILE_TEST_DEBUG=0` the same link succeeds.

## Result

```
$ cargo test --offline            # src-tauri, VOSK_MODELS_DIR=/tmp/models

Running unittests src/lib.rs    20 passed; 0 failed
Running unittests src/main.rs    0 passed; 0 failed
Running tests/models.rs          7 passed; 0 failed
Running tests/resilience.rs      9 passed; 0 failed
Running tests/speech.rs          5 passed; 0 failed
```

So 41 Rust tests pass, none fail, none are ignored.

`tests/models.rs` is new: `valid_model_dir` accepts only a folder with `am/`
and `conf/`, an empty folder or a file in the model's place is not a model, a
staging folder beside the model is never picked up, every speech language has
a model name, and Windows extended-length paths are shortened.

`tests/speech.rs` runs the real Vosk models on the fixture WAVs, all three
languages, plus the live 48 kHz path, extended-length paths, the quiet-voice
path with automatic gain, and a language switch inside one process
(`switching_the_model_and_restarting_keeps_working`: en-US 100 % and fa-IR 90 %
with the script's vocabulary, a restart on the same model gives the same text,
and every model is read from the local folder). Free decoding of the synthetic Persian fixture
reaches 76 % of the script's words in order; with the script's own vocabulary,
which is how the app listens, it reaches 90 %. The floor is 80 % for the
vocabulary-guided run and 70 % for free decoding (decision D-016).

## Still not covered here

- A real full disk and a file locked by another program: the code paths they
  reach are tested (`tests/resilience.rs`), the operating-system condition
  itself is not reproducible in this sandbox.
- A real process kill: the engine restart and the empty stream are tested, a
  killed process is not.
- An official checksum for the model archives: Vosk does not publish one.
- Anything that needs a window, a microphone or Windows: see
  `reports/WINDOWS-HANDOFF.md`.

## Tests of things that go wrong (`tests/resilience.rs`)

| Test | What it proves |
|---|---|
| `a_damaged_download_leaves_the_working_model_in_place` | A zip that is not a zip gives `download-unreadable`, the working model stays, no `.partial` or `.old` folder is left |
| `a_model_cut_short_is_not_installed` | A zip without the configuration folder gives `model-incomplete` and installs nothing |
| `an_empty_archive_installs_nothing` | An empty zip is refused the same way |
| `a_whole_download_is_installed_and_then_replaced_by_a_whole_one` | A second good download replaces the first with no leftovers |
| `a_folder_that_cannot_be_written_reports_an_error` | A read-only model folder gives a clean error, installs nothing, does not crash |
| `a_missing_model_is_an_error_and_not_a_crash` | `transcribe` on a missing folder returns `model-unreadable` |
| `silence_is_not_mistaken_for_speech` | Three seconds of silence produce no final text |
| `a_stream_cut_in_the_middle_and_restarted_recovers` | A stream cut in the middle closes cleanly; a new recognizer on the whole WAV still works |
| `a_finished_stream_can_be_fed_again_after_a_restart` | Two runs of the same recording give the same text |

To make the unsafe replace of a working model impossible, `install_zip` now
moves the old folder aside and puts it back when the new one cannot take its
place, which is what Windows needs when the folder is in use.
