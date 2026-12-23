# Saying a script out loud, for the speech fixtures
#
# The recordings in `src-tauri/tests/fixtures` are synthetic speech of the
# matching `.txt`. English came from the Windows synthesizer, Spanish from
# Piper. This is the Piper path, so a new language needs only a voice and a
# script:
#
#   pip install --user piper-tts
#   curl -LO https://huggingface.co/rhasspy/piper-voices/resolve/main/fa/fa_IR/amir/medium/fa_IR-amir-medium.onnx
#   curl -LO .../fa_IR-amir-medium.onnx.json
#   python3 scripts/asr/say.py --voice /tmp/piper/fa_IR-amir-medium.onnx \
#       --text src-tauri/tests/fixtures/fa-IR.txt \
#       --out src-tauri/tests/fixtures/fa-IR.wav
#
# Output is 16 kHz, 16-bit mono PCM, which is what Vosk and the tests expect.

import argparse
import pathlib
import subprocess
import sys
import tempfile
import wave

import numpy as np


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--voice", required=True, help="piper .onnx model")
    parser.add_argument("--text", required=True, help="file with the script")
    parser.add_argument("--out", required=True, help="wav to write")
    parser.add_argument("--rate", type=int, default=16000)
    args = parser.parse_args()

    text = pathlib.Path(args.text).read_text(encoding="utf-8").strip()
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        raw = pathlib.Path(tmp.name)
    subprocess.run(
        [sys.executable, "-m", "piper", "--model", args.voice, "--output-file", str(raw)],
        input=text.encode("utf-8"),
        check=True,
    )

    with wave.open(str(raw), "rb") as w:
        rate = w.getframerate()
        samples = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    raw.unlink()

    if rate != args.rate:
        count = int(round(len(samples) * args.rate / rate))
        at = np.linspace(0, len(samples) - 1, count)
        samples = np.interp(at, np.arange(len(samples)), samples).astype(np.int16)

    out = pathlib.Path(args.out)
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(args.rate)
        w.writeframes(samples.tobytes())
    print(f"{out}: {len(samples) / args.rate:.1f} s at {args.rate} Hz")


if __name__ == "__main__":
    main()
