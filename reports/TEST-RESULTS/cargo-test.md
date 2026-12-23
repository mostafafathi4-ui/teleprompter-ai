# Rust tests: attempted, blocked by the environment

Date: 2026-12-23. Container: Linux gVisor, 2 cores, 4 GiB.

```
$ cargo test --test speech --no-run      # src-tauri
...
  The system library `glib-2.0` required by crate `glib-sys` was not found.
warning: build failed, waiting for other jobs to finish...
exit=101
```

Rust 1.95 was installed with rustup for this attempt, and the Vosk model
folders were downloaded. The build needs `libglib-2.0`, `libgtk-3`,
`libwebkit2gtk-4.1` and `libasound2`; `apt-get` cannot install them here:

```
$ sudo apt-get install -y libwebkit2gtk-4.1-dev ...
sudo: If sudo is running in a container, you may need to adjust the container configuration to disable the flag.
exit=1
```

So `src-tauri/tests/speech.rs` (four tests: recorded scripts, live 48 kHz
stream, extended-length paths, quiet voice with automatic gain) has **not**
run in this environment. The same speech path is covered at the JS boundary by
`scripts/asr/` against the same WAV files and the same Vosk models.
