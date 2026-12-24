import { useCallback } from 'react'
import { LANGUAGES } from '../constants/languages'
import { DEFAULT_UI_LANGUAGE, UI_LANGUAGES } from '../i18n'
import { DEFAULT_SCROLLING, type Scrolling } from '../lib/scrolling'
import type { ReadingMode } from '../lib/classic'
import { FONTS, DEFAULT_TYPOGRAPHY, type Typography } from '../lib/typography'
import {
    between,
    isBoolean,
    isTextOrNull,
    keyedTexts,
    oneOf,
    shape,
    wholeNumber,
} from '../lib/settingsGuard'
import { GLOBAL_SHORTCUTS, type GlobalAction } from './useGlobalShortcuts'
import { usePersistentState, useSharedState } from './usePersistentState'

// A saved value the app cannot use is replaced by its default, so an old or
// damaged setting never stops the app from starting (see settingsGuard)
const uiLanguageGuard = oneOf(UI_LANGUAGES.map((l) => l.value))
const languageGuard = oneOf<string>(LANGUAGES.map((l) => l.value))
const typographyGuard = shape<Typography>({
    font: oneOf(Object.keys(FONTS) as (keyof typeof FONTS)[]),
    weight: oneOf([400, 600, 700] as const),
    lineHeight: between(1, 3),
    width: between(20, 100),
    align: oneOf(['center', 'left'] as const),
})
const scrollingGuard = shape<Scrolling>({
    mode: oneOf(['fixed', 'ahead'] as const),
    anchor: between(0, 1),
    linesBelow: wholeNumber(0, 20),
})
const shortcutGuard = keyedTexts(Object.keys(GLOBAL_SHORTCUTS))

// Speech language matching the system's, so a first run listens in the
// language the user most likely speaks
const systemSpeechLanguage =
    LANGUAGES.find((l) => l.value.split('-')[0] === navigator.language.split('-')[0])?.value ??
    'en-US'

