# Mirrors `model_name` in src-tauri/src/speech/models.rs. Kept as a plain
# table so the Python harness and the app cannot drift silently:
# scripts/asr/model_names.test.ts compares the two lists.
MODEL_NAMES = {
    "en-US": "vosk-model-small-en-us-0.15",
    "es-ES": "vosk-model-small-es-0.42",
    "fr-FR": "vosk-model-small-fr-0.22",
    "de-DE": "vosk-model-small-de-0.15",
    "it-IT": "vosk-model-small-it-0.22",
    "pt-BR": "vosk-model-small-pt-0.3",
    "ja-JP": "vosk-model-small-ja-0.22",
    "zh-CN": "vosk-model-small-cn-0.22",
    "ko-KR": "vosk-model-small-ko-0.22",
    "fa-IR": "vosk-model-small-fa-0.42",
}
