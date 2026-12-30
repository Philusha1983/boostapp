/*
 * Auto-Book: the weekly repeat (signed 14 Dec 2026), shared by the phone app and Chrome.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * The studio repeats a class's lifts for a 4-week cycle and writes in the plan
 * which way each one goes (▲ up, = same, ↻ a different exercise, deload words
 * down). The engine (review-engine.js, workoutPreview) applies that to the
 * weight you logged last time. Here:
 *   - the line on today's booked card: "▲ Squat 62.5 kg · = Lunge 12 kg";
 *   - Today's plan: last time and today per lift, why this number, earlier weeks;
 *   - the gym view: one lift at a time, big;
 *   - kettlebell colour chips (competition colours, with the kg on each) for the review.
 * The 5-minute reminder itself is a notification from the engine; it opens Today's plan.
 */
/* global S, K, LANG, esc, $, h, on, send, openPush, openSheet, wdName, dm, todayStr, backArrow, reduced, stack, syncBack */
"use strict";

const RP = {
  en: {
    h_tab: "Workouts", h_progress: "Progress", h_mine: "My workouts", h_best: "Best: ", h_1rm: "Estimated 1-rep max about {v} kg", h_edit: "Edit this review", h_effort: "Effort", h_hurt: "Discomfort", h_notes: "Notes", h_empty: "Nothing logged yet. After a lesson, Auto-Book asks how it went; your weights and notes show up here.", h_same: "same", h_swapped: "swapped", h_first: "first time", h_bestReps: "Best round: {n} reps", h_kg: "Top weight, kg", h_reps: "Best round, reps",
    todayPlan: "Today's plan", todayPlanSub: "Last time and today, per lift", weekPhase: "Week {n}: {phase}",
    last: "Last time", today: "Today", lastOn: "Last · {d}", why: "Why this number?", earlier: "Earlier weeks", hideEarlier: "Hide earlier weeks",
    gym: "Gym view", close: "Close", prevLift: "Previous", nextLift: "Next lift", doneG: "Done", nOfM: "{n} of {m}", screenOn: "Screen stays on",
    noPlan: "The studio hasn't posted today's plan yet. It usually shows up on the lesson day.", noRepeat: "Nothing in today's plan that you've logged before. Log this lesson afterwards and next week shows your numbers.",
    noLifts: "No lifts with numbers in today's plan.", coach: "Coach's note",
    same: "same", new: "new", moreReps: "same weight, more reps", beat: "beat {n} reps", noLast: "first time",
    cardMore: "Today's plan", other: "Other weight…",
    w_planUp: "The plan says {cue}. Last time you did {from}.", w_planDown: "The plan says {cue}.", w_planDownRef: "The plan says {cue}: your Week {w} was {ref}.",
    w_planWeek: "The plan says {cue}: that's {to} from your Week {w}.", w_planWeekUnknown: "The plan says {cue}, but there's no log from Week {w}. Start from last time.",
    w_planSame: "The plan keeps it the same as last week.", w_planReps: "The plan adds reps, tempo or a hold this week, not weight.", w_deload: "Deload week: no increase.",
    w_ownUp: "The plan gives no load cue. Last time every rep was done at effort 7 or less, so one step up.", w_ownSame: "The plan gives no load cue, and last time was hard or reps were missed, so the same weight.",
    w_sore: "You marked discomfort last time, so no increase until a lesson without it.", w_hard: "Last time felt 9–10 out of 10, so no increase.", w_missed: "You missed reps last time, so the same weight.",
    w_missedTwice: "Reps missed twice in a row: one step down.", w_noHistory: "No earlier log of this exercise yet.", w_swap: "A different exercise this week (was {was}). No number yet.",
    r_row: "Remind me 5 minutes before", r_why: "Last time and today's weights for the lifts that repeat, while you wait at the studio.",
    kb_row: "Kettlebell colours", kb_why: "Pick bells by competition colour (8 pink · 12 blue · 16 yellow · 20 purple · 24 green · 28 orange · 32 red · 36 grey). Turn off if your studio's bells aren't colour-coded.",
    colors: { pink: "pink", blue: "blue", yellow: "yellow", purple: "purple", green: "green", orange: "orange", red: "red", grey: "grey" }
  },
  he: {
    h_tab: "אימונים", h_progress: "התקדמות", h_mine: "האימונים שלי", h_best: "שיא: ", h_1rm: "חזרה מקסימלית משוערת כ-{v} ק״ג", h_edit: "לערוך את התיעוד", h_effort: "מאמץ", h_hurt: "אי-נוחות", h_notes: "הערות", h_empty: "עוד לא תועד כלום. אחרי שיעור Auto-Book שואל איך היה; המשקלים וההערות יופיעו כאן.", h_same: "אותו דבר", h_swapped: "הוחלף", h_first: "פעם ראשונה", h_bestReps: "סבב הכי טוב: {n} חזרות", h_kg: "משקל מרבי, ק״ג", h_reps: "סבב הכי טוב, חזרות",
    todayPlan: "התוכנית של היום", todayPlanSub: "בפעם הקודמת והיום, לכל תרגיל", weekPhase: "שבוע {n}: {phase}",
    last: "בפעם הקודמת", today: "היום", lastOn: "קודם · {d}", why: "למה המספר הזה?", earlier: "שבועות קודמים", hideEarlier: "להסתיר שבועות קודמים",
    gym: "תצוגת אימון", close: "סגירה", prevLift: "הקודם", nextLift: "התרגיל הבא", doneG: "סיום", nOfM: "{n} מתוך {m}", screenOn: "המסך נשאר דולק",
    noPlan: "הסטודיו עוד לא פרסם את התוכנית של היום. בדרך כלל היא מופיעה ביום השיעור.", noRepeat: "אין בתוכנית של היום תרגיל שתיעדת בעבר. תעד את השיעור אחריו, ובשבוע הבא יופיעו המספרים שלך.",
    noLifts: "אין בתוכנית של היום תרגילים עם מספרים.", coach: "הערת המאמן",
    same: "אותו דבר", new: "חדש", moreReps: "אותו משקל, יותר חזרות", beat: "לעבור {n} חזרות", noLast: "פעם ראשונה",
    cardMore: "התוכנית של היום", other: "משקל אחר…",
    w_planUp: "התוכנית אומרת {cue}. בפעם הקודמת: {from}.", w_planDown: "התוכנית אומרת {cue}.", w_planDownRef: "התוכנית אומרת {cue}: בשבוע {w} היה {ref}.",
    w_planWeek: "התוכנית אומרת {cue}: זה {to} משבוע {w} שלך.", w_planWeekUnknown: "התוכנית אומרת {cue}, אבל אין תיעוד משבוע {w}. מתחילים מהפעם הקודמת.",
    w_planSame: "התוכנית משאירה כמו בשבוע שעבר.", w_planReps: "השבוע התוכנית מוסיפה חזרות, קצב או החזקה, לא משקל.", w_deload: "שבוע הקלה: בלי תוספת.",
    w_ownUp: "בתוכנית אין הוראת משקל. בפעם הקודמת כל החזרות בוצעו במאמץ 7 ומטה, אז צעד אחד למעלה.", w_ownSame: "בתוכנית אין הוראת משקל, והפעם הקודמת הייתה קשה או שחסרו חזרות, אז אותו משקל.",
    w_sore: "סימנת אי-נוחות בפעם הקודמת, אז בלי תוספת עד שיעור בלעדיה.", w_hard: "בפעם הקודמת המאמץ היה 9–10 מתוך 10, אז בלי תוספת.", w_missed: "בפעם הקודמת חסרו חזרות, אז אותו משקל.",
    w_missedTwice: "חסרו חזרות פעמיים ברצף: צעד אחד למטה.", w_noHistory: "עוד אין תיעוד קודם של התרגיל הזה.", w_swap: "תרגיל אחר השבוע (במקום {was}). עוד אין מספר.",
    r_row: "תזכורת 5 דקות לפני", r_why: "המשקלים מהפעם הקודמת ושל היום לתרגילים שחוזרים, בזמן שמחכים בסטודיו.",
    kb_row: "צבעי קטלבלים", kb_why: "לבחור קטלבל לפי צבע תחרות (8 ורוד · 12 כחול · 16 צהוב · 20 סגול · 24 ירוק · 28 כתום · 32 אדום · 36 אפור). לכבות אם בסטודיו אין קטלבלים צבעוניים.",
    colors: { pink: "ורוד", blue: "כחול", yellow: "צהוב", purple: "סגול", green: "ירוק", orange: "כתום", red: "אדום", grey: "אפור" }
  },
  uk: {
    h_tab: "Тренування", h_progress: "Прогрес", h_mine: "Мої тренування", h_best: "Рекорд: ", h_1rm: "Орієнтовний максимум на 1 повтор ~{v} кг", h_edit: "Редагувати запис", h_effort: "Зусилля", h_hurt: "Дискомфорт", h_notes: "Нотатки", h_empty: "Ще нічого не записано. Після заняття Auto-Book питає, як пройшло; вага й нотатки з’являться тут.", h_same: "так само", h_swapped: "замінено", h_first: "уперше", h_bestReps: "Найкраще коло: {n} повт.", h_kg: "Найбільша вага, кг", h_reps: "Найкраще коло, повт.",
    todayPlan: "План на сьогодні", todayPlanSub: "Минулого разу і сьогодні, для кожної вправи", weekPhase: "Тиждень {n}: {phase}",
    last: "Минулого разу", today: "Сьогодні", lastOn: "Минулого · {d}", why: "Чому таке число?", earlier: "Попередні тижні", hideEarlier: "Сховати попередні тижні",
    gym: "Режим у залі", close: "Закрити", prevLift: "Назад", nextLift: "Наступна вправа", doneG: "Готово", nOfM: "{n} з {m}", screenOn: "Екран не гасне",
    noPlan: "Студія ще не опублікувала план на сьогодні. Зазвичай він з'являється в день заняття.", noRepeat: "У сьогоднішньому плані немає вправ, які ви вже записували. Запишіть це заняття, і наступного тижня тут будуть ваші числа.",
    noLifts: "У сьогоднішньому плані немає вправ із числами.", coach: "Нотатка тренера",
    same: "так само", new: "нова", moreReps: "та сама вага, більше повторів", beat: "побити {n} повт.", noLast: "уперше",
    cardMore: "План на сьогодні", other: "Інша вага…",
    w_planUp: "План каже {cue}. Минулого разу: {from}.", w_planDown: "План каже {cue}.", w_planDownRef: "План каже {cue}: на тижні {w} було {ref}.",
    w_planWeek: "План каже {cue}: це {to} з вашого тижня {w}.", w_planWeekUnknown: "План каже {cue}, але запису з тижня {w} немає. Почніть з минулого разу.",
    w_planSame: "План лишає як минулого тижня.", w_planReps: "Цього тижня план додає повтори, темп чи утримання, а не вагу.", w_deload: "Тиждень розвантаження: без збільшення.",
    w_ownUp: "У плані немає вказівки щодо ваги. Минулого разу всі повтори при зусиллі 7 або менше, тож на крок більше.", w_ownSame: "У плані немає вказівки щодо ваги, а минулого разу було важко або бракувало повторів, тож та сама вага.",
    w_sore: "Минулого разу ви позначили дискомфорт, тож без збільшення до заняття без нього.", w_hard: "Минулого разу зусилля 9–10 з 10, тож без збільшення.", w_missed: "Минулого разу бракувало повторів, тож та сама вага.",
    w_missedTwice: "Двічі поспіль бракувало повторів: на крок менше.", w_noHistory: "Попередніх записів цієї вправи ще немає.", w_swap: "Цього тижня інша вправа (замість {was}). Числа ще немає.",
    r_row: "Нагадати за 5 хвилин", r_why: "Вага минулого разу і на сьогодні для вправ, що повторюються, поки ви чекаєте в студії.",
    kb_row: "Кольори гир", kb_why: "Обирайте гирі за змагальним кольором (8 рожева · 12 синя · 16 жовта · 20 фіолетова · 24 зелена · 28 помаранчева · 32 червона · 36 сіра). Вимкніть, якщо гирі у студії не кольорові.",
    colors: { pink: "рожева", blue: "синя", yellow: "жовта", purple: "фіолетова", green: "зелена", orange: "помаранчева", red: "червона", grey: "сіра" }
  },
  ru: {
    h_tab: "Тренировки", h_progress: "Прогресс", h_mine: "Мои тренировки", h_best: "Рекорд: ", h_1rm: "Примерный максимум на 1 повтор ~{v} кг", h_edit: "Изменить запись", h_effort: "Усилие", h_hurt: "Дискомфорт", h_notes: "Заметки", h_empty: "Пока ничего не записано. После занятия Auto-Book спросит, как прошло; вес и заметки появятся здесь.", h_same: "так же", h_swapped: "заменено", h_first: "впервые", h_bestReps: "Лучший круг: {n} повт.", h_kg: "Наибольший вес, кг", h_reps: "Лучший круг, повт.",
    todayPlan: "План на сегодня", todayPlanSub: "В прошлый раз и сегодня, для каждого упражнения", weekPhase: "Неделя {n}: {phase}",
    last: "В прошлый раз", today: "Сегодня", lastOn: "Прошлый · {d}", why: "Почему такое число?", earlier: "Прошлые недели", hideEarlier: "Скрыть прошлые недели",
    gym: "Режим в зале", close: "Закрыть", prevLift: "Назад", nextLift: "Следующее", doneG: "Готово", nOfM: "{n} из {m}", screenOn: "Экран не гаснет",
    noPlan: "Студия ещё не опубликовала план на сегодня. Обычно он появляется в день занятия.", noRepeat: "В сегодняшнем плане нет упражнений, которые вы уже записывали. Запишите это занятие, и на следующей неделе здесь будут ваши числа.",
    noLifts: "В сегодняшнем плане нет упражнений с числами.", coach: "Заметка тренера",
    same: "так же", new: "новое", moreReps: "тот же вес, больше повторов", beat: "побить {n} повт.", noLast: "впервые",
    cardMore: "План на сегодня", other: "Другой вес…",
    w_planUp: "План говорит {cue}. В прошлый раз: {from}.", w_planDown: "План говорит {cue}.", w_planDownRef: "План говорит {cue}: на неделе {w} было {ref}.",
    w_planWeek: "План говорит {cue}: это {to} с вашей недели {w}.", w_planWeekUnknown: "План говорит {cue}, но записи с недели {w} нет. Начните с прошлого раза.",
    w_planSame: "План оставляет как на прошлой неделе.", w_planReps: "На этой неделе план добавляет повторы, темп или удержание, а не вес.", w_deload: "Неделя разгрузки: без прибавки.",
    w_ownUp: "В плане нет указаний по весу. В прошлый раз все повторы при усилии 7 или меньше, поэтому на шаг больше.", w_ownSame: "В плане нет указаний по весу, а в прошлый раз было тяжело или не хватило повторов, поэтому тот же вес.",
    w_sore: "В прошлый раз вы отметили дискомфорт, поэтому без прибавки до занятия без него.", w_hard: "В прошлый раз усилие 9–10 из 10, поэтому без прибавки.", w_missed: "В прошлый раз не хватило повторов, поэтому тот же вес.",
    w_missedTwice: "Дважды подряд не хватило повторов: на шаг меньше.", w_noHistory: "Прошлых записей этого упражнения ещё нет.", w_swap: "На этой неделе другое упражнение (вместо {was}). Числа ещё нет.",
    r_row: "Напомнить за 5 минут", r_why: "Вес в прошлый раз и на сегодня для повторяющихся упражнений, пока вы ждёте в студии.",
    kb_row: "Цвета гирь", kb_why: "Выбирайте гири по соревновательному цвету (8 розовая · 12 синяя · 16 жёлтая · 20 фиолетовая · 24 зелёная · 28 оранжевая · 32 красная · 36 серая). Выключите, если гири в студии не цветные.",
    colors: { pink: "розовая", blue: "синяя", yellow: "жёлтая", purple: "фиолетовая", green: "зелёная", orange: "оранжевая", red: "красная", grey: "серая" }
  },
  ar: {
    h_tab: "التمارين", h_progress: "التقدّم", h_mine: "تماريني", h_best: "الأفضل: ", h_1rm: "أقصى تكرار واحد تقديريًا نحو {v} كغ", h_edit: "تعديل هذا التسجيل", h_effort: "الجهد", h_hurt: "انزعاج", h_notes: "ملاحظات", h_empty: "لم يُسجَّل شيء بعد. بعد الدرس يسألك Auto-Book كيف كان؛ ستظهر أوزانك وملاحظاتك هنا.", h_same: "نفسه", h_swapped: "مُستبدل", h_first: "أول مرة", h_bestReps: "أفضل جولة: {n} تكرارات", h_kg: "أعلى وزن، كغ", h_reps: "أفضل جولة، تكرارات",
    todayPlan: "خطة اليوم", todayPlanSub: "المرة الماضية واليوم لكل تمرين", weekPhase: "الأسبوع {n}: {phase}",
    last: "المرة الماضية", today: "اليوم", lastOn: "السابق · {d}", why: "لماذا هذا الرقم؟", earlier: "الأسابيع السابقة", hideEarlier: "إخفاء الأسابيع السابقة",
    gym: "عرض الصالة", close: "إغلاق", prevLift: "السابق", nextLift: "التمرين التالي", doneG: "تم", nOfM: "{n} من {m}", screenOn: "تبقى الشاشة مضاءة",
    noPlan: "لم ينشر الاستوديو خطة اليوم بعد. تظهر عادةً في يوم الدرس.", noRepeat: "لا يوجد في خطة اليوم تمرين سجّلته من قبل. سجّل هذا الدرس بعده، وفي الأسبوع القادم ستظهر أرقامك هنا.",
    noLifts: "لا توجد في خطة اليوم تمارين بأرقام.", coach: "ملاحظة المدرب",
    same: "نفسه", new: "جديد", moreReps: "نفس الوزن، تكرارات أكثر", beat: "تجاوز {n} تكرارات", noLast: "أول مرة",
    cardMore: "خطة اليوم", other: "وزن آخر…",
    w_planUp: "الخطة تقول {cue}. المرة الماضية: {from}.", w_planDown: "الخطة تقول {cue}.", w_planDownRef: "الخطة تقول {cue}: في الأسبوع {w} كان {ref}.",
    w_planWeek: "الخطة تقول {cue}: أي {to} من أسبوعك {w}.", w_planWeekUnknown: "الخطة تقول {cue}، لكن لا يوجد سجل من الأسبوع {w}. ابدأ من المرة الماضية.",
    w_planSame: "الخطة تُبقيه كالأسبوع الماضي.", w_planReps: "هذا الأسبوع تضيف الخطة تكرارات أو إيقاعًا أو ثباتًا، لا وزنًا.", w_deload: "أسبوع تخفيف: بلا زيادة.",
    w_ownUp: "لا تذكر الخطة الوزن. في المرة الماضية أكملت كل التكرارات بجهد 7 أو أقل، لذا خطوة واحدة أعلى.", w_ownSame: "لا تذكر الخطة الوزن، وكانت المرة الماضية صعبة أو نقصت تكرارات، لذا نفس الوزن.",
    w_sore: "سجّلت انزعاجًا في المرة الماضية، لذا بلا زيادة حتى درس بدونه.", w_hard: "كان الجهد في المرة الماضية 9–10 من 10، لذا بلا زيادة.", w_missed: "نقصت تكرارات في المرة الماضية، لذا نفس الوزن.",
    w_missedTwice: "نقصت تكرارات مرتين متتاليتين: خطوة واحدة أقل.", w_noHistory: "لا يوجد سجل سابق لهذا التمرين بعد.", w_swap: "تمرين مختلف هذا الأسبوع (بدل {was}). لا رقم بعد.",
    r_row: "ذكّرني قبل 5 دقائق", r_why: "أوزان المرة الماضية واليوم للتمارين المتكررة، أثناء انتظارك في الاستوديو.",
    kb_row: "ألوان الكيتلبل", kb_why: "اختر الكيتلبل حسب لون المنافسات (8 وردي · 12 أزرق · 16 أصفر · 20 بنفسجي · 24 أخضر · 28 برتقالي · 32 أحمر · 36 رمادي). أوقفه إن لم تكن أوزان الاستوديو ملوّنة.",
    colors: { pink: "وردي", blue: "أزرق", yellow: "أصفر", purple: "بنفسجي", green: "أخضر", orange: "برتقالي", red: "أحمر", grey: "رمادي" }
  }
};
function rp(key, p) {
  const d = RP[LANG] || RP.en;
  let s = d[key] != null ? d[key] : RP.en[key];
  if (typeof s !== "string") return s;
  return p ? s.replace(/\{(\w+)\}/g, (m, k) => p[k] != null ? p[k] : m) : s;
}

