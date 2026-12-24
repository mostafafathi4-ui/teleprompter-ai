//! The speech model folder: a model counts as installed only when it is
//! whole, so a download that stopped halfway is fetched again instead of
//! being used, and a downloaded model never replaces a working one until it
//! has been checked.

use std::path::PathBuf;
use vocal_teleprompter_lib::speech::models::{
    installed_model, model_name, plain_path, valid_model_dir,
};

/// A folder of its own for each test, removed when the test ends
struct TempDir(PathBuf);

impl TempDir {
    fn new(name: &str) -> Self {
        let path =
            std::env::temp_dir().join(format!("vocal-models-test-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&path);
        std::fs::create_dir_all(&path).unwrap();
        Self(path)
    }

    fn path(&self) -> &std::path::Path {
        &self.0
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

fn model(language: &str) -> PathBuf {
    PathBuf::from(model_name(language).expect("a supported language"))
}

/// Writes the two folders every whole Vosk model has
fn write_model(dir: &std::path::Path) {
    std::fs::create_dir_all(dir.join("am")).unwrap();
    std::fs::create_dir_all(dir.join("conf")).unwrap();
}

#[test]
fn every_speech_language_has_a_model_name() {
    for language in [
        "en-US", "es-ES", "fr-FR", "de-DE", "it-IT", "pt-BR", "ja-JP", "zh-CN", "ko-KR", "fa-IR",
    ] {
        let name = model_name(language).unwrap_or_else(|| panic!("no model for {language}"));
        assert!(name.starts_with("vosk-model-small-"), "{name}");
    }
    assert_eq!(model_name("fa-IR"), Some("vosk-model-small-fa-0.42"));
    assert_eq!(model_name("xx-XX"), None);
}

#[test]
fn a_whole_model_counts_as_installed() {
    let dir = TempDir::new("whole");
    write_model(&dir.path().join(model("fa-IR")));
    assert!(valid_model_dir(&dir.path().join(model("fa-IR"))));
    assert_eq!(
        installed_model(dir.path(), "fa-IR"),
        Some(dir.path().join(model("fa-IR")))
    );
}

#[test]
fn an_incomplete_model_does_not_count_as_installed() {
    let dir = TempDir::new("partial");
    let partial = dir.path().join(model("fa-IR"));
    // The acoustic model is the big part: a download can stop before it
    std::fs::create_dir_all(partial.join("conf")).unwrap();
    assert!(!valid_model_dir(&partial));
    assert_eq!(installed_model(dir.path(), "fa-IR"), None);
}

#[test]
fn an_empty_folder_is_not_a_model() {
    let dir = TempDir::new("empty");
    std::fs::create_dir_all(dir.path().join(model("en-US"))).unwrap();
    assert_eq!(installed_model(dir.path(), "en-US"), None);
}

#[test]
fn only_files_named_am_and_conf_count() {
    let dir = TempDir::new("files");
    let path = dir.path().join("model");
    std::fs::create_dir_all(&path).unwrap();
    // The same names as plain files are not the folders Vosk needs
    std::fs::write(path.join("am"), b"").unwrap();
    std::fs::write(path.join("conf"), b"").unwrap();
    assert!(!valid_model_dir(&path));
}

#[test]
fn a_staging_folder_beside_the_model_is_not_used() {
    let dir = TempDir::new("staging");
    // What an interrupted download leaves behind
    write_model(&dir.path().join(".vosk-model-small-en-us-0.15.partial"));
    assert_eq!(installed_model(dir.path(), "en-US"), None);
}

#[test]
fn windows_extended_length_paths_are_shortened() {
    assert_eq!(
        plain_path(PathBuf::from(r"\\?\C:\Users\me\AppData\models")),
        PathBuf::from(r"C:\Users\me\AppData\models")
    );
    assert_eq!(
        plain_path(PathBuf::from(r"\\?\UNC\server\share\models")),
        PathBuf::from(r"\\server\share\models")
    );
    // A path that is already plain stays as it is
    let plain = PathBuf::from(r"C:\Users\me\models");
    assert_eq!(plain_path(plain.clone()), plain);
}
