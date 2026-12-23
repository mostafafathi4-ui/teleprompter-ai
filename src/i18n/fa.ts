import type { Messages } from './en'

// Persian interface. Written in Persian, read from right to left; the prompter
// text itself takes its direction from the speech language (see lib/direction).
export const fa: Messages = {
    appName: 'تله‌پرامپتر ووکال',
    sampleScript:
        'به تله‌پرامپتر ووکال خوش آمدید. دکمه شروع را بزنید و این متن را بلند بخوانید: برنامه به شما گوش می‌دهد و کلمه به کلمه با صدایتان پیش می‌رود. هر وقت خواستید مکث کنید، تندتر یا آهسته‌تر بخوانید؛ منتظر شما می‌ماند. روی هر کلمه کلیک کنید تا از همان‌جا ادامه دهید، یا دکمه ویرایش را بزنید و متن خودتان را بنویسید. وقتی صفحه را در زوم یا میت به اشتراک می‌گذارید، این پنجره برای بینندگان پنهان می‌ماند.',

    toolbar: {
        more: 'متن و راهنما',
        editScript: 'ویرایش متن',
        finishEditing: 'پایان ویرایش',
        pasteScript: 'چسباندن از کلیپ‌بورد',
        importScript: 'دریافت فایل ‎.txt',
        clearScript: 'پاک‌کردن متن',
        newScript: 'متن تازه',
        myScripts: 'متن‌های من',
        allScripts: (n: number) => `دیدن همه (${n})`,
        untitled: 'متن بی‌نام',
        deleteScript: 'حذف این متن',
        start: 'شروع',
        stop: 'توقف',
        pause: 'مکث',
        resume: 'ادامه',
        noMicrophones: 'میکروفونی نیست',
        speechLanguage: 'زبان گفتار',
        microphone: 'میکروفون',
        size: 'اندازه',
        background: 'پس‌زمینه',
        text: 'متن',
    },

    settings: {
        title: 'تنظیمات',
        interfaceLanguage: 'زبان رابط',
        hideFromCapture: 'پنهان‌ماندن از اشتراک صفحه',
        hideFromCaptureHint: 'زوم، میت، OBS و عکس‌های صفحه این پنجره را نمی‌بینند',
        autoContrast: 'کنتراست خودکار',
        autoContrastHint: 'رنگ متن را طوری تنظیم می‌کند که همیشه خوانا باشد',
        titleBar: 'نمایش نوار عنوان',
        reset: 'بازنشانی همه تنظیمات',
        resetConfirm: 'برای بازنشانی دوباره کلیک کنید',
        tutorial: 'نمایش راهنمای گام‌به‌گام',
        targetDuration: 'مدت هدف',
        targetDurationHint: 'می‌گوید تندتر یا آهسته‌تر بخوانید. ۰ = خاموش',
        readingLine: 'خط خواندن',
        readingLineHint: 'خط جاری را نزدیک بالای صفحه، نزدیک دوربین، نگه می‌دارد',
        clickThrough: 'عبور کلیک',
        clickThroughHint: (keys: string) =>
            `کلیک‌ها به برنامه پشت می‌روند. با ${keys} یا آیکون سینی خاموش کنید`,
        countdown: 'شمارش معکوس',
        countdownHint: 'ثانیه‌های آماده‌شدن پیش از شروع شنیدن',
        countdownOff: 'خاموش',
        sectionReading: 'خواندن',
        sectionWindow: 'پنجره',
        sectionGeneral: 'عمومی',
        sectionShortcuts: 'میان‌برهای صفحه‌کلید',
        sectionAssistants: 'دستیارهای هوش مصنوعی',
        sectionUpdates: 'به‌روزرسانی‌ها',
    },

    tour: {
        next: 'بعدی',
        prev: 'قبلی',
        done: 'تمام',
        welcomeTitle: 'خوش آمدید',
        welcome: 'یک گشت کوتاه در برنامه. نیم دقیقه وقت می‌گیرد.',
        scriptTitle: 'متن شما',
        script: 'از این منو متن را ویرایش کنید، بچسبانید، دریافت کنید یا پاک کنید.',
        startTitle: 'شروع شنیدن',
        start: 'دکمه شروع (یا کلید فاصله) را بزنید و بلند بخوانید. متن با صدای شما پیش می‌رود.',
        languageTitle: 'زبان گفتار',
        language: 'زبانی را که می‌خواهید با آن صحبت کنید انتخاب کنید.',
        micTitle: 'میکروفون',
        mic: 'انتخاب کنید به کدام میکروفون گوش دهد و سطح صدای آن را ببینید.',
        settingsTitle: 'تنظیمات',
        settings:
            'اندازه متن، رنگ‌ها و حروف، نحوه اسکرول، همه متن‌ها، میان‌برها و بیشتر، در پنجره‌ای جداگانه.',
        canvasTitle: 'ویرایش یا پرش',
        canvas: 'روی یک کلمه کلیک کنید تا از همان‌جا ادامه دهید. برای ویرایش همان‌جا، دوباره روی آن یا بین کلمه‌ها کلیک کنید.',
        menuTitle: 'نوار ابزار',
        menu: 'نوار ابزار را از اینجا باز یا بسته کنید. دکمه را نگه دارید تا پنجره جابه‌جا شود.',
        modeTitle: 'صدا یا اسکرول ثابت',
        mode: 'متن با صدای شما پیش می‌رود. برای حالت کلاسیک اینجا کلیک کنید: خودش در مدت تعیین‌شده اسکرول می‌کند، بدون میکروفون.',
    },

    cards: {
        position: (n: number, total: number) => `اسلاید ${n} / ${total}`,
        previous: 'اسلاید قبلی',
        next: 'اسلاید بعدی',
        hint: 'نکته: خطی با --- اسلاید تازه را شروع می‌کند',
    },

    pace: {
        wpm: (n: number) => `${n} کلمه در دقیقه`,
        left: (time: string) => `${time} باقی مانده`,
        estimate: (time: string) => `≈ ${time} برای خواندن`,
        target: (time: string) => `هدف ${time}`,
        'on-pace': 'روی ریتم',
        'speed-up': 'تندتر بخوانید',
        'slow-down': 'آهسته‌تر بخوانید',
    },

    shortcuts: {
        title: 'میان‌برهای سراسری',
        toggleListening: 'شروع / مکث',
        nextCard: 'اسلاید بعدی',
        previousCard: 'اسلاید قبلی',
        toggleWindow: 'نمایش / پنهان‌کردن پنجره',
        toggleClickThrough: 'روشن / خاموش‌کردن عبور کلیک',
        change: 'کلیک کنید، بعد ترکیب تازه را بزنید',
        pressKeys: 'کلیدها را بزنید…',
        taken: (action: string) => `پیش‌تر برای «${action}» استفاده شده`,
        unavailable: 'برنامه دیگری این ترکیب را می‌گیرد؛ ترکیب دیگری انتخاب کنید',
        resetDefaults: 'بازگرداندن میان‌برهای پیش‌فرض',
    },

    statusBar: {
        clickThroughOn: 'عبور کلیک',
    },

    updates: {
        available: (v: string) => `نسخه ${v} موجود است`,
        install: 'همین حالا به‌روزرسانی کنید',
        installVersion: (v: string) => `نصب ${v}`,
        later: 'بعداً',
        downloading: (p: number) => `دریافت به‌روزرسانی… ${p}%`,
        check: 'بررسی به‌روزرسانی',
        checking: 'در حال بررسی…',
        upToDate: 'همه چیز به‌روز است',
        failed: 'بررسی به‌روزرسانی انجام نشد',
        autoCheck: 'بررسی خودکار به‌روزرسانی',
        version: (v: string) => `نسخه ${v}`,
    },

    typography: {
        title: 'حروف و چیدمان',
        fonts: {
            sans: 'بدون دندانه',
            serif: 'دندانه‌دار',
            mono: 'هم‌عرض',
            rounded: 'گرد',
            legible: 'خوانا',
        },
        weights: { 400: 'معمولی', 600: 'نیمه‌ضخیم', 700: 'ضخیم' },
        lineHeight: 'فاصله خطوط',
        width: 'پهنای متن',
        alignCenter: 'وسط‌چین',
        alignLeft: 'چپ‌چین',
        reset: 'بازگرداندن پیش‌فرض‌ها',
    },

    ai: {
        title: 'اتصال هوش مصنوعی (MCP)',
        hint: 'بگذارید کلود و دیگر دستیارها متن شما را بنویسند و اینجا بگذارند',
        connect: 'اتصال',
        connected: 'متصل',
        copy: 'کپی تنظیمات برای برنامه‌ای دیگر',
        copied: 'کپی شد',
        restart: (app: string) => `انجام شد. برای استفاده، ${app} را دوباره باز کنید`,
    },

    library: {
        search: 'جست‌وجو در متن‌ها',
        noMatches: 'متنی با این کلمه‌ها نیست',
        empty: 'هنوز متنی نیست',
        open: 'بازکردن در تله‌پرامپتر',
        onScreen: 'روی صفحه',
        words: (n: number) => (n === 1 ? '۱ کلمه' : `${n} کلمه`),
        confirmDelete: 'حذف شود؟',
    },

    appearance: {
        title: 'ظاهر',
        opacity: 'شفافیت پس‌زمینه',
        soften: 'نرم‌کردن پشت پنجره',
        softenHint: 'آنچه از پشت پنجره دیده می‌شود را مثل شیشه مات محو می‌کند تا متن بهتر دیده شود',
    },

    mic: {
        title: 'میکروفون در حال استفاده',
        level: 'سطح ورودی: برای آزمایش صحبت کنید',
        hint: 'تشخیص گفتار همیشه به میکروفون پیش‌فرض ویندوز گوش می‌دهد. برای میکروفون دیگر، پیش‌فرض ویندوز را عوض کنید.',
        change: 'تغییر در ویندوز',
        heard: 'آنچه برنامه می‌شنود',
        systemDefault: 'پیش‌فرض سیستم',
    },

    speechModel: {
        failed: 'دریافت مدل گفتار انجام نشد. اتصال را بررسی کنید و دوباره شروع را بزنید',
        title: (language: string) => `در حال دریافت مدل گفتار ${language}`,
        hint: 'برای فهم این زبان یک بار لازم است. به‌محض آماده‌شدن، شنیدن آغاز می‌شود.',
        failedTitle: 'مدل گفتار دریافت نشد',
        retry: 'تلاش دوباره',
        waiting: 'در انتظار مدل گفتار…',
    },

    classic: {
        title: 'حالت خواندن',
        voice: 'دنبال صدایم',
        classic: 'اسکرول ثابت',
        voiceHint: 'متن همراه با بلندخواندن شما حرکت می‌کند',
        classicHint: 'متن خودش در مدت تعیین‌شده اسکرول می‌شود، بدون میکروفون',
        speed: 'مدت',
        speedHint: 'اینکه کل متن چقدر طول بکشد؛ سرعت را همین تعیین می‌کند (↑ ↓ در پنجره)',
        faster: 'کوتاه‌تر (تندتر)',
        slower: 'بلندتر (آهسته‌تر)',
        modeVoice: 'دنبال صدا · برای اسکرول ثابت کلیک کنید',
        modeClassic: 'اسکرول ثابت · برای دنبال‌کردن صدا کلیک کنید',
        auto: 'خودکار',
        minutesHint: 'خالی: به اندازه‌ای که متن با سرعت معمولی می‌برد',
    },

    scrolling: {
        title: 'اسکرول',
        ahead: 'خطوط پایین',
        fixed: 'خط ثابت',
        aheadHint: 'متن می‌ماند و فقط برای دیده‌شدن چند خط پایین‌تر جابه‌جا می‌شود',
        fixedHint: 'خطی که می‌خوانید در همان ارتفاع می‌ماند',
        linesBelow: 'خطوط نگه‌داشته‌شده در پایین',
        position: 'جای خط',
    },

    titleBar: {
        moveDown: 'بردن به پایین',
        moveUp: 'بردن به بالا',
        minimize: 'کوچک‌کردن',
        maximize: 'بزرگ‌کردن',
        close: 'بستن',
    },

    tray: {
        show: 'نمایش',
        hide: 'پنهان',
        quit: 'خروج',
        clickThrough: 'تغییر عبور کلیک',
    },

    canvas: {
        placeholder: 'متن شما اینجا دیده می‌شود',
        editPlaceholder: 'متن را اینجا بنویسید یا بچسبانید…',
    },

    textFiles: 'متن',
    microphone: (id: string) => `میکروفون ${id}`,

    errorNotice: {
        title: 'شروع شنیدن انجام نشد',
        general:
            'بررسی کنید میکروفون وصل باشد و برنامه دیگری از آن استفاده نکند، بعد دوباره شروع را بزنید. می‌توانید از منوی میکروفون یکی دیگر انتخاب کنید.',
        details: 'جزئیات',
        close: 'بستن',
    },

    errors: {
        unsupported: 'تشخیص گفتار در دسترس نیست',
        microphone: 'دسترسی به میکروفون ممکن نشد',
        'not-allowed': 'اجازه میکروفون داده نشد',
        'service-not-allowed': 'سرویس گفتار اجازه ندارد',
        'audio-capture': 'میکروفونی پیدا نشد',
        'language-not-supported': 'این زبان پشتیبانی نمی‌شود',
        network: 'خطای شبکه، تلاش دوباره…',
        'model-missing': 'مدل گفتار این زبان هنوز نصب نشده است',
        'model-unreadable': 'مدل گفتار بارگذاری نشد؛ آن را پاک و دوباره دریافت کنید',
        'microphone-unavailable': 'این میکروفون در دسترس نیست؛ یکی دیگر انتخاب کنید',
    } as Record<string, string>,
}