// Everything the user sets up, remembered between sessions (click-through
// aside, which a restart always turns off)
export function useSettings() {
    const [uiLanguage, setUiLanguage] = usePersistentState<string>(
        'uiLanguage',
        DEFAULT_UI_LANGUAGE,
        uiLanguageGuard,
    )
    const [language, setLanguage] = usePersistentState<string>(
        'language',
        systemSpeechLanguage,
        languageGuard,
    )
    // null listens to the system default input
    const [selectedMic, setSelectedMic] = usePersistentState<string | null>(
        'microphoneId',
        null,
        isTextOrNull,
    )

    const [bgOpacity, setBgOpacity] = usePersistentState('bgOpacity', 0, between(0, 1))
    // How much what is behind a see-through window is blurred, 0-100
    const [backdropSoften, setBackdropSoften] = usePersistentState(
        'backdropSoften',
        20,
        wholeNumber(0, 100),
    )
    const [bgColor, setBgColor] = usePersistentState('bgColor', '#0a0000')
    const [textColor, setTextColor] = usePersistentState('textColor', '#ffffff')
    const [autoContrast, setAutoContrast] = usePersistentState('autoContrast', true, isBoolean)
    const [fontSize, setFontSize] = usePersistentState('fontSize', 16, wholeNumber(6, 200))
    const [typography, setTypography] = usePersistentState<Typography>(
        'typography',
        DEFAULT_TYPOGRAPHY,
        typographyGuard,
    )

    const [titleBarPosition, setTitleBarPosition] = usePersistentState<'top' | 'bottom'>(
        'titleBarPosition',
        'top',
        oneOf(['top', 'bottom'] as const),
    )
    const [titleBarVisible, setTitleBarVisible] = usePersistentState(
        'titleBarVisible',
        true,
        isBoolean,
    )
    // Keep the window out of screen shares and recordings (Zoom, Meet, OBS...)
    const [hiddenFromCapture, setHiddenFromCapture] = usePersistentState(
        'hiddenFromCapture',
        true,
        isBoolean,
    )
    // Clicks go to whatever is behind the window. Not saved, so a restart
    // always brings the window back to normal
    const [clickThrough, setClickThrough] = useSharedState('clickThrough', false)

    // Minutes the speaker wants the presentation to last; 0 means no target
    const [targetMinutes, setTargetMinutes] = usePersistentState(
        'targetMinutes',
        0,
        wholeNumber(0, 600),
    )
    const [readingLine, setReadingLine] = usePersistentState('readingLine', false, isBoolean)
    const [scrolling, setScrolling] = usePersistentState<Scrolling>(
        'scrolling',
        DEFAULT_SCROLLING,
        scrollingGuard,
    )
    // Follow the voice, or scroll on its own at a steady speed (classic)
    const [readingMode, setReadingMode] = usePersistentState<ReadingMode>(
        'readingMode',
        'voice',
        oneOf(['voice', 'classic'] as const),
    )
    // Minutes classic mode takes to scroll through the script, which sets
    // its speed; 0 takes as long as reading it at an ordinary rate
    const [classicMinutes, setClassicMinutes] = usePersistentState(
        'classicMinutes',
        0,
        wholeNumber(0, 600),
    )
    // Seconds counted down before listening starts; 0 starts right away
    const [countdownSeconds, setCountdownSeconds] = usePersistentState(
        'countdownSeconds',
        3,
        wholeNumber(0, 60),
    )

    const [tourSeen, setTourSeen] = usePersistentState('tourSeen', false, isBoolean)
    const [autoUpdate, setAutoUpdate] = usePersistentState('autoUpdate', true, isBoolean)
    const [aiConnectorEnabled, setAiConnectorEnabled] = usePersistentState(
        'aiConnector',
        true,
        isBoolean,
    )

    const [shortcutsEnabled, setShortcutsEnabled] = usePersistentState(
        'shortcutsEnabled',
        true,
        isBoolean,
    )
    // Only the rebound ones are saved, so new defaults reach everyone else
    const [shortcutOverrides, setShortcutOverrides] = usePersistentState<
        Partial<Record<GlobalAction, string>>
    >('shortcutOverrides', {}, shortcutGuard)
    const shortcutBindings = { ...GLOBAL_SHORTCUTS, ...shortcutOverrides }
    const setShortcut = useCallback(
        (action: GlobalAction, accelerator: string) =>
            setShortcutOverrides((o) =>
                accelerator === GLOBAL_SHORTCUTS[action]
                    ? Object.fromEntries(Object.entries(o).filter(([a]) => a !== action))
                    : { ...o, [action]: accelerator },
            ),
        [setShortcutOverrides],
    )
    const resetShortcuts = useCallback(() => setShortcutOverrides({}), [setShortcutOverrides])

    return {
        uiLanguage,
        setUiLanguage,
        language,
        setLanguage,
        selectedMic,
        setSelectedMic,
        bgOpacity,
        setBgOpacity,
        backdropSoften,
        setBackdropSoften,
        bgColor,
        setBgColor,
        textColor,
        setTextColor,
        autoContrast,
        setAutoContrast,
        fontSize,
        setFontSize,
        typography,
        setTypography,
        titleBarPosition,
        setTitleBarPosition,
        titleBarVisible,
        setTitleBarVisible,
        hiddenFromCapture,
        setHiddenFromCapture,
        clickThrough,
        setClickThrough,
        targetMinutes,
        setTargetMinutes,
        readingLine,
        setReadingLine,
        scrolling,
        setScrolling,
        readingMode,
        setReadingMode,
        classicMinutes,
        setClassicMinutes,
        countdownSeconds,
        setCountdownSeconds,
        tourSeen,
        setTourSeen,
        autoUpdate,
        setAutoUpdate,
        aiConnectorEnabled,
        setAiConnectorEnabled,
        shortcutsEnabled,
        setShortcutsEnabled,
        shortcutBindings,
        setShortcut,
        resetShortcuts,
    }
}

export type Settings = ReturnType<typeof useSettings>
