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
function weightHtml(v, eq, colors) {
  if (v == null) return "";
  const hex = colors && eq === "kettlebell" && KB_HEX[v];
  return hex ? `<span class="kbdot" style="background:${hex[0]}" aria-hidden="true"></span>${esc(kbName(v) + " " + fmtW(v))}` : esc(fmtW(v) + " kg");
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
    if (l.hist.length && l.reps && l.reps.some(v => v != null)) return esc(l.reps.filter(v => v != null).join("·")) + (l.dir === "same" ? "" : " ▲");
    return esc(rp("noLast"));
  }
  if (l.dir === "reps") return weightHtml(l.from, l.equipment, colors) + " · " + esc(rp("moreReps"));
  return weightHtml(l.to != null ? l.to : l.from, l.equipment, colors) + (l.dir === "up" || l.dir === "down" ? ` <span class="rp-d">(${l.to > l.from ? "+" : "−"}${fmtW(Math.abs(l.to - l.from))})</span>` : "");
}
function lastText(l, colors) {
  const h0 = l.hist[l.hist.length - 1];
  if (!h0) return esc(rp("noLast"));
  const bits = [];
  if (h0.kg != null) bits.push(weightHtml(h0.kg, l.equipment, colors));
  if (h0.reps && h0.reps.some(v => v != null)) bits.push(esc(h0.reps.filter(v => v != null).join("·")));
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
    const txt = shown.map(l => `<span class="rp-${l.dir}">${ARROW[l.dir] || ""}</span> ${esc(shortName(l.name))} ${l.dir === "swap" ? esc(rp("new")) : l.from == null ? (l.reps ? esc(l.reps.filter(v => v != null).join("·")) : "") : weightHtml(l.dir === "reps" || l.dir === "same" ? l.from : l.to, l.equipment, p.kbColors)}`).join(" · ");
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
    <div class="rp-t"><b>${esc(l.key + ". " + l.name)}</b><span class="muted small">${esc(l.presc || "")}</span></div>
    <div class="rp-boxes">
      <div class="rp-box"><span>${esc(h0 ? rp("lastOn", { d: wdName(h0.date) + " " + dm(h0.date) }) : rp("last"))}</span><b>${lastText(l, colors)}</b></div>
      <div class="rp-box rp-${l.dir}"><span>${esc(rp("today"))} ${ARROW[l.dir] || ""}</span><b>${toText(l, colors)}</b></div>
    </div>
    ${l.cue ? `<div class="muted small">${esc(l.cue)}</div>` : ""}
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
      more.innerHTML = l.hist.map(r => `<div class="rp-h"><span>${esc(dm(r.date))}${r.week ? " · W" + r.week : ""}</span><span class="rp-bar"><i style="width:${Math.round((r.kg || 0) / max * 100)}%"></i></span><span>${r.st === "skipped" ? esc("→ " + (r.sub || "")) : (r.kg != null ? weightHtml(r.kg, l.equipment, colors) : "") + (r.reps ? " · " + esc(r.reps.filter(v => v != null).join("·")) : "")}</span></div>`).join("");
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
  const layer = { kind: "push", el, close() { const k = stack.indexOf(layer); if (k >= 0) stack.splice(k, 1); syncBack(); try { lock && lock.release(); } catch (e) {} el.remove(); } };
  stack.push(layer); syncBack();
  const draw = () => {
    const l = lifts[i], h0 = l.hist[l.hist.length - 1];
    el.innerHTML = `<div class="rp-gtop"><button class="rp-gx">${esc(rp("close"))}</button><span>${esc(rp("nOfM", { n: i + 1, m: lifts.length }))}${lock ? " · " + esc(rp("screenOn")) : ""}</span></div>
      <div class="rp-gk">${esc(l.key + " · " + l.part)}</div><div class="rp-gn">${esc(l.name)}</div><div class="rp-gp">${esc(l.presc || "")}</div>
      <div class="rp-gbig rp-${l.dir}"><span>${esc(rp("today"))} ${ARROW[l.dir] || ""}</span><b>${toText(l, p.kbColors)}</b></div>
      <div class="rp-gl">${esc(rp("last"))}: ${lastText(l, p.kbColors)}${h0 ? " · " + esc(wdName(h0.date) + " " + dm(h0.date)) : ""}</div>
      <div class="rp-gw">${esc(whyText(l, p.kbColors))}</div>
      <div class="rp-gnav"><button class="rp-gprev"${i ? "" : " disabled"}>${esc(rp("prevLift"))}</button><button class="rp-gnext">${esc(i === lifts.length - 1 ? rp("doneG") : rp("nextLift"))}</button></div>`;
    $(".rp-gx", el).onclick = () => layer.close();
    $(".rp-gprev", el).onclick = () => { if (i) { i--; draw(); } };
    $(".rp-gnext", el).onclick = () => { if (i === lifts.length - 1) layer.close(); else { i++; draw(); } };
  };
  draw();
}

// The 5-minute reminder opens "plan:<date> <time> <className>".
function openPlanKey(k) {
  const m = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}) (.+)$/.exec(String(k || ""));
  if (m) openTodayPlan({ date: m[1], time: m[2], className: m[3] });
}
