# Rust tests: run in this sandbox

Date: 2026-12-24. Container: Linux gVisor, 2–8 cores, 4–8 GiB, no root, no `apt-get`.

## How the build was made possible

`apt-get` is blocked here, so the native libraries came from Ubuntu's own
archive: `Packages.xz` for `noble` and `noble-updates` (main, universe) was
downloaded, dependencies were resolved recursively, 418 `.deb` files were
unpacked with `dpkg-deb -x` into `/tmp/uidx/sysroot`, and the `/usr` paths
inside the `.pc` files were rewritten to that root. `pkg-config` then reports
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
Running tests/speech.rs          4 passed; 0 failed
```

So 31 Rust tests pass, none fail, none are ignored.

`tests/models.rs` is new: `valid_model_dir` accepts only a folder with `am/`
and `conf/`, an empty folder or a file in the model's place is not a model, a
staging folder beside the model is never picked up, every speech language has
a model name, and Windows extended-length paths are shortened.

`tests/speech.rs` runs the real Vosk models on the fixture WAVs, all three
languages, plus the live 48 kHz path, extended-length paths and the quiet-voice
path with automatic gain. Free decoding of the synthetic Persian fixture
reaches 76 % of the script's words in order; with the script's own vocabulary,
which is how the app listens, it reaches 90 %. The floor is 80 % for the
vocabulary-guided run and 70 % for free decoding (decision D-016).

## Still not covered here

- A locked model file, a full disk and a real crash: not reproducible in this
  sandbox.
- An official checksum for the model archives: Vosk does not publish one.
- Anything that needs a window, a microphone or Windows: see
  `reports/WINDOWS-HANDOFF.md`.