// ---- kettlebell colours (competition standard; other sizes have none) ----
const KB_HEX = { 8: ["#f2a5c0", "#3a0f1f"], 12: ["#2f6fd6", "#fff"], 16: ["#f5d32a", "#3a3000"], 20: ["#7b4fc4", "#fff"], 24: ["#2e9b4e", "#fff"], 28: ["#f08a24", "#2b1400"], 32: ["#d63a2f", "#fff"], 36: ["#8c9196", "#fff"] };
const kbName = (kg) => { const c = window.WorkoutLog && WorkoutLog.kbColor(kg); return c ? (rp("colors")[c] || c) : null; };
const fmtW = (v) => v == null ? "" : (Math.round(v * 100) / 100).toString();
// "yellow 16" with a colour dot for bells (when the switch is on), else "16 kg".
const ltr = (x) => `<bdi dir="ltr">${x}</bdi>`;   // numbers and kg keep their order in Hebrew/Arabic
const repsHtml = (r) => ltr(esc(r.filter(v => v != null).join("·")));
function weightHtml(v, eq, colors) {
  if (v == null) return "";
  const hex = colors && eq === "kettlebell" && KB_HEX[v];
  return hex ? `<span class="kbdot" style="background:${hex[0]}" aria-hidden="true"></span>${esc(kbName(v) + " " + fmtW(v))}` : ltr(esc(fmtW(v) + " kg"));
}
// Colour chips for the review's weight row. onPick(kg) or onPick(null) for "Other weight…".
function kbChipsEl(current, onPick) {
  const row = h(`<div class="kbchips" role="radiogroup">${Object.keys(KB_HEX).map(k => {
    const [bg, fg] = KB_HEX[k], on_ = Number(k) === current;
    return `<button class="kbc${on_ ? " on" : ""}" role="radio" aria-checked="${on_}" data-kb="${k}" style="background:${bg};color:${fg}" aria-label="${esc(k + " kg " + kbName(Number(k)))}">${k}${on_ ? " ✓" : ""}</button>`;
  }).join("")}<button class="kbc other" data-kb="other">${esc(rp("other"))}</button></div>`);
  on(row, "[data-kb]", "click", (e, b) => { const v = b.dataset.kb === "other" ? null : Number(b.dataset.kb); onPick(v); });
  return row;
}

