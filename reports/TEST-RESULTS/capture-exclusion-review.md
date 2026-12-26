# Screen capture exclusion: code and API review

Date: 2026-12-26. This review needs no Windows machine: it reads the code that
is shipped and the API contract. The runtime check (a window that really stays
out of a capture) still needs Windows — see `reports/WINDOWS-HANDOFF.md`.

## The path the setting takes

1. `src/hooks/useWindowBehavior.ts:34` calls the `set_hidden_from_capture`
   command whenever `settings.hiddenFromCapture` changes.
2. `src-tauri/src/lib.rs:55` — `set_hidden_from_capture`: on Linux it asks the
   GNOME Shell extension (`gnome_shell::set_hidden_from_capture`); on every
   other system it calls `window.set_content_protected(hidden)`.
3. `tauri 2.12.5` (`src/window/mod.rs:1915`) passes it to `tao`.
4. `tao` (`src/platform_impl/windows/window.rs:1052`) calls
   `SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)` when on, and
   `SetWindowDisplayAffinity(hwnd, WDA_NONE)` when off.

The settings window protects itself the same way, from the frontend:
`src/components/SettingsWindow.tsx:78` calls `setContentProtected`.

## What this means

- `WDA_EXCLUDEFROMCAPTURE` hides the window from captures that other processes
  make. The app's own read of the monitor still sees what is behind the window.
  That is what `src-tauri/src/backdrop.rs` and `src-tauri/src/screen_stream.rs`
  use (Windows.Graphics.Capture, and DXGI Desktop Duplication on Windows 10),
  so the see-through backdrop and the hidden window do not fight each other.
- The API needs Windows 10 version 2004 (build 19041) or newer. On an older
  build the call fails.
- **Finding:** `tao` ignores the result (`let _ = SetWindowDisplayAffinity(...)`).
  So on an old build, or if the call fails for any other reason, the window
  stays visible in captures and nothing tells the user. Our command
  `set_hidden_from_capture` always returns `Ok`. The UI shows the switch as on
  while the window is not hidden.
- The setting is not a security guarantee. Capture through a hardware card,
  an HDMI recorder, a camera pointed at the monitor, or a tool that uses a
  path the API does not cover is not affected. The app must not claim more.

## Limits to report after the Windows run

- API: `SetWindowDisplayAffinity` / `WDA_EXCLUDEFROMCAPTURE` only.
- Windows version tested, and whether the call succeeded.
- Capture path tested: GDI screenshot, Windows.Graphics.Capture, or OBS/Zoom.
- Silent failure is possible, so the Windows run must look at the picture, not
  only at the switch.

## Chosen local capture automation (no extra software)

1. GDI path — a PowerShell script that copies the screen with
   `System.Drawing.Bitmap.CopyFromScreen` (BitBlt) and saves a PNG. This covers
   the classic screenshot path.
2. Modern path — a PowerShell/C# helper that grabs one frame through
   `Windows.Graphics.Capture` (the path Snipping Tool and Game Bar use).
3. Optional third path — OBS with a Display Capture source, once with the
   Windows Graphics Capture method and once with the DXGI method, if OBS is
   installed.

Pass criterion for each: in the saved PNG, the window area shows the desktop
behind it and no script text. A saved manual Snipping Tool picture is the
fallback when a helper cannot run.
