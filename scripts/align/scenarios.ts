// Deterministic alignment scenarios. Same script and same utterances on every
// run, so a failure can be reproduced exactly.
import { wordAt, type Scenario } from './harness'

const EN_SCRIPT =
    'Good morning everyone. Today I want to show you how we cut our delivery times in half. ' +
    'It started with a simple question: where were we actually losing time? ' +
    'We start with the plan, then the budget, then the schedule. ' +
    'And when the numbers changed, we went back to the plan again and rewrote it. ' +
    'That is how we cut our delivery times in half.'

const EN_LAST = wordAt(EN_SCRIPT, 'en-US', 'half', 2)

const FA_SCRIPT =
    'سلام به همه. امروز می‌خواهم نشان دهم که چطور زمان تحویل را نصف کردیم. ' +
    'همه چیز با یک پرسش ساده شروع شد: کجا واقعاً وقت از دست می‌دادیم؟ ' +
    'با برنامه شروع کردیم، بعد بودجه، بعد زمان‌بندی. ' +
    'و وقتی اعداد عوض شد، دوباره به برنامه برگشتیم و آن را بازنویسی کردیم.'

const FA_LAST = wordAt(FA_SCRIPT, 'fa-IR', 'کردیم', 3)

const MIXED_SCRIPT =
    'امروز درباره‌ی API و roadmap حرف می‌زنیم. ' +
    'تیم ما release را دو هفته جلوتر انداخت و نتیجه بهتر شد.'

const MIXED_LAST = wordAt(MIXED_SCRIPT, 'fa-IR', 'شد')

const CUE_SCRIPT = 'Good morning [smile] everyone. [pause 2 seconds] Today we start with the plan.'

const utterance = (text: string) => ({ text, isFinal: true as const })

export const SCENARIOS: Scenario[] = [
    {
        name: 'read-through',
        kind: 'baseline',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [EN_SCRIPT].map(utterance),
        expected: EN_LAST,
    },
    {
        name: 'read-in-sentences',
        kind: 'baseline',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: EN_SCRIPT.split(/(?<=\.)\s+/).map(utterance),
        expected: EN_LAST,
    },
    {
        name: 'short-pause-keeps-position',
        kind: 'pause',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [
            utterance(
                'Good morning everyone. Today I want to show you how we cut our delivery times',
            ),
            utterance(''),
            utterance('   '),
        ],
        expected: wordAt(EN_SCRIPT, 'en-US', 'times'),
    },
    {
        name: 'repeated-phrase-does-not-jump',
        kind: 'repetition',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [utterance('We start with the plan, then the budget')],
        expected: wordAt(EN_SCRIPT, 'en-US', 'budget'),
    },
    {
        name: 'single-word-never-moves-far',
        kind: 'repetition',
        language: 'en-US',
        script: EN_SCRIPT,
        // "plan" also appears 12 words later; one word alone must not move us
        utterances: [utterance('Good morning everyone'), utterance('plan')],
        expected: 2,
    },
    {
        name: 'skipped-words',
        kind: 'skip',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [
            utterance('Good morning everyone. Today I want to show you how we cut times in half'),
            utterance('It started with a simple question where were losing time'),
        ],
        expected: wordAt(EN_SCRIPT, 'en-US', 'time'),
    },
    {
        name: 'ad-lib-words',
        kind: 'ad-lib',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [
            utterance('Good morning everyone. Today, and this is important, I want to show you'),
            utterance('how we cut our delivery times in half, believe me'),
        ],
        expected: wordAt(EN_SCRIPT, 'en-US', 'half'),
    },
    {
        name: 'retake-previous-sentence',
        kind: 'retake',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [
            utterance(
                'Good morning everyone. Today I want to show you how we cut our delivery times in half.',
            ),
            utterance('Good morning everyone. Today I want to show you'),
        ],
        expected: wordAt(EN_SCRIPT, 'en-US', 'you'),
    },
    {
        name: 'misheard-words',
        kind: 'asr-error',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [
            utterance(
                'good morning every one today i want to show how we cut our delivry times in half',
            ),
            utterance('it started with simple question where were we actualy loosing time'),
        ],
        expected: wordAt(EN_SCRIPT, 'en-US', 'time'),
    },
    {
        name: 'cue-words-never-matched',
        kind: 'cue',
        language: 'en-US',
        script: CUE_SCRIPT,
        // The recognizer reports the cue too; it must not move the position
        utterances: [utterance('smile everyone pause two seconds today we start with the plan')],
        expected: wordAt(CUE_SCRIPT, 'en-US', 'plan'),
    },
    {
        name: 'persian-read-through',
        kind: 'persian',
        language: 'fa-IR',
        script: FA_SCRIPT,
        utterances: [utterance(FA_SCRIPT)],
        expected: FA_LAST,
    },
    {
        name: 'persian-as-recognizer-writes-it',
        kind: 'persian',
        language: 'fa-IR',
        script: FA_SCRIPT,
        // No zero-width non-joiner, another shape of yeh and kaf
        utterances: [
            utterance('سلام به همه امروز مي خواهم نشان دهم كه چطور زمان تحويل را نصف كرديم'),
            utterance('با برنامه شروع كرديم بعد بودجه بعد زمان بندي'),
        ],
        expected: wordAt(FA_SCRIPT, 'fa-IR', 'بندی'),
    },
    {
        name: 'persian-english-mixed',
        kind: 'persian',
        language: 'fa-IR',
        script: MIXED_SCRIPT,
        utterances: [utterance(MIXED_SCRIPT)],
        expected: MIXED_LAST,
    },
    {
        name: 'silence-never-moves',
        kind: 'pause',
        language: 'en-US',
        script: EN_SCRIPT,
        utterances: [utterance(''), utterance(''), utterance('')],
        expected: -1,
    },
]
