import { describe, expect, it } from 'vitest'
import { en, type Messages } from './en'
import { fa } from './fa'
import { UI_LANGUAGES, getMessages } from './index'

// Every key of the English interface, at every depth
function keys(value: unknown, prefix = ''): string[] {
    if (value === null || typeof value !== 'object') return [prefix]
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
        keys(child, prefix ? `${prefix}.${key}` : key),
    )
}

function at(messages: unknown, path: string): unknown {
    return path
        .split('.')
        .reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], messages)
}

describe('Persian interface', () => {
    const english = keys(en)
    const persian = keys(fa)

    it('translates every key of the English interface', () => {
        expect(persian.sort()).toEqual(english.sort())
    })

    it('keeps functions for the messages that take a value', () => {
        for (const path of english) {
            const source = at(en, path)
            if (typeof source !== 'function') continue
            expect(typeof at(fa, path), path).toBe('function')
        }
    })

    it('takes the same arguments as the English message', () => {
        const positions = (en as Messages).cards.position
        const persianPositions = (fa as Messages).cards.position
        expect(persianPositions(2, 5)).toBe(persianPositions(2, 5))
        expect(persianPositions(2, 5)).not.toBe(positions(2, 5))
        expect(persianPositions(2, 5)).toContain('2')
        expect(persianPositions(2, 5)).toContain('5')
    })

    it('is written in Persian letters, not a copy of the English text', () => {
        expect(fa.appName).not.toBe(en.appName)
        expect(/[\u0600-\u06FF]/.test(fa.toolbar.start)).toBe(true)
    })

    it('can be chosen as the interface language', () => {
        expect(UI_LANGUAGES.some((l) => l.value === 'fa')).toBe(true)
        expect(getMessages('fa')).toBe(fa)
    })
})
