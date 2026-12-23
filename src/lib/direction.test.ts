import { describe, expect, it } from 'vitest'
import { textDirection } from './direction'

describe('textDirection', () => {
    it('lays Persian and Arabic scripts out right to left', () => {
        expect(textDirection('fa-IR')).toBe('rtl')
        expect(textDirection('ar-EG')).toBe('rtl')
        expect(textDirection('he-IL')).toBe('rtl')
    })

    it('keeps the other languages left to right', () => {
        expect(textDirection('en-US')).toBe('ltr')
        expect(textDirection('ja-JP')).toBe('ltr')
        expect(textDirection('zh-CN')).toBe('ltr')
    })

    it('does not depend on letter case or a region', () => {
        expect(textDirection('FA')).toBe('rtl')
        expect(textDirection('fa')).toBe('rtl')
    })
})
