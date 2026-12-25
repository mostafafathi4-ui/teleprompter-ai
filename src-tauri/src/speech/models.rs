//! Vosk language models: one small model per speech language, downloaded on
//! first use into the app's data folder.

use serde::Serialize;
use std::io::Read;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter, Manager};

/// Speech language -> model name on alphacephei.com
pub fn model_name(language: &str) -> Option<&'static str> {
    Some(match language {
        "en-US" => "vosk-model-small-en-us-0.15",
        "es-ES" => "vosk-model-small-es-0.42",
        "fr-FR" => "vosk-model-small-fr-0.22",
        "de-DE" => "vosk-model-small-de-0.15",
        "it-IT" => "vosk-model-small-it-0.22",
        "pt-BR" => "vosk-model-small-pt-0.3",
        "ja-JP" => "vosk-model-small-ja-0.22",
        "zh-CN" => "vosk-model-small-cn-0.22",
        "ko-KR" => "vosk-model-small-ko-0.22",
        "fa-IR" => "vosk-model-small-fa-0.42",
        _ => return None,
    })
}

pub fn models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(plain_path(
        app.path()
            .app_data_dir()
            .map_err(|e| e.to_string())?
            .join("models"),
    ))
}

/// Drops the `\\?\` prefix of Windows extended-length paths. Tauri returns
/// the resource folder in that form and Vosk cannot open a model there.
pub fn plain_path(path: PathBuf) -> PathBuf {
    let text = path.to_string_lossy();
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        return PathBuf::from(format!(r"\\{rest}"));
    }
    match text.strip_prefix(r"\\?\") {
        Some(rest) => PathBuf::from(rest.to_string()),
        None => path,
    }
}

/// Whether a folder holds a whole Vosk model. Every model ships an acoustic
/// model and its configuration; a download that stopped halfway, a failed
/// unpack or a folder cut short by a full disk has neither.
pub fn valid_model_dir(dir: &Path) -> bool {
    dir.join("am").is_dir() && dir.join("conf").is_dir()
}

/// Folder of the model if it is installed in `dir` and complete
pub fn installed_model(dir: &Path, language: &str) -> Option<PathBuf> {
    let path = dir.join(model_name(language)?);
    valid_model_dir(&path).then_some(path)
}

/// The model for a language, whether it shipped with the app (English) or
/// was downloaded later
pub fn find_model(app: &AppHandle, language: &str) -> Result<Option<PathBuf>, String> {
    if let Ok(resources) = app.path().resource_dir() {
        if let Some(path) = installed_model(&plain_path(resources).join("models"), language) {
            return Ok(Some(path));
        }
    }
    Ok(installed_model(&models_dir(app)?, language))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelStatus {
    installed: bool,
}

#[tauri::command]
pub fn speech_model_status(app: AppHandle, language: String) -> Result<ModelStatus, String> {
    Ok(ModelStatus {
        installed: find_model(&app, &language)?.is_some(),
    })
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DownloadProgress {
    language: String,
    received: u64,
    total: u64,
}

/// Downloads and unpacks the model for a language, reporting progress with
/// `model-download` events
#[tauri::command]
pub async fn download_speech_model(app: AppHandle, language: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || download(&app, &language))
        .await
        .map_err(|e| e.to_string())?
}

/// How many times a download is tried before the user is told it failed
const ATTEMPTS: usize = 2;

fn download(app: &AppHandle, language: &str) -> Result<(), String> {
    let name = model_name(language).ok_or("Unsupported language")?;
    if find_model(app, language)?.is_some() {
        return Ok(());
    }
    let dir = models_dir(app)?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("model-folder: {e}"))?;

    // A lost connection or a server that dropped the file is worth one more
    // try before the download card offers the user a retry
    let mut last = String::new();
    for attempt in 1..=ATTEMPTS {
        match fetch_zip(app, language, name, &dir) {
            Ok(()) => return Ok(()),
            Err(error) => {
                last = error;
                if attempt < ATTEMPTS {
                    std::thread::sleep(std::time::Duration::from_secs(2));
                }
            }
        }
    }
    Err(last)
}

/// Fetches the model's zip, unpacks it next to the final folder, checks that it
/// is whole, and only then puts it in place, so an interrupted or damaged
/// download never replaces a working model and never looks installed
fn fetch_zip(app: &AppHandle, language: &str, name: &str, dir: &Path) -> Result<(), String> {
    let url = format!("https://alphacephei.com/vosk/models/{name}.zip");
    let response = ureq::get(&url)
        .call()
        .map_err(|e| format!("download: {e}"))?;
    let total = response
        .headers()
        .get("content-length")
        .and_then(|v| v.to_str().ok()?.parse().ok())
        .unwrap_or(0);
    let mut reader = response.into_body().into_reader();

    let mut bytes = Vec::with_capacity(total as usize);
    let mut buffer = [0u8; 64 * 1024];
    let mut last_report = 0u64;
    loop {
        let read = reader
            .read(&mut buffer)
            .map_err(|e| format!("download: {e}"))?;
        if read == 0 {
            break;
        }
        bytes.extend_from_slice(&buffer[..read]);
        let received = bytes.len() as u64;
        // About every megabyte is plenty for a progress bar
        if received - last_report > 1 << 20 || received == total {
            last_report = received;
            let _ = app.emit(
                "model-download",
                DownloadProgress {
                    language: language.to_string(),
                    received,
                    total,
                },
            );
        }
    }
    // A file shorter than the server announced was cut off mid-transfer
    if total > 0 && bytes.len() as u64 != total {
        return Err("download-incomplete".to_string());
    }

    install_zip(bytes, dir, name)
}

/// Unpacks a downloaded model, checks that it is whole, and only then puts it
/// in place. A damaged zip, a folder that cannot be written, or a model cut
/// short by a full disk leaves no half model behind and never replaces one that
/// works: the old folder is moved aside first and put back if the new one
/// cannot take its place (Windows refuses to replace a folder in use).
pub fn install_zip(bytes: Vec<u8>, dir: &Path, name: &str) -> Result<(), String> {
    let staging = dir.join(format!(".{name}.partial"));
    let _ = std::fs::remove_dir_all(&staging);
    zip::ZipArchive::new(std::io::Cursor::new(bytes))
        .map_err(|e| format!("download-unreadable: {e}"))?
        .extract(&staging)
        .map_err(|e| {
            let _ = std::fs::remove_dir_all(&staging);
            format!("download-unreadable: {e}")
        })?;
    let unpacked = staging.join(name);
    if !valid_model_dir(&unpacked) {
        let _ = std::fs::remove_dir_all(&staging);
        return Err("model-incomplete".to_string());
    }

    let final_dir = dir.join(name);
    let backup = dir.join(format!(".{name}.old"));
    let _ = std::fs::remove_dir_all(&backup);
    let had_old = final_dir.exists();
    if had_old {
        if let Err(e) = std::fs::rename(&final_dir, &backup) {
            let _ = std::fs::remove_dir_all(&staging);
            return Err(format!("model-folder: {e}"));
        }
    }
    if let Err(e) = std::fs::rename(&unpacked, &final_dir) {
        if had_old {
            let _ = std::fs::rename(&backup, &final_dir);
        }
        let _ = std::fs::remove_dir_all(&staging);
        return Err(format!("model-folder: {e}"));
    }
    let _ = std::fs::remove_dir_all(&backup);
    let _ = std::fs::remove_dir_all(&staging);
    Ok(())
}