// ---- the preview (engine) -------------------------------------------------
const repCache = new Map();
function previewFor(L, fresh) {
  const k = L.date + " " + L.time + " " + L.className;
  const hit = repCache.get(k);
  if (hit && !fresh && Date.now() - hit.at < 10 * 60e3) return hit.p;
  const p = send({ cmd: "workoutPreview", date: L.date, time: L.time, className: L.className, startAt: L.startAt || null }).catch(() => null);
  repCache.set(k, { at: Date.now(), p });
  return p;
}
const ARROW = { up: "▲", down: "▼", same: "=", reps: "▲", swap: "↻" };
function toText(l, colors) {
  if (l.dir === "swap") return esc(rp("new"));
  if (l.from == null) {
    if (l.kind === "max" && l.best) return esc(rp("beat", { n: l.best }));
    if (l.hist.length && l.reps && l.reps.some(v => v != null)) return repsHtml(l.reps) + (l.dir === "same" ? "" : " ▲");
    return esc(rp("noLast"));
  }
  if (l.dir === "reps") return weightHtml(l.from, l.equipment, colors) + " · " + esc(rp("moreReps"));
  return weightHtml(l.to != null ? l.to : l.from, l.equipment, colors) + (l.dir === "up" || l.dir === "down" ? ` <span class="rp-d">${ltr("(" + (l.to > l.from ? "+" : "−") + fmtW(Math.abs(l.to - l.from)) + ")")}</span>` : "");
}
function lastText(l, colors) {
  const h0 = l.hist[l.hist.length - 1];
  if (!h0) return esc(rp("noLast"));
  const bits = [];
  if (h0.kg != null) bits.push(weightHtml(h0.kg, l.equipment, colors));
  if (h0.reps && h0.reps.some(v => v != null)) bits.push(repsHtml(h0.reps));
  return bits.join(" × ") || esc("✓");
}
function whyText(l, colors) {
  const kg = (v) => v == null ? "" : (colors && l.equipment === "kettlebell" && kbName(v) ? kbName(v) + " " + fmtW(v) : fmtW(v) + " kg");
  const ref = l.refWeek && l.hist.slice().reverse().find(x => x.week === l.refWeek);
  return (l.why || []).map(c => {
    if (c === "planDown" && ref) return rp("w_planDownRef", { cue: l.cue || "", w: l.refWeek, ref: kg(ref.kg) });
    return rp("w_" + c, { cue: l.cue || "", from: kg(l.from), to: kg(l.to), w: l.refWeek || "", was: l.was || "" });
  }).join(" ");
}

