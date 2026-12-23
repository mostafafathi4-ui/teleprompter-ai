// Level C speech test: a real recording, decoded by real Vosk, then fed
// through the real transcript buffer and the real matcher.
//
// `scripts/asr/run_asr.py` writes one file per language into
// `scripts/asr/transcripts/`. Each holds the utterances Vosk produced for
// `src-tauri/tests/fixtures/<language>.wav` when decoding only the script's
// words, the way the app sends them as a vocabulary. Nothing here is mocked;
// the only seam is the JSON file between the two runtimes.
//
// Regenerate: python3 scripts/asr/run_asr.py --models /path/to/models
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { afterAll, describe, expect, it } from 'vitest'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { splitWords } from '../../src/lib/segment'
import { normalize } from '../../src/lib/matcher'
import { align } from '../../src/lib/alignment'
import { UtteranceBuffer } from '../../src/lib/utterance'

interface Utterance {
    text: string
    isFinal: boolean
}

interface Transcript {
    language: string
    model: string
    seconds: number
    script: string
    guided: { utterances: Utterance[]; text: string; wer: number; cer: number; words: number }
    plain: { text: string; wer: number }
}

const DIRECTORY = 'scripts/asr/transcripts'
const files = existsSync(DIRECTORY)
    ? readdirSync(DIRECTORY)
          .filter((f) => f.endsWith('.json'))
          .map((f) => join(DIRECTORY, f))
    : []

// The recognizer may end an utterance on a word the script does not have
// (the Persian fixture ends "می‌دادیم" heard as "کردیم"), so the last word
// cannot be required. The marker must reach the end of what was recognized.
const END_TOLERANCE = 3

const results = files.map((file) => {
    const transcript = JSON.parse(readFileSync(file, 'utf8')) as Transcript
    const language = transcript.language
    const scriptWords = splitWords(transcript.script, language).map(normalize).filter(Boolean)
    const buffer = new UtteranceBuffer()
    let position = -1
    const seen: number[] = []
    for (const utterance of transcript.guided.utterances) {
        const window = buffer.feed(utterance.text, utterance.isFinal)
        const spoken = splitWords(window.join(' '), language).map(normalize).filter(Boolean)
        if (!spoken.length) continue
        position = align(scriptWords, spoken, position).position
        seen.push(position)
    }
    return { transcript, scriptWords, position, seen }
})

describe('real Vosk output through the real matcher (level C)', () => {
    it('has recordings to check', () => {
        expect(files.length).toBeGreaterThan(0)
    })

    for (const { transcript, scriptWords, position, seen } of results) {
        it(`follows the ${transcript.language} recording to the end`, () => {
            // The heard words must carry the marker to the last script word
            expect(seen.length).toBeGreaterThan(0)
            expect(position).toBeGreaterThanOrEqual(scriptWords.length - 1 - END_TOLERANCE)
            expect(position).toBeLessThan(scriptWords.length)
        })

        it(`keeps its place on the ${transcript.language} recording`, () => {
            // No step may go backwards on a straight read, and no single step
            // may jump over more than a quarter of the script
            for (let i = 1; i < seen.length; i++)
                expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1])
            for (let i = 1; i < seen.length; i++) {
                expect(seen[i] - seen[i - 1]).toBeLessThan(Math.ceil(scriptWords.length / 4))
            }
        })
    }
})

afterAll(() => {
    if (process.env.ALIGN_REPORT !== '1' || !results.length) return
    const data = {
        generatedAt: new Date().toISOString(),
        level: 'C (recording -> Vosk -> transcript JSON -> buffer -> matcher)',
        languages: results.map((r) => ({
            language: r.transcript.language,
            model: r.transcript.model,
            seconds: r.transcript.seconds,
            wer: r.transcript.guided.wer,
            cer: r.transcript.guided.cer,
            words: r.transcript.guided.words,
            reached: r.position + 1,
            scriptWords: r.scriptWords.length,
            heard: r.transcript.guided.text,
        })),
    }
    mkdirSync('reports/TEST-RESULTS', { recursive: true })
    writeFileSync(
        'reports/TEST-RESULTS/speech-chain-report.json',
        `${JSON.stringify(data, null, 2)}\n`,
    )
    const lines = [
        '# Speech chain report (level C)',
        '',
        'Recording -> real Vosk (script vocabulary) -> transcript JSON -> real buffer -> real matcher.',
        'The recordings are synthetic speech of the fixture scripts (see `src-tauri/tests/fixtures/README.md`).',
        'They show the pipeline works; they are not a measure of how well a person is recognized.',
        '',
        '| Language | Model | Seconds | WER | CER | Words reached | Heard |',
        '|---|---|---|---|---|---|---|',
        ...data.languages.map(
            (l) =>
                `| ${l.language} | ${l.model} | ${l.seconds} | ${(l.wer * 100).toFixed(1)}% | ${(l.cer * 100).toFixed(1)}% | ${l.reached}/${l.scriptWords} | ${l.heard} |`,
        ),
        '',
    ]
    writeFileSync('reports/TEST-RESULTS/speech-chain-report.md', lines.join('\n'))
})
