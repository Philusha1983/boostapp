/*
 * Auto-Book for Android: the after-lesson review screens (design signed 6 Dec 2026).
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Opened from the "How did FUNCTIONAL go?" notification, or from the banner
 * on My lessons. Built from the lesson's own plan (workoutlog.js):
 *   - one screen per key-lift part: weight, reps per set (or per round for
 *     max-effort items), Done as written / Changed / Didn't do it, the plan's
 *     video next to each name (still frame; tap plays it in the app's player);
 *   - the other parts on one screen, one tap each (Done / Partly / Skipped);
 *   - Finish: how hard, anything that hurt, notes.
 * A lesson without a plan gets the Finish screen only. "Save and close" keeps
 * what's filled in; the banner offers to continue. Nothing leaves the phone.
 */
/* global S, K, LANG, T, esc, $, h, on, send, toast, stack, syncBack, openSheet, openLink, reduced, wdName, dm, todayStr, addDays, renderCurrentTab, backArrow */
"use strict";
// A video still that fails to load just goes away (no inline onerror: Chrome's extension pages forbid inline handlers).
document.addEventListener("error", (e) => { const n = e.target; if (n && n.hasAttribute && n.hasAttribute("data-drop-on-error")) n.remove(); }, true);

// ---------------------------------------------------------------- words
const RV = {
  en: {
    title: "Lesson review", saveClose: "Save and close", finish: "Finish", partN: "Part {k}", other: "Other parts", otherSub: "Not key lifts, so one tap is enough.",
    next: "Next", back: "Back", save: "Save", plan: "Plan: {p}", noVideo: "No video in the plan for this one", play: "Play video: {name}",
    done: "Done as written", changed: "Changed", skip: "Didn't do it", didInstead: "Did instead: {sub}", noReason: "no reason given",
    lessW: "Less weight", moreW: "More weight", kgPh: "kg", repsSet: "Reps per set", repsRound: "Reps per round", repsSide: "Reps per set (each side)", s: "S", r: "R", setN: "set {n}", roundN: "round {n}",
    cal: "Calories (all rounds)", hold: "Seconds held", total: "Total reps", target: "Target: {t}",
    last: "Last time: {v} · {d}", best: "best so far {n}",
    insteadOf: "Instead of {name}", whatDid: "What did you do? (from the plan and your past swaps first)", rested: "Rested", somethingElse: "Something else…", why: "Why? (optional)", cancel: "Cancel",
    reasons: ["Discomfort", "Equipment busy", "Too heavy", "Ran out of time", "Coach changed it", "Other"],
    pDone: "Done", pPartly: "Partly", pSkipped: "Skipped", nothing: "Nothing to log",
    hard: "How hard was it?", easy: "1 easy", max: "10 max", words: ["", "Very easy", "Easy", "Easy", "Moderate", "Moderate", "Hard", "Hard", "Very hard", "Near max", "Max"],
    hurt: "Anything hurt or feel off?", no: "No", yesMark: "Yes, mark it",
    areas: ["Neck", "Left shoulder", "Right shoulder", "Elbow", "Wrist", "Upper back", "Lower back", "Hip", "Left knee", "Right knee", "Ankle", "Other"],
    levels: ["Mild", "Moderate", "Sharp"], during: "During:", whole: "Whole lesson",
    notes: "Notes", notesPh: "Anything you want to remember about this lesson",
    savedT: "Saved", savedSub: "Kept on this phone only. History will show your workouts in a coming build.", close: "Close",
    sumLifts: "{n} key lifts · {c} changed · {s} swapped", sumEffort: "Effort {n} of 10", sumHurt: "Discomfort: {a}, {l}",
    bannerT: "How did {cls} go?", bannerPlan: "{day} · {n} key lifts to log", bannerPlan1: "{day} · 1 key lift to log", bannerNoPlan: "{day} · effort and notes",
    logNow: "Log now", cont: "Continue", noPlan: "no plan posted", loadFail: "Couldn't open this review", partSaved: "Saved. Finish it later from My lessons.", today: "Today", yday: "Yesterday",
    kicker: "AFTER YOUR LESSON", more: "1 of {n}", notNow: "Not now", sheetT: "Not logging it now?",
    laterT: "Remind me later", laterTonight: "Tonight at 20:00, then it waits here", laterHour: "In about an hour, then it waits here", laterMorning: "Tomorrow at 08:00, then it waits here",
    skipT: "Skip this lesson", skipSub: "Don't log it and stop asking", absentT: "I wasn't there", absentSub: "Removes it from the list",
    confT: "Skip logging {cls}?", confB: "{day} won't be logged, and you won't be asked about it again.", skipOk: "Skip", keep: "Keep it",
    tLater: "We'll ask again at {time}", tSkip: "Skipped. This lesson won't be logged.", tAbsent: "Marked: you weren't there", undo: "Undo",
    opt: "optional", units: { "kg on the bar": "kg on the bar", "kg per hand": "kg per hand", "added kg": "added kg", "kg (dumbbell)": "kg (dumbbell)", "kg (kettlebell)": "kg (kettlebell)", "kg (plate)": "kg (plate)", kg: "kg" }
  },
  he: {
    title: "סיכום שיעור", saveClose: "שמירה וסגירה", finish: "סיום", partN: "חלק {k}", other: "שאר החלקים", otherSub: "אין כאן תרגילי מפתח, לחיצה אחת מספיקה.",
    next: "הבא", back: "הקודם", save: "שמירה", plan: "בתוכנית: {p}", noVideo: "אין סרטון בתוכנית לתרגיל הזה", play: "הפעלת סרטון: {name}",
    done: "כמו בתוכנית", changed: "שיניתי", skip: "לא עשיתי", didInstead: "עשיתי במקום: {sub}", noReason: "בלי סיבה",
    lessW: "פחות משקל", moreW: "יותר משקל", kgPh: "ק״ג", repsSet: "חזרות בכל סט", repsRound: "חזרות בכל סבב", repsSide: "חזרות בכל סט (לכל צד)", s: "ס", r: "ס", setN: "סט {n}", roundN: "סבב {n}",
    cal: "קלוריות (כל הסבבים)", hold: "שניות החזקה", total: "סך החזרות", target: "יעד: {t}",
    last: "בפעם הקודמת: {v} · {d}", best: "השיא עד כה {n}",
    insteadOf: "במקום {name}", whatDid: "מה עשית? (קודם מהתוכנית ומהחלפות קודמות)", rested: "נחתי", somethingElse: "משהו אחר…", why: "למה? (לא חובה)", cancel: "ביטול",
    reasons: ["אי נוחות", "הציוד היה תפוס", "כבד מדי", "נגמר הזמן", "המאמן שינה", "אחר"],
    pDone: "עשיתי", pPartly: "חלקית", pSkipped: "דילגתי", nothing: "אין מה לתעד",
    hard: "כמה קשה היה?", easy: "1 קל", max: "10 מקסימום", words: ["", "קל מאוד", "קל", "קל", "בינוני", "בינוני", "קשה", "קשה", "קשה מאוד", "כמעט מקסימום", "מקסימום"],
    hurt: "משהו כאב או הרגיש לא טוב?", no: "לא", yesMark: "כן, לסמן",
    areas: ["צוואר", "כתף שמאל", "כתף ימין", "מרפק", "שורש כף היד", "גב עליון", "גב תחתון", "ירך", "ברך שמאל", "ברך ימין", "קרסול", "אחר"],
    levels: ["קל", "בינוני", "חד"], during: "במהלך:", whole: "כל השיעור",
    notes: "הערות", notesPh: "משהו שכדאי לזכור מהשיעור הזה",
    savedT: "נשמר", savedSub: "נשמר בטלפון הזה בלבד. ההיסטוריה תציג את האימונים בגרסה קרובה.", close: "סגירה",
    sumLifts: "{n} תרגילי מפתח · {c} שונו · {s} הוחלפו", sumEffort: "מאמץ {n} מתוך 10", sumHurt: "אי נוחות: {a}, {l}",
    bannerT: "איך היה {cls}?", bannerPlan: "{day} · {n} תרגילי מפתח לתעד", bannerPlan1: "{day} · תרגיל מפתח אחד לתעד", bannerNoPlan: "{day} · מאמץ והערות",
    logNow: "לתעד עכשיו", cont: "להמשיך", noPlan: "לא פורסמה תוכנית", loadFail: "לא הצלחנו לפתוח את הסיכום", partSaved: "נשמר. אפשר לסיים אחר כך מהשיעורים שלי.", today: "היום", yday: "אתמול",
    kicker: "אחרי השיעור", more: "1 מתוך {n}", notNow: "לא עכשיו", sheetT: "לא לתעד עכשיו?",
    laterT: "להזכיר לי אחר כך", laterTonight: "היום ב-20:00, ואז זה מחכה כאן", laterHour: "בעוד כשעה, ואז זה מחכה כאן", laterMorning: "מחר ב-08:00, ואז זה מחכה כאן",
    skipT: "לדלג על השיעור הזה", skipSub: "לא לתעד ולא לשאול עליו שוב", absentT: "לא הייתי בשיעור", absentSub: "מוריד אותו מהרשימה",
    confT: "לדלג על תיעוד {cls}?", confB: "{day} לא יתועד, ולא נשאל עליו שוב.", skipOk: "לדלג", keep: "להשאיר",
    tLater: "נזכיר שוב ב-{time}", tSkip: "דילגנו. השיעור הזה לא יתועד.", tAbsent: "סומן: לא היית בשיעור", undo: "ביטול",
    opt: "לא חובה", units: { "kg on the bar": "ק״ג על המוט", "kg per hand": "ק״ג לכל יד", "added kg": "ק״ג תוספת", "kg (dumbbell)": "ק״ג (משקולת יד)", "kg (kettlebell)": "ק״ג (קטלבל)", "kg (plate)": "ק״ג (צלחת)", kg: "ק״ג" }
  },
  uk: {
    title: "Підсумок заняття", saveClose: "Зберегти й закрити", finish: "Кінець", partN: "Частина {k}", other: "Інші частини", otherSub: "Тут немає ключових вправ, достатньо одного дотику.",
    next: "Далі", back: "Назад", save: "Зберегти", plan: "План: {p}", noVideo: "У плані немає відео для цієї вправи", play: "Відтворити відео: {name}",
    done: "Як у плані", changed: "Змінив", skip: "Не робив", didInstead: "Натомість: {sub}", noReason: "без причини",
    lessW: "Менше ваги", moreW: "Більше ваги", kgPh: "кг", repsSet: "Повторень у підході", repsRound: "Повторень у раунді", repsSide: "Повторень у підході (на кожен бік)", s: "П", r: "Р", setN: "підхід {n}", roundN: "раунд {n}",
    cal: "Калорії (усі раунди)", hold: "Секунд утримання", total: "Усього повторень", target: "Ціль: {t}",
    last: "Минулого разу: {v} · {d}", best: "найкраще {n}",
    insteadOf: "Замість {name}", whatDid: "Що ви робили? (спершу з плану й ваших минулих замін)", rested: "Відпочивав", somethingElse: "Щось інше…", why: "Чому? (необов'язково)", cancel: "Скасувати",
    reasons: ["Дискомфорт", "Обладнання зайняте", "Заважко", "Забракло часу", "Тренер змінив", "Інше"],
    pDone: "Зробив", pPartly: "Частково", pSkipped: "Пропустив", nothing: "Нічого записувати",
    hard: "Наскільки важко було?", easy: "1 легко", max: "10 максимум", words: ["", "Дуже легко", "Легко", "Легко", "Помірно", "Помірно", "Важко", "Важко", "Дуже важко", "Майже максимум", "Максимум"],
    hurt: "Щось боліло чи було не так?", no: "Ні", yesMark: "Так, позначити",
    areas: ["Шия", "Ліве плече", "Праве плече", "Лікоть", "Зап'ясток", "Верх спини", "Поперек", "Стегно", "Ліве коліно", "Праве коліно", "Щиколотка", "Інше"],
    levels: ["Легко", "Помірно", "Гостро"], during: "Під час:", whole: "Усього заняття",
    notes: "Нотатки", notesPh: "Що варто запам'ятати про це заняття",
    savedT: "Збережено", savedSub: "Зберігається лише на цьому телефоні. Історія покаже тренування в одній із наступних збірок.", close: "Закрити",
    sumLifts: "{n} ключових вправ · {c} змінено · {s} замінено", sumEffort: "Зусилля {n} з 10", sumHurt: "Дискомфорт: {a}, {l}",
    bannerT: "Як пройшло {cls}?", bannerPlan: "{day} · {n} ключових вправ", bannerPlan1: "{day} · 1 ключова вправа", bannerNoPlan: "{day} · зусилля й нотатки",
    logNow: "Записати", cont: "Продовжити", noPlan: "план не опубліковано", loadFail: "Не вдалося відкрити підсумок", partSaved: "Збережено. Завершіть пізніше з «Моїх занять».", today: "Сьогодні", yday: "Учора",
    kicker: "ПІСЛЯ ЗАНЯТТЯ", more: "1 з {n}", notNow: "Не зараз", sheetT: "Не записувати зараз?",
    laterT: "Нагадати пізніше", laterTonight: "Сьогодні о 20:00, потім чекатиме тут", laterHour: "Приблизно за годину, потім чекатиме тут", laterMorning: "Завтра о 08:00, потім чекатиме тут",
    skipT: "Пропустити це заняття", skipSub: "Не записувати й більше не питати", absentT: "Мене не було", absentSub: "Прибирає його зі списку",
    confT: "Не записувати {cls}?", confB: "{day} не буде записано, і про нього більше не питатимемо.", skipOk: "Пропустити", keep: "Залишити",
    tLater: "Нагадаємо о {time}", tSkip: "Пропущено. Це заняття не буде записано.", tAbsent: "Позначено: вас не було", undo: "Скасувати",
    opt: "необов'язково", units: { "kg on the bar": "кг на штанзі", "kg per hand": "кг у кожній руці", "added kg": "кг додатково", "kg (dumbbell)": "кг (гантель)", "kg (kettlebell)": "кг (гиря)", "kg (plate)": "кг (диск)", kg: "кг" }
  },
  ru: {
    title: "Итог занятия", saveClose: "Сохранить и закрыть", finish: "Конец", partN: "Часть {k}", other: "Другие части", otherSub: "Здесь нет ключевых упражнений, достаточно одного касания.",
    next: "Далее", back: "Назад", save: "Сохранить", plan: "План: {p}", noVideo: "В плане нет видео для этого упражнения", play: "Включить видео: {name}",
    done: "Как в плане", changed: "Изменил", skip: "Не делал", didInstead: "Вместо этого: {sub}", noReason: "без причины",
    lessW: "Меньше веса", moreW: "Больше веса", kgPh: "кг", repsSet: "Повторов в подходе", repsRound: "Повторов в раунде", repsSide: "Повторов в подходе (на каждую сторону)", s: "П", r: "Р", setN: "подход {n}", roundN: "раунд {n}",
    cal: "Калории (все раунды)", hold: "Секунд удержания", total: "Всего повторов", target: "Цель: {t}",
    last: "В прошлый раз: {v} · {d}", best: "лучшее {n}",
    insteadOf: "Вместо {name}", whatDid: "Что вы делали? (сначала из плана и ваших прошлых замен)", rested: "Отдыхал", somethingElse: "Что-то другое…", why: "Почему? (необязательно)", cancel: "Отмена",
    reasons: ["Дискомфорт", "Снаряд занят", "Слишком тяжело", "Не хватило времени", "Тренер изменил", "Другое"],
    pDone: "Сделал", pPartly: "Частично", pSkipped: "Пропустил", nothing: "Нечего записывать",
    hard: "Насколько было тяжело?", easy: "1 легко", max: "10 максимум", words: ["", "Очень легко", "Легко", "Легко", "Умеренно", "Умеренно", "Тяжело", "Тяжело", "Очень тяжело", "Почти максимум", "Максимум"],
    hurt: "Что-то болело или было не так?", no: "Нет", yesMark: "Да, отметить",
    areas: ["Шея", "Левое плечо", "Правое плечо", "Локоть", "Запястье", "Верх спины", "Поясница", "Бедро", "Левое колено", "Правое колено", "Лодыжка", "Другое"],
    levels: ["Слабо", "Умеренно", "Резко"], during: "Во время:", whole: "Всего занятия",
    notes: "Заметки", notesPh: "Что стоит запомнить об этом занятии",
    savedT: "Сохранено", savedSub: "Хранится только на этом телефоне. История покажет тренировки в одной из следующих сборок.", close: "Закрыть",
    sumLifts: "{n} ключевых упражнений · {c} изменено · {s} заменено", sumEffort: "Усилие {n} из 10", sumHurt: "Дискомфорт: {a}, {l}",
    bannerT: "Как прошло {cls}?", bannerPlan: "{day} · {n} ключевых упражнений", bannerPlan1: "{day} · 1 ключевое упражнение", bannerNoPlan: "{day} · усилие и заметки",
    logNow: "Записать", cont: "Продолжить", noPlan: "план не опубликован", loadFail: "Не удалось открыть итог", partSaved: "Сохранено. Закончите позже в «Моих занятиях».", today: "Сегодня", yday: "Вчера",
    kicker: "ПОСЛЕ ЗАНЯТИЯ", more: "1 из {n}", notNow: "Не сейчас", sheetT: "Не записывать сейчас?",
    laterT: "Напомнить позже", laterTonight: "Сегодня в 20:00, потом будет ждать здесь", laterHour: "Примерно через час, потом будет ждать здесь", laterMorning: "Завтра в 08:00, потом будет ждать здесь",
    skipT: "Пропустить это занятие", skipSub: "Не записывать и больше не спрашивать", absentT: "Меня не было", absentSub: "Убирает его из списка",
    confT: "Не записывать {cls}?", confB: "{day} не будет записано, и мы больше не спросим о нём.", skipOk: "Пропустить", keep: "Оставить",
    tLater: "Напомним в {time}", tSkip: "Пропущено. Это занятие не будет записано.", tAbsent: "Отмечено: вас не было", undo: "Отменить",
    opt: "необязательно", units: { "kg on the bar": "кг на штанге", "kg per hand": "кг в каждой руке", "added kg": "кг дополнительно", "kg (dumbbell)": "кг (гантель)", "kg (kettlebell)": "кг (гиря)", "kg (plate)": "кг (блин)", kg: "кг" }
  },
  ar: {
    title: "مراجعة الدرس", saveClose: "حفظ وإغلاق", finish: "النهاية", partN: "الجزء {k}", other: "الأجزاء الأخرى", otherSub: "لا توجد هنا تمارين أساسية، تكفي لمسة واحدة.",
    next: "التالي", back: "السابق", save: "حفظ", plan: "الخطة: {p}", noVideo: "لا يوجد فيديو في الخطة لهذا التمرين", play: "تشغيل الفيديو: {name}",
    done: "كما في الخطة", changed: "غيّرت", skip: "لم أفعله", didInstead: "بدلًا منه: {sub}", noReason: "بلا سبب",
    lessW: "وزن أقل", moreW: "وزن أكثر", kgPh: "كغ", repsSet: "التكرارات في كل مجموعة", repsRound: "التكرارات في كل جولة", repsSide: "التكرارات في كل مجموعة (لكل جانب)", s: "م", r: "ج", setN: "المجموعة {n}", roundN: "الجولة {n}",
    cal: "السعرات (كل الجولات)", hold: "ثواني الثبات", total: "مجموع التكرارات", target: "الهدف: {t}",
    last: "المرة السابقة: {v} · {d}", best: "الأفضل حتى الآن {n}",
    insteadOf: "بدلًا من {name}", whatDid: "ماذا فعلت؟ (أولًا من الخطة ومن بدائلك السابقة)", rested: "استرحت", somethingElse: "شيء آخر…", why: "لماذا؟ (اختياري)", cancel: "إلغاء",
    reasons: ["انزعاج", "المعدات مشغولة", "ثقيل جدًا", "نفد الوقت", "المدرب غيّره", "آخر"],
    pDone: "تم", pPartly: "جزئيًا", pSkipped: "تخطيت", nothing: "لا شيء للتسجيل",
    hard: "ما مدى صعوبته؟", easy: "1 سهل", max: "10 أقصى", words: ["", "سهل جدًا", "سهل", "سهل", "متوسط", "متوسط", "صعب", "صعب", "صعب جدًا", "قريب من الأقصى", "أقصى"],
    hurt: "هل آلمك شيء أو شعرت بشيء غير طبيعي؟", no: "لا", yesMark: "نعم، حدّده",
    areas: ["الرقبة", "الكتف الأيسر", "الكتف الأيمن", "المرفق", "المعصم", "أعلى الظهر", "أسفل الظهر", "الورك", "الركبة اليسرى", "الركبة اليمنى", "الكاحل", "آخر"],
    levels: ["خفيف", "متوسط", "حاد"], during: "خلال:", whole: "الدرس كله",
    notes: "ملاحظات", notesPh: "أي شيء تريد تذكّره عن هذا الدرس",
    savedT: "تم الحفظ", savedSub: "محفوظ على هذا الهاتف فقط. سيعرض السجل تمارينك في إصدار قادم.", close: "إغلاق",
    sumLifts: "{n} تمارين أساسية · {c} تغيّرت · {s} استُبدلت", sumEffort: "الجهد {n} من 10", sumHurt: "انزعاج: {a}، {l}",
    bannerT: "كيف كان {cls}؟", bannerPlan: "{day} · {n} تمارين أساسية للتسجيل", bannerPlan1: "{day} · تمرين أساسي واحد للتسجيل", bannerNoPlan: "{day} · الجهد والملاحظات",
    logNow: "سجّل الآن", cont: "متابعة", noPlan: "لم تُنشر خطة", loadFail: "تعذّر فتح المراجعة", partSaved: "تم الحفظ. أكمله لاحقًا من دروسي.", today: "اليوم", yday: "أمس",
    kicker: "بعد الدرس", more: "1 من {n}", notNow: "ليس الآن", sheetT: "لن تسجّله الآن؟",
    laterT: "ذكّرني لاحقًا", laterTonight: "الليلة الساعة 20:00، ثم ينتظر هنا", laterHour: "بعد ساعة تقريبًا، ثم ينتظر هنا", laterMorning: "غدًا الساعة 08:00، ثم ينتظر هنا",
    skipT: "تخطَّ هذا الدرس", skipSub: "لا تسجّله ولا تسأل عنه مجددًا", absentT: "لم أحضر", absentSub: "يزيله من القائمة",
    confT: "تخطّي تسجيل {cls}؟", confB: "لن يُسجَّل {day}، ولن نسأل عنه مجددًا.", skipOk: "تخطَّ", keep: "أبقِه",
    tLater: "سنذكّرك الساعة {time}", tSkip: "تم التخطي. لن يُسجَّل هذا الدرس.", tAbsent: "تم التحديد: لم تحضر", undo: "تراجع",
    opt: "اختياري", units: { "kg on the bar": "كغ على البار", "kg per hand": "كغ لكل يد", "added kg": "كغ إضافية", "kg (dumbbell)": "كغ (دمبل)", "kg (kettlebell)": "كغ (كيتلبل)", "kg (plate)": "كغ (قرص)", kg: "كغ" }
  }
};
function rt(key, p) {
  const d = RV[LANG] || RV.en;
  let s = d[key] != null ? d[key] : RV.en[key];
  if (typeof s !== "string") return s;
  return p ? s.replace(/\{(\w+)\}/g, (m, k) => p[k] != null ? p[k] : m) : s;
}
const AREA_IDS = ["neck", "shL", "shR", "elbow", "wrist", "upper", "lower", "hip", "knL", "knR", "ankle", "other"];
const REASON_IDS = ["discomfort", "busy", "heavy", "time", "coach", "other"];
const LEVEL_IDS = ["mild", "moderate", "sharp"];
const COUNTED = { load: 1, bw: 1, max: 1, reps: 1 };