// ---- the line on today's booked card --------------------------------------
function repeatLine(L, cardEl) {
  previewFor(L).then(p => {
    if (!p || !p.ok || !p.repeats || !cardEl.isConnected) return;
    const shown = p.lifts.filter(l => l.hist.length && l.dir !== "none").slice(0, 3);
    if (!shown.length) return;
    const txt = shown.map(l => `<span class="rp-${l.dir}">${ARROW[l.dir] || ""}</span> ${esc(shortName(l.name))} ${l.dir === "swap" ? esc(rp("new")) : l.from == null ? (l.reps ? repsHtml(l.reps) : "") : weightHtml(l.dir === "reps" || l.dir === "same" ? l.from : l.to, l.equipment, p.kbColors)}`).join(" · ");
    const b = h(`<button class="rp-line"><span class="rp-tx">${txt}</span><span class="rp-go">${esc(rp("cardMore"))} ${document.documentElement.dir === "rtl" ? "‹" : "›"}</span></button>`);
    b.onclick = (e) => { e.stopPropagation(); openTodayPlan(L); };
    const acts = $(".cacts", cardEl);
    if (acts) cardEl.insertBefore(b, acts); else cardEl.appendChild(b);
  });
}
const shortName = (n) => { const w = String(n).split(/\s+/); return w.length > 3 ? w.slice(-2).join(" ") : n; };

