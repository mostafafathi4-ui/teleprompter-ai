#!/usr/bin/env python3
"""Level B/C speech test: real Vosk, real recordings, the app's own settings.

Every `src-tauri/tests/fixtures/<language>.wav` is decoded twice, the way the
Rust test does it:
  1. plain model,
  2. model limited to the script's words (the grammar the app sends).
The text of each utterance is written to `scripts/asr/transcripts/<language>.json`
together with WER and CER against the script. `scripts/asr/transcripts.test.ts`
then replays the same text through the real TypeScript matcher, so the chain
audio -> Vosk -> matcher is tested end to end without a mock anywhere.

Usage:
    python3 scripts/asr/run_asr.py --models /path/to/models \
        --fixtures src-tauri/tests/fixtures --out scripts/asr/transcripts
"""

import argparse
import hashlib
import json
import pathlib
import sys
import wave

import vosk

# 0.25 s of 16 kHz audio per step, the same chunk the Rust transcriber uses
CHUNK = 4000


def read_wav(path: pathlib.Path):
    with wave.open(str(path), "rb") as w:
        rate = w.getframerate()
        channels = w.getnchannels()
        width = w.getsampwidth()
        frames = w.readframes(w.getnframes())
    if (rate, channels, width) != (16000, 1, 2):
        raise SystemExit(f"{path}: expected 16 kHz mono 16-bit PCM, got {rate} Hz {channels} ch {width * 8} bit")
    return frames


def script_words(text: str):
    return [w for w in text.split() if any(c.isalnum() for c in w)]


def grammar(words):
    """Same phrases the Rust `grammar` function builds: each run of three
    consecutive words plus each word alone, lowercased and cleaned."""
    clean = []
    for w in words:
        kept = "".join(c for c in w.lower() if c.isalnum() or c == "'")
        if kept:
            clean.append(kept)
    phrases = [" ".join(clean[i : i + 3]) for i in range(len(clean) - 2)]
    phrases += clean
    seen, out = set(), []
    for p in phrases:
        if p not in seen:
            seen.add(p)
            out.append(p)
    return out


def decode(model, frames, vocabulary=None):
    """Returns the utterance list exactly as the app receives it: partial
    results that grow, and a final result when Vosk closes an utterance."""
    rec = vosk.KaldiRecognizer(model, 16000)
    if vocabulary:
        phrases = [p for p in grammar(vocabulary)]
        if phrases:
            rec.SetGrammar(json.dumps(phrases + ["[unk]"], ensure_ascii=False))
    utterances = []
    partial = ""
    for at in range(0, len(frames), CHUNK * 2):
        chunk = frames[at : at + CHUNK * 2]
        if rec.AcceptWaveform(chunk):
            text = strip_unknown(json.loads(rec.Result()).get("text", ""))
            partial = ""
            if text:
                utterances.append({"text": text, "isFinal": True})
        else:
            text = strip_unknown(json.loads(rec.PartialResult()).get("partial", ""))
            if text and text != partial:
                partial = text
                utterances.append({"text": text, "isFinal": False})
    text = strip_unknown(json.loads(rec.FinalResult()).get("text", ""))
    if text:
        utterances.append({"text": text, "isFinal": True})
    return utterances


def strip_unknown(text):
    return " ".join(w for w in text.split() if w != "[unk]")


def tokens(text):
    return [w.lower() for w in text.split() if any(c.isalnum() for c in w)]


def word_errors(expected, heard):
    """Edit distance over words: substitutions + deletions + insertions."""
    prev = list(range(len(heard) + 1))
    for i, e in enumerate(expected, 1):
        row = [i]
        for j, h in enumerate(heard, 1):
            row.append(min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (e != h)))
        prev = row
    return prev[-1]


def char_errors(expected, heard):
    a, b = expected.replace(" ", ""), heard.replace(" ", "")
    prev = list(range(len(b) + 1))
    for i, e in enumerate(a, 1):
        row = [i]
        for j, h in enumerate(b, 1):
            row.append(min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (e != h)))
        prev = row
    return prev[-1]


def scores(expected_text, heard_text):
    expected, heard = tokens(expected_text), tokens(heard_text)
    wer = word_errors(expected, heard) / max(1, len(expected))
    cer = char_errors(expected_text, heard_text) / max(1, len(expected_text.replace(" ", "")))
    return {"wer": round(wer, 4), "cer": round(cer, 4), "words": len(expected)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--models", required=True, help="folder with unpacked vosk-model-small-* folders")
    parser.add_argument("--fixtures", default="src-tauri/tests/fixtures")
    parser.add_argument("--out", default="scripts/asr/transcripts")
    parser.add_argument("--language", action="append", help="only these languages")
    args = parser.parse_args()

    vosk.SetLogLevel(-1)
    models = pathlib.Path(args.models)
    fixtures = pathlib.Path(args.fixtures)
    out = pathlib.Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    # The model folder name is the same one src-tauri/src/speech/models.rs uses
    sys.path.insert(0, str(pathlib.Path(__file__).parent))
    from model_names import MODEL_NAMES

    report = {"engine": "vosk", "voskVersion": vosk.__version__ if hasattr(vosk, "__version__") else "unknown", "languages": {}}
    failed = False
    for wav in sorted(fixtures.glob("*.wav")):
        language = wav.stem
        if args.language and language not in args.language:
            continue
        text_path = wav.with_suffix(".txt")
        if not text_path.exists():
            print(f"{language}: no {text_path.name}, skipped")
            continue
        name = MODEL_NAMES.get(language)
        if not name:
            print(f"{language}: no Vosk model for this language, skipped")
            continue
        directory = models / name
        if not (directory / "am").exists():
            print(f"{language}: model missing at {directory}, skipped")
            failed = True
            continue

        script = text_path.read_text(encoding="utf-8").strip()
        frames = read_wav(wav)
        model = vosk.Model(str(directory))
        plain = decode(model, frames)
        guided = decode(model, frames, script_words(script))

        def joined(utterances):
            return " ".join(u["text"] for u in utterances if u["isFinal"])

        entry = {
            "language": language,
            "model": name,
            "modelDir": str(directory),
            "wav": str(wav),
            "wavSha256": hashlib.sha256(wav.read_bytes()).hexdigest(),
            "seconds": round(len(frames) / 2 / 16000, 2),
            "script": script,
            "plain": {"utterances": plain, "text": joined(plain), **scores(script, joined(plain))},
            "guided": {"utterances": guided, "text": joined(guided), **scores(script, joined(guided))},
        }
        (out / f"{language}.json").write_text(json.dumps(entry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        report["languages"][language] = {
            "model": name,
            "seconds": entry["seconds"],
            "plain": {k: entry["plain"][k] for k in ("wer", "cer", "words")},
            "guided": {k: entry["guided"][k] for k in ("wer", "cer", "words")},
            "guidedText": entry["guided"]["text"],
        }
        print(f"{language}: plain WER {entry['plain']['wer']:.1%}, guided WER {entry['guided']['wer']:.1%}")
        print(f"  guided: {entry['guided']['text']}")

    if not report["languages"]:
        print("no fixture was decoded")
        return 1
    pathlib.Path("reports/TEST-RESULTS").mkdir(parents=True, exist_ok=True)
    pathlib.Path("reports/TEST-RESULTS/asr-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