// ---------------------------------------------------------------- pending reviews (My lessons banner)
S.reviews = [];
async function loadReviews() {
  try { const r = await send({ cmd: "workoutPending" }); S.reviews = Array.isArray(r) ? r : []; } catch (e) { S.reviews = []; }
  return S.reviews;
}
function reviewDayLabel(r) {
  const d = r.date === todayStr() ? rt("today") : r.date === addDays(todayStr(), -1) ? rt("yday") : wdName(r.date) + " " + dm(r.date);
  return d + " " + r.time;
}
// The prompt floats above My lessons (own indigo colours, design A picked 8 Dec 2026):
// Log now, or × for Remind me later / Skip this lesson (asks first) / I wasn't there, each with Undo.
function reviewFloatHtml() {
  const list = S.reviews || [], r = list[0];
  if (!r) return "";
  const sub = r.keyLifts === 1 ? rt("bannerPlan1", { day: reviewDayLabel(r) }) : r.keyLifts ? rt("bannerPlan", { day: reviewDayLabel(r), n: r.keyLifts }) : rt("bannerNoPlan", { day: reviewDayLabel(r) });
  const kick = rt("kicker") + (list.length > 1 ? " · " + rt("more", { n: list.length }) : "");
  return `<div class="rvf anim-lift" role="region" aria-label="${esc(rt("bannerT", { cls: r.className }))}">
    <span class="rvf-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></span>
    <span class="rvf-tx"><span class="rvf-k">${esc(kick)}</span><b>${esc(rt("bannerT", { cls: r.className }))}</b><span class="rvf-s">${esc(sub)}</span></span>
    <button class="rvf-go" data-review="${esc(r.key)}">${esc(rt(r.status === "partial" ? "cont" : "logNow"))}</button>
    <button class="rvf-x" data-rvx="${esc(r.key)}" aria-label="${esc(rt("notNow"))}"><span><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></span></button></div>`;
}
// Lift the Add lesson button (and toasts) above the card.
function placeReviewFloat(p) {
  const f = p.querySelector(".rvf");
  p.classList.toggle("has-rvf", !!f);
  if (f) p.style.setProperty("--rvf-h", f.offsetHeight + "px");
}
function wireReviewBanners(p) {
  p.querySelectorAll("[data-review]").forEach(b => { b.onclick = () => openReview(b.dataset.review); });
  p.querySelectorAll("[data-rvx]").forEach(b => { b.onclick = () => reviewDismiss(b.dataset.rvx); });
  placeReviewFloat(p);
}
function laterWhen() {
  const hr = new Date().getHours();
  return hr < 19 ? "laterTonight" : hr < 21 ? "laterHour" : "laterMorning";
}
async function reviewAct(key, action) {
  try { return await send({ cmd: "workoutAction", key, action }); } catch (e) { return null; }
}
async function reviewRefresh() { await loadReviews(); renderCurrentTab(); }
function reviewUndoToast(msg, key) {
  document.querySelectorAll(".toast").forEach(x => x.remove());
  const el = h(`<div class="toast rv-toast" role="status"><span class="grow"></span><button class="rv-undo">${esc(rt("undo"))}</button></div>`);
  $(".grow", el).textContent = msg;
  document.body.appendChild(el);
  if (typeof raiseToast === "function") raiseToast(el);
  const tm = setTimeout(() => { el.classList.add("out"); setTimeout(() => el.remove(), 300); }, 6000);
  $(".rv-undo", el).onclick = async () => { clearTimeout(tm); el.remove(); await reviewAct(key, "undo"); await reviewRefresh(); };
}
function reviewDismiss(key) {
  const r = (S.reviews || []).find(x => x.key === key); if (!r) return;
  const day = reviewDayLabel(r);
  const row = (a, t1, t2) => `<button class="act" data-rva="${a}"><span class="grow"><span class="lb">${esc(t1)}</span><span class="sub">${esc(t2)}</span></span></button>`;
  const s = openSheet(`<div class="sh-t"><b>${esc(rt("sheetT"))}</b></div><div class="sh-sub">${esc(r.className + " · " + day)}</div>
    <div style="margin-top:8px">${row("later", rt("laterT"), rt(laterWhen()))}${row("skip", rt("skipT"), rt("skipSub"))}${row("absent", rt("absentT"), rt("absentSub"))}</div>`);
  s.el.querySelectorAll("[data-rva]").forEach(b => {
    b.onclick = async () => {
      const a = b.dataset.rva;
      s.close();
      if (a === "skip") {
        const ok = await confirmSheet(rt("confT", { cls: r.className }), rt("confB", { day }), rt("skipOk"), false, rt("keep"));
        if (!ok) return;
      }
      const res = await reviewAct(key, a);
      if (!res || !res.ok) { toast(rt("loadFail")); return; }
      await reviewRefresh();
      const at = res.at ? new Date(res.at) : null;
      const time = at ? String(at.getHours()).padStart(2, "0") + ":" + String(at.getMinutes()).padStart(2, "0") : "";
      reviewUndoToast(a === "later" ? rt("tLater", { time }) : a === "skip" ? rt("tSkip") : rt("tAbsent"), key);
    };
  });
}
// The notification opened the app: show that review once the main screen is up.
function checkOpenReview() {
  const k = K && K.takeOpenReview ? K.takeOpenReview() : "";
  // The 5-minute weekly repeat reminder opens Today's plan instead of a review.
  if (k && k.startsWith("plan:")) { if (typeof openPlanKey === "function") openPlanKey(k.slice(5)); }
  else if (k) openReview(k);
}