// ---- Today's plan ----------------------------------------------------------
async function openTodayPlan(L) {
  const head = String(L.className).toUpperCase();
  openPush(rp("todayPlan") + " · " + head, typeof t === "function" ? t("tab_lessons") : "", async (pad, layer) => {
    pad.innerHTML = `<div class="skel"></div><div class="skel"></div>`;
    const p = await previewFor(L, true);
    if (!p || !p.ok) { pad.innerHTML = `<div class="empty">${esc(rp("noPlan"))}</div>`; return; }
    const sub = [wdName(p.date) + " " + dm(p.date) + " · " + p.time].concat(p.week && p.phase ? [rp("weekPhase", { n: p.week, phase: p.phase })] : []).join(" · ");
    pad.innerHTML = `<div class="muted small">${esc(sub)}</div>`;
    if (!p.hasPlan) { pad.appendChild(h(`<div class="empty">${esc(rp("noPlan"))}</div>`)); return; }
    if (p.prose) pad.appendChild(h(`<div class="rp-coach"><b>${esc(rp("coach"))}</b> ${esc(p.prose.length > 260 ? p.prose.slice(0, 257) + "…" : p.prose)}</div>`));
    if (!p.lifts.length) { pad.appendChild(h(`<div class="empty">${esc(rp("noLifts"))}</div>`)); return; }
    if (!p.repeats) pad.appendChild(h(`<div class="rp-note">${esc(rp("noRepeat"))}</div>`));
    p.lifts.forEach(l => pad.appendChild(liftCard(l, p.kbColors)));
    const g = h(`<button class="btn primary big rp-gymb">${esc(rp("gym"))}</button>`);
    g.onclick = () => openGym(p);
    pad.appendChild(g);
  });
}
function liftCard(l, colors) {
  const h0 = l.hist[l.hist.length - 1];
  const card = h(`<div class="rp-card">
    <div class="rp-t"><b>${esc(l.key + ". " + l.name)}</b><span class="muted small">${ltr(esc(l.presc || ""))}</span></div>
    <div class="rp-boxes">
      <div class="rp-box"><span>${esc(h0 ? rp("lastOn", { d: wdName(h0.date) + " " + dm(h0.date) }) : rp("last"))}</span><b>${lastText(l, colors)}</b></div>
      <div class="rp-box rp-${l.dir}"><span>${esc(rp("today"))} ${ARROW[l.dir] || ""}</span><b>${toText(l, colors)}</b></div>
    </div>
    ${l.cue ? `<div class="muted small">${ltr(esc(l.cue))}</div>` : ""}
    <div class="rp-acts"><button class="rp-chip" data-x="why">${esc(rp("why"))}</button>${l.hist.length > 1 ? `<button class="rp-chip" data-x="earlier">${esc(rp("earlier"))}</button>` : ""}</div>
    <div class="rp-more" hidden></div></div>`);
  const more = $(".rp-more", card);
  let open = null;
  on(card, "[data-x]", "click", (e, b) => {
    const x = b.dataset.x;
    if (open === x) { more.hidden = true; open = null; return; }
    open = x; more.hidden = false;
    if (x === "why") more.innerHTML = `<div class="rp-why">${esc(whyText(l, colors))}</div>`;
    else {
      const max = Math.max(...l.hist.map(r => r.kg || 0), l.to || 0, 1);
      more.innerHTML = l.hist.map(r => `<div class="rp-h"><span>${esc(dm(r.date))}${r.week ? " · W" + r.week : ""}</span><span class="rp-bar"><i style="width:${Math.round((r.kg || 0) / max * 100)}%"></i></span><span>${r.st === "skipped" ? esc("→ " + (r.sub || "")) : (r.kg != null ? weightHtml(r.kg, l.equipment, colors) : "") + (r.reps ? " · " + repsHtml(r.reps) : "")}</span></div>`).join("");
    }
  });
  return card;
}

