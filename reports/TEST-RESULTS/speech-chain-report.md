# Speech chain report (level C)

Recording -> real Vosk (script vocabulary) -> transcript JSON -> real buffer -> real matcher.
The recordings are synthetic speech of the fixture scripts (see `src-tauri/tests/fixtures/README.md`).
They show the pipeline works; they are not a measure of how well a person is recognized.

| Language | Model | Seconds | WER | CER | Words reached | Heard |
|---|---|---|---|---|---|---|
| en-US | vosk-model-small-en-us-0.15 | 11.38 | 13.8% | 6.2% | 29/29 | good morning everyone today i want to show you how we cut our delivery times in half it started with a simple question where were we actually losing time |
| es-ES | vosk-model-small-es-0.42 | 9.4 | 20.0% | 11.0% | 30/30 | buenos días a todos hoy les quiero mostrar cómo a la mitad nuestros tiempos de entrega todo empezó con una pregunta muy simple dónde estábamos perdiendo tiempo de verdad |
| fa-IR | vosk-model-small-fa-0.42 | 9.52 | 20.7% | 15.4% | 29/31 | سلام به همه امروز نشان نشان دهم که چطور زمان تحویل را نصف کردیم همه چیز با یک پرسش ساده شروع شد زمان را واقعا کجا از دست کردیم |
