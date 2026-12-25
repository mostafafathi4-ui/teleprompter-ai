//! What happens when things go wrong: a damaged or unreadable download, a
//! folder that cannot be written, a stream that stops in the middle, silence
//! instead of a voice, and a missing model.
//!
//! These are the failures that were named in phase 9. A real disk that is full
//! and a real file locked by another program are not available in a build
//! container; the branches they reach are the same ones a damaged zip and a
//! read-only folder reach, and those are the branches tested here.

use std::io::Write;
use std::path::{Path, PathBuf};
use vocal_teleprompter_lib::speech::models::{
    install_zip, installed_model, model_name, valid_model_dir,
};
use vocal_teleprompter_lib::speech::{transcribe, Transcriber};

const NAME: &str = "vosk-model-small-en-us-0.15";

/// A folder of its own for each test, removed when the test ends
struct TempDir(PathBuf);

impl TempDir {
    fn new(name: &str) -> Self {
        let path =
            std::env::temp_dir().join(format!("vocal-fault-test-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&path);
        std::fs::create_dir_all(&path).unwrap();
        Self(path)
    }

    fn path(&self) -> &Path {
        &self.0
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        // Make the folder writable again so it can be removed
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&self.0, std::fs::Permissions::from_mode(0o755));
        }
        let _ = std::fs::remove_dir_all(&self.0);
    }
}

/// A zip holding `entries`, as the server sends a model
fn zip_of(entries: &[(&str, &[u8])]) -> Vec<u8> {
    let mut bytes = std::io::Cursor::new(Vec::new());
    {
        let mut writer = zip::ZipWriter::new(&mut bytes);
        let options: zip::write::SimpleFileOptions = zip::write::SimpleFileOptions::default();
        for (name, body) in entries {
            writer.start_file(*name, options).unwrap();
            writer.write_all(body).unwrap();
        }
        writer.finish().unwrap();
    }
    bytes.into_inner()
}

/// A zip that holds a whole model under `NAME`
fn whole_model_zip() -> Vec<u8> {
    zip_of(&[
        (&format!("{NAME}/am/final.mdl"), b"acoustic model"),
        (&format!("{NAME}/conf/mfcc.conf"), b"configuration"),
    ])
}

fn write_whole_model(dir: &Path) {
    std::fs::create_dir_all(dir.join("am")).unwrap();
    std::fs::create_dir_all(dir.join("conf")).unwrap();
    std::fs::write(dir.join("am").join("final.mdl"), b"acoustic model").unwrap();
}

#[test]
fn a_damaged_download_leaves_the_working_model_in_place() {
    let dir = TempDir::new("damaged");
    write_whole_model(&dir.path().join(NAME));
    assert!(installed_model(dir.path(), "en-US").is_some());

    // What a connection that dropped in the middle hands over, or a disk that
    // filled up while the zip was being fetched
    let error = install_zip(b"PK\x03\x04 not really a zip".to_vec(), dir.path(), NAME).unwrap_err();
    assert!(error.starts_with("download-unreadable"), "{error}");
    assert!(
        installed_model(dir.path(), "en-US").is_some(),
        "the working model was replaced or removed"
    );
    // Nothing half-written is left next to it
    for leftover in [format!(".{NAME}.partial"), format!(".{NAME}.old")] {
        assert!(
            !dir.path().join(&leftover).exists(),
            "{leftover} left behind"
        );
    }
}

#[test]
fn a_model_cut_short_is_not_installed() {
    let dir = TempDir::new("short");
    // The download stopped before the configuration was in the zip
    let bytes = zip_of(&[(&format!("{NAME}/am/final.mdl"), b"acoustic model")]);
    let error = install_zip(bytes, dir.path(), NAME).unwrap_err();
    assert_eq!(error, "model-incomplete");
    assert_eq!(installed_model(dir.path(), "en-US"), None);
    assert!(!dir.path().join(format!(".{NAME}.partial")).exists());
}

#[test]
fn an_empty_archive_installs_nothing() {
    let dir = TempDir::new("empty");
    let error = install_zip(zip_of(&[]), dir.path(), NAME).unwrap_err();
    assert_eq!(error, "model-incomplete");
    assert!(!dir.path().join(NAME).exists());
}

#[test]
fn a_whole_download_is_installed_and_then_replaced_by_a_whole_one() {
    let dir = TempDir::new("swap");
    install_zip(whole_model_zip(), dir.path(), NAME).unwrap();
    let installed = installed_model(dir.path(), "en-US").expect("installed");
    assert!(valid_model_dir(&installed));

    // A second download of a whole model must land as well, with no leftovers
    install_zip(whole_model_zip(), dir.path(), NAME).unwrap();
    assert!(installed_model(dir.path(), "en-US").is_some());
    assert!(!dir.path().join(format!(".{NAME}.old")).exists());
    assert!(!dir.path().join(format!(".{NAME}.partial")).exists());
}