// ---- gym view: one lift at a time, big, screen on --------------------------
async function openGym(p) {
  const lifts = p.lifts;
  let i = 0, lock = null;
  try { if (navigator.wakeLock) lock = await navigator.wakeLock.request("screen"); } catch (e) { lock = null; }
  const el = h(`<div class="rp-gym" role="dialog" aria-label="${esc(rp("gym"))}"></div>`);
  document.body.appendChild(el);
  const layer = { kind: "push", el, close() { const k = stack.indexOf(layer); if (k >= 0) stack.splice(k, 1); syncBack(); try { lock && lock.release(); } catch (e) {} Motion.leave(layer); } };
  stack.push(layer); syncBack(); Motion.layerIn(layer, true);
  const draw = () => {
    const l = lifts[i], h0 = l.hist[l.hist.length - 1];
    el.innerHTML = `<div class="rp-gtop"><button class="rp-gx">${esc(rp("close"))}</button><span>${esc(rp("nOfM", { n: i + 1, m: lifts.length }))}${lock ? " · " + esc(rp("screenOn")) : ""}</span></div>
      <div class="rp-gk">${esc(l.key + " · " + l.part)}</div><div class="rp-gn">${esc(l.name)}</div><div class="rp-gp">${ltr(esc(l.presc || ""))}</div>
      <div class="rp-gbig rp-${l.dir}"><span>${esc(rp("today"))} ${ARROW[l.dir] || ""}</span><b>${toText(l, p.kbColors)}</b></div>
      <div class="rp-gl">${esc(rp("last"))}: ${lastText(l, p.kbColors)}${h0 ? " · " + esc(wdName(h0.date) + " " + dm(h0.date)) : ""}</div>
      <div class="rp-gw">${esc(whyText(l, p.kbColors))}</div>
      <div class="rp-gnav"><button class="rp-gprev"${i ? "" : " disabled"}>${esc(rp("prevLift"))}</button><button class="rp-gnext">${esc(i === lifts.length - 1 ? rp("doneG") : rp("nextLift"))}</button></div>`;
    $(".rp-gx", el).onclick = () => layer.close();
    $(".rp-gprev", el).onclick = () => { if (i) { i--; draw(); turn(-1); } };
    $(".rp-gnext", el).onclick = () => { if (i === lifts.length - 1) layer.close(); else { i++; draw(); turn(1); } };
  };
  const turn = (d) => Motion.shared([], [...el.children].slice(1, -1), d);
  draw();
}