// ---------------------------------------------------------------- the review
let rvOpen = null;
async function openReview(key) {
  if (rvOpen) { if (rvOpen.key === key) return; rvOpen.close(); }
  const r = await send({ cmd: "workoutGet", key });
  if (!r || !r.ok) { toast(rt("loadFail")); return; }
  const e = r.entry || {};
  let review = { parts: [], keyLifts: 0 }, planOk = false;
  try {
    if (r.plan && r.plan.text && window.LessonPlanParser && window.WorkoutLog) {
      const plan = LessonPlanParser.parsePlan(r.plan.text, { date: e.date });
      review = WorkoutLog.buildReview(plan, r.plan.links || [], r.steps || undefined);
      planOk = review.parts.length > 0;
    }
  } catch (x) { console.log("[review] plan parse failed", String(x)); }
  const W = window.WorkoutLog;

  // ---- what the member answered (saved answers win over the plan's defaults)
  const lastOf = lastByExercise(r.log || {}, e);
  // Weekly repeat (signed 14 Dec 2026): today's target per lift; the weight starts there.
  const TG = r.targets || {}, KBC = r.kbColors !== false;
  const startKg = (q, last) => TG[q.key] && TG[q.key].to != null ? TG[q.key].to : (last && last.kg != null ? last.kg : null);
  const A = {
    items: {}, parts: Object.assign({}, e.parts || {}),
    effort: e.effort || null, hurt: e.hurt ? JSON.parse(JSON.stringify(e.hurt)) : null, notes: e.notes || ""
  };
  const Q = {};
  review.parts.forEach(p => p.items.forEach(q => { Q[q.key] = q; }));
  review.parts.forEach(p => {
    if (!p.keyPart) { if (!A.parts[p.key] && !p.stretch) A.parts[p.key] = "done"; return; }
    p.items.forEach(q => {
      const saved = e.items && e.items[q.key];
      const last = lastOf[q.ex];
      A.items[q.key] = saved ? JSON.parse(JSON.stringify(saved)) : {
        ex: q.ex, name: q.name, st: "done",
        kg: q.kg ? startKg(q, last) : undefined, planned: q.reps ? q.reps.slice() : undefined,
        reps: q.reps ? (q.kind === "max" && last && last.reps ? q.reps.map((v, i) => last.reps[i] != null ? last.reps[i] : v) : q.reps.slice()) : undefined,
        cal: q.cal !== undefined ? q.cal : undefined, holdSec: q.holdSec !== undefined ? q.holdSec : undefined,
        totalReps: q.totalReps !== undefined ? q.totalReps : undefined
      };
    });
  });
  const keyParts = review.parts.filter(p => p.keyPart), otherParts = review.parts.filter(p => !p.keyPart);
  const steps = keyParts.map(p => ({ id: "p:" + p.key, part: p })).concat(otherParts.length ? [{ id: "other" }] : [], [{ id: "end" }]);
  let si = 0, dirty = false, finished = false;

  // ---- the layer (full screen, joins the app's back stack)
  const rtl = document.documentElement.dir === "rtl";
  const el = h(`<div class="push rv" role="dialog" aria-label="${esc(rt("title"))}">
    <div class="rv-h"><div class="rv-top"><div><div class="rv-ttl">${esc(rt("title"))}</div><div class="rv-sub"></div></div>
      <button class="rv-sc" data-a="saveClose">${esc(rt("saveClose"))}</button></div><div class="rv-dots"></div></div>
    <div class="scroll rv-body"><div class="pad rv-pad"></div></div>
    <div class="rv-foot"><button class="btn soft" data-a="back">${esc(rt("back"))}</button><button class="btn primary" data-a="next"></button></div></div>`);
  document.body.appendChild(el);
  const layer = {
    kind: "push", el, key,
    close() {
      if (layer.closed) return; layer.closed = true;
      const i = stack.indexOf(layer); if (i >= 0) stack.splice(i, 1); syncBack();
      if (dirty && !finished) save(false, true);
      const cur = el.style.transform.match(/translateX\(([-\d.]+)px\)/);
      el.style.setProperty("--back", (cur ? cur[1] : 0) + "px"); el.style.transform = "";
      if (reduced()) { Motion.show(layer); el.remove(); } else { el.classList.remove("dragging"); const ms = Motion.layerOut(layer, true, 250); el.classList.add("closing"); setTimeout(() => el.remove(), ms); }
      rvOpen = null;
    }
  };
  stack.push(layer); syncBack(); rvOpen = layer; Motion.layerIn(layer, true);
  const pad = $(".rv-pad", el), sc = $(".rv-body", el);
  $(".rv-sub", el).textContent = [e.className, wdName(e.date) + " " + dm(e.date), e.time].concat(planOk ? [] : [rt("noPlan")]).join(" · ");

  async function save(final, quiet) {
    const data = { items: A.items, parts: A.parts, effort: A.effort, hurt: A.hurt, notes: A.notes };
    const res = await send({ cmd: "workoutSave", key, data, final: !!final });
    dirty = false;
    if (!quiet && !final) toast(rt("partSaved"));
    await loadReviews(); renderCurrentTab();
    return res;
  }
  on(el, "[data-a]", "click", async (ev, b) => {
    const a = b.dataset.a;
    if (a === "saveClose") { finished = true; await save(false); layer.close(); }
    else if (a === "back") { if (si > 0) { si--; render(-1); } else layer.close(); }
    else if (a === "next") {
      if (si < steps.length - 1) { si++; render(1); }
      else { finished = true; await save(true); renderDone(); }
    }
  });

  function dots() {
    if (steps.length < 2) return "";
    return steps.map((s, i) => `<div class="rv-dot ${i <= si ? "on" : ""} ${i === si ? "cur" : ""}"><span></span><b>${esc(s.id === "end" ? rt("finish") : s.id === "other" ? rt("other") : rt("partN", { k: s.part.key }))}</b></div>`).join("");
  }
  function render(dir) {
    const s = steps[si];
    $(".rv-dots", el).innerHTML = dots();
    $("[data-a=next]", el).textContent = si === steps.length - 1 ? rt("save") : rt("next");
    pad.innerHTML = "";
    if (s.id === "end") renderEnd(); else if (s.id === "other") renderOther(); else renderPart(s.part);
    sc.scrollTop = 0;
    if (dir) { pad.style.setProperty("--dir", (dir > 0 ? 1 : -1) * (rtl ? -1 : 1)); pad.classList.remove("anim-x"); void pad.offsetWidth; pad.classList.add("anim-x"); }
  }

  // ---- a key-lift part
  function renderPart(p) {
    pad.appendChild(h(`<div class="rv-ph"><b>${esc(p.label)}</b>${p.mode ? `<span>${esc(p.mode)}</span>` : ""}</div>`));
    p.items.forEach(q => pad.appendChild(itemCard(q, p)));
  }
  function thumb(q) {
    if (!q.video) return "";
    const id = W && W.youtubeId(q.video);
    const img = id ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" data-drop-on-error src="${esc(W.youtubeThumb(id))}">` : "";
    return `<button class="rv-vid ${id ? "" : "plain"}" data-play="${esc(q.key)}" aria-label="${esc(rt("play", { name: q.name }))}">${img}<span class="rv-play"><svg viewBox="0 0 10 12" aria-hidden="true"><path d="M1 1l8 5-8 5z"/></svg></span></button>`;
  }
  function itemCard(q) {
    const a = A.items[q.key], st = a.st;
    const counted = COUNTED[q.kind];
    const card = h(`<div class="rv-card"></div>`);
    const stLabel = st === "done" ? rt("done") : st === "changed" ? rt("changed") : rt("skip");
    card.innerHTML = `<div class="rv-row">${thumb(q)}<div class="rv-nm"><div class="rv-t"><span dir="auto">${esc(q.key)}. ${esc(q.name)}</span><span class="rv-st ${st}">${esc(stLabel)}</span></div>
        ${q.presc ? `<div class="rv-pl">${esc(rt("plan", { p: "" }))}<bdi>${esc(q.presc)}</bdi></div>` : ""}${!q.video && counted ? `<div class="rv-nv">${esc(rt("noVideo"))}</div>` : ""}</div></div>`;
    if (st === "skipped") {
      card.insertAdjacentHTML("beforeend", `<div class="rv-swap">${esc(rt("didInstead", { sub: a.sub || rt("rested") }))} · ${esc(a.reason ? rt("reasons")[REASON_IDS.indexOf(a.reason)] || a.reason : rt("noReason"))}</div>`);
    } else {
      const tg = TG[q.key];
      if (tg && tg.to != null && tg.from != null && typeof rp === "function") {
        const arrow = { up: "▲", down: "▼", same: "=", reps: "▲" }[tg.dir] || "";
        card.insertAdjacentHTML("beforeend", `<div class="rv-tgt">${esc(rp("today"))} ${arrow} ${weightHtml(tg.dir === "reps" ? tg.from : tg.to, q.equipment, KBC)} · ${esc(rp("last"))} ${weightHtml(tg.from, q.equipment, KBC)}</div>`);
      }
      if (q.kg) card.appendChild(q.equipment === "kettlebell" && KBC && typeof kbChipsEl === "function" && !a.kgOther && (a.kg == null || KB_HEX[a.kg]) ? kbRow(q, a) : kgRow(q, a));
      if (a.reps && q.reps) card.appendChild(repsRow(q, a));
      if (q.totalReps !== undefined) card.appendChild(numRow(rt("total"), a, "totalReps", q));
      if (q.cal !== undefined) card.appendChild(numRow(rt("cal"), a, "cal", q));
      if (q.holdSec !== undefined) card.appendChild(numRow(rt("hold"), a, "holdSec", q));
      const hint = lastLine(q);
      if (hint) card.insertAdjacentHTML("beforeend", `<div class="rv-last">${esc(hint)}</div>`);
      if (q.target && q.kind === "max") card.insertAdjacentHTML("beforeend", `<div class="rv-last">${esc(rt("target", { t: q.target.join("–") }))}</div>`);
    }
    card.insertAdjacentHTML("beforeend", `<div class="rv-chips3">
      <button class="rv-c ${st === "done" ? "on" : ""}" data-st="done">${esc(rt("done"))}</button>
      <button class="rv-c warn ${st === "changed" ? "on" : ""}" data-st="changed">${esc(rt("changed"))}</button>
      <button class="rv-c warn ${st === "skipped" ? "on" : ""}" data-st="skipped">${esc(rt("skip"))}</button></div>`);
    on(card, "[data-st]", "click", (ev, b) => {
      const v = b.dataset.st;
      if (v === "skipped") { skipSheet(q, a, () => refresh()); return; }
      // Back to the plan's sets and reps; the weight stays (the plan never gives it).
      // Reps already inside the plan's range stay too.
      autoCh.delete(q.key);
      if (v === "done") { const fresh = defaultsFor(q); if (a.reps && q.kind !== "max" && q.reps && W.repsAsPlanned(q, a.reps)) fresh.reps = a.reps; Object.assign(a, fresh, { kg: a.kg !== undefined ? a.kg : fresh.kg, st: "done", sub: null, reason: null }); }
      else { a.st = "changed"; a.sub = null; a.reason = null; }
      dirty = true; refresh();
    });
    const pb = $("[data-play]", card); if (pb) pb.onclick = () => openLink(q.video, q.name);
    function refresh() { card.replaceWith(itemCard(q)); }
    return card;
  }
  function defaultsFor(q) {
    const last = lastOf[q.ex];
    return { kg: q.kg ? startKg(q, last) : undefined, reps: q.reps ? q.reps.slice() : undefined, cal: q.cal, holdSec: q.holdSec, totalReps: q.totalReps };
  }
  // Kettlebells by colour (competition standard, kg on each chip); "Other weight…" opens the − / + row.
  function kbRow(q, a) {
    const unit = (rt("units") || {})[q.kg.unit] || q.kg.unit;
    const wrap = h(`<div class="rv-kb"><div class="rv-pl">${esc(unit)}</div></div>`);
    wrap.appendChild(kbChipsEl(a.kg, (v) => {
      if (v == null) { a.kgOther = true; }
      else { a.kg = v; a.kgOther = false; }
      dirty = true;
      const c = wrap.closest(".rv-card"); if (c) c.replaceWith(itemCard(q));
    }));
    return wrap;
  }
  // Items marked Changed by their reps alone go back to as written once the reps fit the plan again.
  const autoCh = new Set();
  const changed = (a) => { if (a.st === "done") a.st = "changed"; dirty = true; };
  const fmtKg = (v) => v == null ? "" : (Math.round(v * 100) / 100).toString();
  function kgRow(q, a) {
    const unit = ((rt("units") || {})[q.kg.unit] || q.kg.unit) + (q.kg.optional ? " (" + rt("opt") + ")" : "");
    const row = h(`<div class="rv-kg"><span>${esc(unit)}</span><div class="rv-step">
      <button class="rv-pm" data-d="-1" aria-label="${esc(rt("lessW"))}">−</button>
      <input type="number" inputmode="decimal" min="0" step="any" placeholder="${esc(rt("kgPh"))}" value="${esc(fmtKg(a.kg))}" aria-label="${esc(q.name + " " + unit)}">
      <button class="rv-pm" data-d="1" aria-label="${esc(rt("moreW"))}">+</button></div></div>`);
    const inp = $("input", row);
    const mark = () => { const st = row.closest(".rv-card"); const tag = st && $(".rv-st", st); if (tag && a.st === "changed") { tag.textContent = rt("changed"); tag.className = "rv-st changed"; } };
    on(row, "[data-d]", "click", (ev, b) => {
      a.kg = W.tapKg(q, a.kg, Number(b.dataset.d));
      inp.value = fmtKg(a.kg);
      // The plan never says the weight, so setting it is not a change from the plan.
      dirty = true;
    });
    inp.addEventListener("change", () => { const v = parseFloat(String(inp.value).replace(",", ".")); a.kg = isFinite(v) && v >= 0 && (v > 0 || !q.kg.optional) ? v : null; dirty = true; mark(); });
    return row;
  }
  function repsRow(q, a) {
    const isMax = q.kind === "max";
    const label = isMax ? rt("repsRound") : q.perSide ? rt("repsSide") : rt("repsSet");
    const row = h(`<div class="rv-reps"><span>${esc(label)}</span><div class="rv-boxes">${a.reps.map((v, i) => `<label><input type="number" inputmode="numeric" min="0" value="${v == null ? "" : esc(v)}" aria-label="${esc(q.name + " " + rt(isMax ? "roundN" : "setN", { n: i + 1 }))}"><span>${esc(rt(isMax ? "r" : "s") + (i + 1))}</span></label>`).join("")}</div></div>`);
    row.querySelectorAll("input").forEach((inp, i) => inp.addEventListener("change", () => {
      const v = parseInt(inp.value, 10); a.reps[i] = isFinite(v) && v >= 0 ? v : null;
      // Max effort has no "as written": filling it in is the answer.
      if (!isMax) {
        if (W.repsAsPlanned(q, a.reps)) { if (autoCh.delete(q.key)) a.st = "done"; dirty = true; }
        else { if (a.st === "done") autoCh.add(q.key); changed(a); }
        const tag = $(".rv-st", row.closest(".rv-card")); if (tag) { tag.textContent = rt(a.st === "changed" ? "changed" : "done"); tag.className = "rv-st " + a.st; }
      }
      else dirty = true;
      const c = row.closest(".rv-card"); if (c) c.querySelectorAll(".rv-c").forEach(x => x.classList.toggle("on", x.dataset.st === a.st));
    }));
    return row;
  }
  function numRow(label, a, field, q) {
    const row = h(`<div class="rv-kg"><span>${esc(label)}</span><input class="rv-one" type="number" inputmode="numeric" min="0" value="${a[field] == null ? "" : esc(a[field])}" aria-label="${esc(q.name + " " + label)}"></div>`);
    const inp = $("input", row);
    inp.addEventListener("change", () => { const v = parseFloat(inp.value); a[field] = isFinite(v) ? v : null; changed(a); });
    return row;
  }
  function lastLine(q) {
    const l = lastOf[q.ex]; if (!l) return "";
    const bits = [];
    if (l.kg != null) bits.push(fmtKg(l.kg) + " " + rt("kgPh"));
    if (l.reps && l.reps.some(v => v != null)) bits.push(l.reps.filter(v => v != null).join(" · "));
    if (l.cal != null) bits.push(l.cal + " cal");
    if (!bits.length) return "";
    let s = rt("last", { v: bits.join(" × "), d: T.wds[new Date(l.date + "T12:00:00Z").getUTCDay()] + " " + dm(l.date) });
    if (q.kind === "max" && l.best != null) s += " · " + rt("best", { n: l.best });
    return s;
  }

  // ---- "Didn't do it": what instead, and why
  function skipSheet(q, a, done) {
    const part = review.parts.find(p => p.items.includes(q));
    const fromPlan = part ? part.items.filter(x => x !== q).map(x => x.name) : [];
    const past = pastSwaps(r.log || {}, q.ex);
    const opts = [...new Set(past.concat(fromPlan, [rt("rested")]))].slice(0, 8);
    let sub = a.sub || null, reason = a.reason || null;
    const s = openSheet(`<div class="sh-t"><b>${esc(rt("insteadOf", { name: q.name }))}</b></div>
      <div class="sh-sub" style="margin:10px 0 6px">${esc(rt("whatDid"))}</div>
      <div class="rv-chips" id="rvSubs">${opts.map(o => `<button class="rv-c ${o === sub ? "on" : ""}" data-sub="${esc(o)}">${esc(o)}</button>`).join("")}</div>
      <input class="rv-text" id="rvOther" placeholder="${esc(rt("somethingElse"))}" aria-label="${esc(rt("somethingElse"))}" value="${sub && !opts.includes(sub) ? esc(sub) : ""}">
      <div class="sh-sub" style="margin:12px 0 6px">${esc(rt("why"))}</div>
      <div class="rv-chips" id="rvWhy">${rt("reasons").map((x, i) => `<button class="rv-c ${REASON_IDS[i] === reason ? "on" : ""}" data-why="${REASON_IDS[i]}">${esc(x)}</button>`).join("")}</div>
      <div style="display:flex;gap:8px;margin-top:16px"><button class="btn soft" style="flex:1" data-x="cancel">${esc(rt("cancel"))}</button><button class="btn primary" style="flex:2" data-x="save">${esc(rt("save"))}</button></div>`);
    const body = s.el;
    on(body, "[data-sub]", "click", (ev, b) => { sub = b.dataset.sub; $("#rvOther", body).value = ""; body.querySelectorAll("[data-sub]").forEach(x => x.classList.toggle("on", x === b)); });
    on(body, "[data-why]", "click", (ev, b) => { reason = reason === b.dataset.why ? null : b.dataset.why; body.querySelectorAll("[data-why]").forEach(x => x.classList.toggle("on", x.dataset.why === reason)); });
    $("#rvOther", body).addEventListener("input", (ev) => { if (ev.target.value.trim()) { sub = null; body.querySelectorAll("[data-sub]").forEach(x => x.classList.remove("on")); } });
    $("[data-x=cancel]", body).onclick = () => s.close();
    $("[data-x=save]", body).onclick = () => {
      const other = $("#rvOther", body).value.trim();
      a.st = "skipped"; a.sub = other || sub || rt("rested"); a.reason = reason; dirty = true;
      s.close(); done();
    };
  }

  // ---- parts without key lifts: one tap each
  function renderOther() {
    pad.appendChild(h(`<div class="rv-ph"><b>${esc(rt("other"))}</b><span>${esc(rt("otherSub"))}</span></div>`));
    otherParts.forEach(p => {
      const card = h(`<div class="rv-card"></div>`);
      const names = p.items.filter(q => q.kind !== "warmup");
      card.innerHTML = `<div class="rv-t"><span>${esc(p.label)}</span>${p.stretch ? `<span class="rv-st done">${esc(rt("nothing"))}</span>` : ""}</div>
        ${p.mode ? `<div class="rv-pl">${esc(p.mode)}</div>` : ""}
        <div class="rv-mini">${names.map(q => `<div>${q.video ? `<button class="rv-mp" data-play="${esc(q.key)}" aria-label="${esc(rt("play", { name: q.name }))}"><svg viewBox="0 0 10 12" aria-hidden="true"><path d="M1 1l8 5-8 5z"/></svg></button>` : ""}<span>${esc(q.key)}. ${esc(q.name)}</span>${q.presc ? `<span class="muted"> · ${esc(q.presc)}</span>` : ""}</div>`).join("")}</div>
        ${p.stretch ? "" : `<div class="rv-chips3">${["done", "partly", "skipped"].map(v => `<button class="rv-c ${v !== "done" ? "warn" : ""} ${A.parts[p.key] === v ? "on" : ""}" data-ps="${v}">${esc(rt(v === "done" ? "pDone" : v === "partly" ? "pPartly" : "pSkipped"))}</button>`).join("")}</div>`}`;
      on(card, "[data-ps]", "click", (ev, b) => { A.parts[p.key] = b.dataset.ps; dirty = true; card.querySelectorAll("[data-ps]").forEach(x => x.classList.toggle("on", x === b)); });
      on(card, "[data-play]", "click", (ev, b) => { const q = Q[b.dataset.play]; if (q) openLink(q.video, q.name); });
      pad.appendChild(card);
    });
  }

  // ---- Finish: effort, discomfort, notes
  function renderEnd() {
    const words = rt("words");
    const eff = h(`<div class="rv-card"><b>${esc(rt("hard"))}</b>
      <div class="rv-eff">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button class="rv-c ${A.effort === n ? "on" : ""}" data-eff="${n}" aria-label="${n} · ${esc(words[n])}">${n}</button>`).join("")}</div>
      <div class="rv-effw"><span>${esc(rt("easy"))}</span><b>${esc(A.effort ? words[A.effort] : "")}</b><span>${esc(rt("max"))}</span></div></div>`);
    on(eff, "[data-eff]", "click", (ev, b) => { A.effort = Number(b.dataset.eff); dirty = true; eff.querySelectorAll("[data-eff]").forEach(x => x.classList.toggle("on", x === b)); $(".rv-effw b", eff).textContent = words[A.effort]; });
    pad.appendChild(eff);

    const hurt = h(`<div class="rv-card"></div>`);
    const during = [rt("whole")].concat(review.parts.map(p => p.label));
    const drawHurt = () => {
      const on_ = !!A.hurt;
      hurt.innerHTML = `<b>${esc(rt("hurt"))}</b>
        <div class="rv-chips3"><button class="rv-c ${A.hurt === null && hurt.dataset.answered ? "on" : ""}" data-h="no">${esc(rt("no"))}</button><button class="rv-c warn ${on_ ? "on" : ""}" data-h="yes">${esc(rt("yesMark"))}</button></div>
        ${on_ ? `<div class="rv-chips">${rt("areas").map((x, i) => `<button class="rv-c warn ${A.hurt.areas.includes(AREA_IDS[i]) ? "on" : ""}" data-area="${AREA_IDS[i]}">${esc(x)}</button>`).join("")}</div>
          <div class="rv-chips3">${rt("levels").map((x, i) => `<button class="rv-c warn ${A.hurt.level === LEVEL_IDS[i] ? "on" : ""}" data-lvl="${LEVEL_IDS[i]}">${esc(x)}</button>`).join("")}</div>
          <div class="rv-chips"><span class="muted">${esc(rt("during"))}</span>${during.map(x => `<button class="rv-c warn ${A.hurt.during === x ? "on" : ""}" data-dur="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}`;
    };
    if (e.hurt === null && e.savedAt) hurt.dataset.answered = "1";
    drawHurt();
    on(hurt, "[data-h]", "click", (ev, b) => {
      hurt.dataset.answered = "1";
      A.hurt = b.dataset.h === "yes" ? (A.hurt || { areas: [], level: "mild", during: null }) : null;
      dirty = true; drawHurt();
    });
    on(hurt, "[data-area]", "click", (ev, b) => { const i = A.hurt.areas.indexOf(b.dataset.area); if (i >= 0) A.hurt.areas.splice(i, 1); else A.hurt.areas.push(b.dataset.area); dirty = true; drawHurt(); });
    on(hurt, "[data-lvl]", "click", (ev, b) => { A.hurt.level = b.dataset.lvl; dirty = true; drawHurt(); });
    on(hurt, "[data-dur]", "click", (ev, b) => { A.hurt.during = A.hurt.during === b.dataset.dur ? null : b.dataset.dur; dirty = true; drawHurt(); });
    pad.appendChild(hurt);

    const notes = h(`<label class="rv-card"><b>${esc(rt("notes"))}</b><textarea rows="3" placeholder="${esc(rt("notesPh"))}"></textarea></label>`);
    const ta = $("textarea", notes); ta.value = A.notes || "";
    ta.addEventListener("input", () => { A.notes = ta.value; dirty = true; });
    pad.appendChild(notes);
  }

  // ---- saved
  function renderDone() {
    const items = Object.values(A.items);
    const keyN = items.length;
    const ch = items.filter(x => x.st === "changed").length, sk = items.filter(x => x.st === "skipped");
    const lines = [];
    if (keyN) lines.push(rt("sumLifts", { n: keyN, c: ch, s: sk.length }));
    sk.forEach(x => lines.push(x.name + (document.documentElement.dir === "rtl" ? " ← " : " → ") + x.sub));
    if (A.effort) lines.push(rt("sumEffort", { n: A.effort }));
    if (A.hurt && A.hurt.areas.length) lines.push(rt("sumHurt", { a: A.hurt.areas.map(id => rt("areas")[AREA_IDS.indexOf(id)]).join(", "), l: rt("levels")[LEVEL_IDS.indexOf(A.hurt.level)] || "" }));
    $(".rv-dots", el).innerHTML = ""; $(".rv-sc", el).hidden = true; $(".rv-foot", el).hidden = true;
    pad.innerHTML = `<div class="rv-done"><div class="rv-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></div>
      <b>${esc(rt("savedT"))}</b><div class="rv-lines">${lines.map(x => `<div>${esc(x)}</div>`).join("")}</div>
      <div class="muted rv-note">${esc(rt("savedSub"))}</div><button class="btn primary big" data-a2="close">${esc(rt("close"))}</button></div>`;
    $("[data-a2=close]", pad).onclick = () => layer.close();
  }

  render(0);
}

// The newest earlier entry per exercise: weight, reps, calories, and the best single round.
function lastByExercise(log, cur) {
  const out = {};
  const before = (x) => x.date < cur.date || (x.date === cur.date && String(x.time) < String(cur.time));
  Object.values(log).filter(x => x && x.items && x.date && before(x))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .forEach(x => Object.values(x.items).forEach(it => {
      if (!it || !it.ex || it.st === "skipped") return;
      const prevBest = out[it.ex] ? out[it.ex].best : null;
      const top = it.reps ? Math.max(...it.reps.filter(v => v != null).concat([0])) : null;
      out[it.ex] = { date: x.date, kg: it.kg != null ? it.kg : null, reps: it.reps || null, cal: it.cal != null ? it.cal : null, best: Math.max(prevBest || 0, top || 0) || null };
    }));
  return out;
}
// What you did instead of this exercise before, most recent first.
function pastSwaps(log, ex) {
  const out = [];
  Object.values(log).sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .forEach(x => Object.values(x.items || {}).forEach(it => { if (it && it.ex === ex && it.st === "skipped" && it.sub && !out.includes(it.sub)) out.push(it.sub); }));
  return out.slice(0, 3);
}
