// Which way the script text runs. Separate from the interface language: a
// Persian speaker may keep the interface in English, and the prompter text must
// still be laid out right to left.
const RIGHT_TO_LEFT = ['fa', 'ar', 'he', 'ur', 'ps', 'ckb', 'dv', 'yi']

export function textDirection(language: string): 'ltr' | 'rtl' {
    const base = language.toLowerCase().split('-')[0]
    return RIGHT_TO_LEFT.includes(base) ? 'rtl' : 'ltr'
}