#[cfg(unix)]
#[test]
fn a_folder_that_cannot_be_written_reports_an_error() {
    use std::os::unix::fs::PermissionsExt;
    let dir = TempDir::new("readonly");
    // Read and enter, but no writing: what a protected folder or a full disk
    // looks like to the app
    std::fs::set_permissions(dir.path(), std::fs::Permissions::from_mode(0o555)).unwrap();

    let error = install_zip(whole_model_zip(), dir.path(), NAME).unwrap_err();
    assert!(
        error.starts_with("download-unreadable") || error.starts_with("model-folder"),
        "{error}"
    );
    assert_eq!(installed_model(dir.path(), "en-US"), None);

    std::fs::set_permissions(dir.path(), std::fs::Permissions::from_mode(0o755)).unwrap();
}

#[test]
fn a_missing_model_is_an_error_and_not_a_crash() {
    let missing = Path::new("/nonexistent/vocal-model");
    assert_eq!(
        transcribe(missing, &[], None).unwrap_err(),
        "model-unreadable"
    );
}

/// Where the test models are, when the machine has them
fn models_dir() -> Option<PathBuf> {
    let dir = std::env::var("VOSK_MODELS_DIR").ok()?;
    let path = Path::new(&dir).join(model_name("en-US")?);
    path.is_dir().then_some(path)
}

fn samples() -> Vec<i16> {
    let path = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests")
        .join("fixtures")
        .join("en-US.wav");
    let bytes = std::fs::read(path).unwrap();
    let mut at = 12;
    while at + 8 <= bytes.len() {
        let id = &bytes[at..at + 4];
        let size = u32::from_le_bytes(bytes[at + 4..at + 8].try_into().unwrap()) as usize;
        if id == b"data" {
            return bytes[at + 8..(at + 8 + size).min(bytes.len())]
                .chunks_exact(2)
                .map(|b| i16::from_le_bytes([b[0], b[1]]))
                .collect();
        }
        at += 8 + size + (size & 1);
    }
    panic!("no data chunk");
}

#[test]
fn silence_is_not_mistaken_for_speech() {
    let Some(model_dir) = models_dir() else {
        eprintln!("VOSK_MODELS_DIR not set, skipping silence test");
        return;
    };
    let model = vosk::Model::new(model_dir.to_string_lossy()).expect("model");
    let mut transcriber = Transcriber::new(&model, None).unwrap();
    // Three seconds of a microphone that is open but hears nothing
    let silence = vec![0i16; 16_000 * 3];
    for chunk in silence.chunks(4000) {
        if let Some((text, is_final)) = transcriber.feed(chunk) {
            assert!(
                text.trim().is_empty(),
                "silence produced {is_final}: {text:?}"
            );
        }
    }
    assert_eq!(transcriber.finish().trim(), "");
}

#[test]
fn a_stream_cut_in_the_middle_and_restarted_recovers() {
    let Some(model_dir) = models_dir() else {
        eprintln!("VOSK_MODELS_DIR not set, skipping cut stream test");
        return;
    };
    let model = vosk::Model::new(model_dir.to_string_lossy()).expect("model");
    let samples = samples();

    // The microphone stops halfway through the sentence
    let mut cut = Transcriber::new(&model, None).unwrap();
    for chunk in samples[..samples.len() / 2].chunks(4000) {
        let _ = cut.feed(chunk);
    }
    // Closing the cut stream must return, whatever it heard, without panicking
    let partial = cut.finish();
    assert!(partial.is_empty() || !partial.trim().is_empty());

    // A controlled restart: a new recognizer on a whole stream still works
    let text = transcribe(&model_dir, &samples, None).unwrap();
    assert!(
        text.split_whitespace().count() >= 4,
        "the restarted recognizer heard only {text:?}"
    );
}

#[test]
fn a_finished_stream_can_be_fed_again_after_a_restart() {
    let Some(model_dir) = models_dir() else {
        eprintln!("VOSK_MODELS_DIR not set, skipping restart test");
        return;
    };
    let model = vosk::Model::new(model_dir.to_string_lossy()).expect("model");
    let samples = samples();
    let first = transcribe(&model_dir, &samples, None).unwrap();
    // The engine is restarted for the next session, with no state carried over
    let second = transcribe(&model_dir, &samples, None).unwrap();
    assert_eq!(first, second);
    assert!(!first.trim().is_empty());
    drop(model);
}