// The 5-minute reminder opens "plan:<date> <time> <className>".
function openPlanKey(k) {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) (.+)$/.exec(String(k || ""));
  if (m) openTodayPlan({ date: m[1], time: m[2], className: m[3] });
}

// ---- History › Workouts: Progress per lift + My workouts (no 7-day limit) ----
const WX = { ex: null, data: null };
const wxEq = (it) => /\b(kb|kettlebells?)\b/i.test(it.name || it.ex || "") ? "kettlebell" : "";
const wxDate = (d) => { try { return new Date(d + "T12:00:00").toLocaleDateString(document.documentElement.lang || undefined, { day: "numeric", month: "short" }); } catch (x) { return d; } };
const wxBestRep = (it) => (it && it.reps ? Math.max(0, ...it.reps.filter(v => v != null)) : 0) || null;
async function renderWorkouts(box) {
  if (!box) return;
  if (!WX.data) box.innerHTML = `<div class="muted">…</div>`;
  const r = await send({ cmd: "workoutHistory" }).catch(() => null);
  WX.data = r && r.ok ? r : { list: [], kbColors: true };
  const list = WX.data.list, colors = WX.data.kbColors;
  if (!list.length) { box.innerHTML = `<div class="rp-card muted">${esc(rp("h_empty"))}</div>`; return; }
  // lifts seen, newest first
  const byEx = new Map();
  list.forEach(w => Object.values(w.items || {}).forEach(it => {
    if (!it || !it.ex || (it.st === "skipped" && !it.sub)) return;
    if (!byEx.has(it.ex)) byEx.set(it.ex, { ex: it.ex, name: it.name || it.ex, eq: wxEq(it), pts: [] });
    const e = byEx.get(it.ex); e.last = w.date + w.time;
    if (!it.sub) e.pts.push({ date: w.date, kg: it.kg != null ? it.kg : null, rep: wxBestRep(it), reps: it.reps || null });
  }));
  const lifts = [...byEx.values()].filter(e => e.pts.length).sort((a, b) => b.last.localeCompare(a.last));
  if (!WX.ex || !byEx.has(WX.ex)) WX.ex = lifts[0] && lifts[0].ex;
  const cur = byEx.get(WX.ex);
  let prog = "";
  if (cur) {
    const pts = cur.pts.slice(-8), useKg = pts.some(p => p.kg != null);
    const val = (p) => useKg ? p.kg : p.rep;
    const max = Math.max(1, ...pts.map(p => val(p) || 0));
    const best = Math.max(0, ...cur.pts.map(p => val(p) || 0));
    const bestPt = cur.pts.slice().reverse().find(p => val(p) === best);
    let est = "";
    if (useKg && cur.eq !== "kettlebell" && !/\b(?:pull|chin)-up\b|\bdips?\b/.test(cur.ex) && bestPt && bestPt.rep && bestPt.rep > 1 && bestPt.rep <= 12) est = `<div class="muted">${esc(rp("h_1rm", { v: Math.round(bestPt.kg * (1 + bestPt.rep / 30)) }))}</div>`;
    prog = `<div class="rp-card">
      <div class="wx-chips" role="tablist">${lifts.slice(0, 12).map(e => `<button class="rp-chip ${e.ex === WX.ex ? "on" : ""}" data-wxex="${esc(e.ex)}">${esc(shortName(e.name))}</button>`).join("")}</div>
      <div class="muted">${esc(rp(useKg ? "h_kg" : "h_reps"))}</div>
      <div class="wx-cols">${pts.map(p => { const v = val(p); return `<div class="wx-col"><b>${v == null ? "–" : useKg ? weightHtml(v, cur.eq, colors) : esc(v)}</b><i style="height:${v ? Math.max(6, Math.round(v / max * 100)) : 2}%"></i><span class="wx-d">${esc(wxDate(p.date))}</span></div>`; }).join("")}</div>
      <div>${useKg ? esc(rp("h_best")) + weightHtml(best, cur.eq, colors) : esc(rp("h_bestReps", { n: best }))}</div>${est}
    </div>`;
  }
  // my workouts, newest first; each lift compared with the previous log of it
  const prevOf = new Map(), rowsFor = new Map();
  list.forEach(w => {
    rowsFor.set(w.key, Object.values(w.items || {}).filter(it => it && it.ex).map(it => {
      const prev = prevOf.get(it.ex), eq = wxEq(it);
      let what, cmp = "";
      if (it.sub) { what = "↻ " + esc(it.sub); cmp = rp("h_swapped"); }
      else if (it.st === "skipped") what = esc(rt("skip"));
      else {
        const bits = [];
        if (it.kg != null) bits.push(weightHtml(it.kg, eq, colors));
        if (it.reps && it.reps.some(v => v != null)) bits.push(repsHtml(it.reps));
        what = bits.join(" × ") || "✓";
        if (!prev) cmp = rp("h_first");
        else if (it.kg != null && prev.kg != null && it.kg !== prev.kg) cmp = (it.kg > prev.kg ? "▲ +" : "▼ −") + fmtW(Math.abs(it.kg - prev.kg));
        else if (wxBestRep(it) && prev.rep && wxBestRep(it) !== prev.rep) cmp = (wxBestRep(it) > prev.rep ? "▲ +" : "▼ −") + Math.abs(wxBestRep(it) - prev.rep);
        else cmp = "= " + rp("h_same");
        prevOf.set(it.ex, { kg: it.kg != null ? it.kg : null, rep: wxBestRep(it) });
      }
      return `<div class="wx-r"><span>${esc(shortName(it.name || it.ex))}</span><span>${what}</span><span class="muted"><bdi dir="ltr">${esc(cmp)}</bdi></span></div>`;
    }));
  });
  const cards = list.slice().reverse().map(w => {
    const foot = [];
    if (w.effort) foot.push(`<span>${esc(rp("h_effort"))}: ${esc(w.effort)}/10</span>`);
    if (w.hurt && w.hurt.areas && w.hurt.areas.length) foot.push(`<span class="wx-hurt">${esc(rp("h_hurt"))}: ${esc(w.hurt.areas.map(id => rt("areas")[AREA_IDS.indexOf(id)] || id).join(", "))}${w.hurt.level ? " · " + esc(rt("levels")[LEVEL_IDS.indexOf(w.hurt.level)] || "") : ""}</span>`);
    if (w.notes) foot.push(`<span>${esc(rp("h_notes"))}: ${esc(w.notes)}</span>`);
    const wk = w.week ? " · " + (w.phase ? w.phase : "W" + w.week) : "";
    return `<div class="rp-card wx-card"><div class="wx-t"><b>${esc(w.className)}</b><span class="muted">${esc(wxDate(w.date) + " " + w.time + wk)}</span></div>
      <div class="wx-rows">${(rowsFor.get(w.key) || []).join("")}</div><div class="wx-f">${foot.join("")}</div>
      <button class="rp-chip" data-wxedit="${esc(w.key)}">${esc(rp("h_edit"))}</button></div>`;
  }).join("");
  box.innerHTML = (prog ? `<h3 class="wx-h">${esc(rp("h_progress"))}</h3>` + prog : "") + `<h3 class="wx-h">${esc(rp("h_mine"))}</h3>` + cards;
  box.onclick = (e) => {
    const c = e.target.closest("[data-wxex]"); if (c) { WX.ex = c.dataset.wxex; renderWorkouts(box); return; }
    const ed = e.target.closest("[data-wxedit]"); if (ed && typeof openReview === "function") openReview(ed.dataset.wxedit);
  };
}
