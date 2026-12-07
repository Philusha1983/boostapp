/*
 * Auto-Book - automatic registration for BoostApp group lessons.
 * Copyright (C) 2026 Philip Lesarev
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

// Muscle map UI (v1.7.0): which muscles a lesson / part works, on an
// interactive body figure. Shared by the popup (Upcoming) and Past Events
// (Health tab). Needs lessonplan-parse.js, muscles.js and body.js loaded first.
// Self-contained: injects its own CSS (built on the page's theme tokens) and
// carries its own strings in the extension's 5 languages.
(function (root) {
  "use strict";
  const LP = () => root.LessonPlanParser, MM = () => root.MuscleMap, BF = () => root.BodyFigure;

  // ---- strings ---------------------------------------------------------------
  const S = {
    en: { showAll: "Show all {n}", showFewer: "Show fewer", whole: "Whole lesson", main: "Main muscles", help: "Helping", less: "Less", more: "more work", front: "Front", back: "Back",
      unmapped: "not mapped yet", cond: "machine / conditioning", helping: "helping", notPart: "Not worked in this part", notLesson: "Not worked in this lesson",
      week: "This week", weekSub: "Lessons done and booked, Sunday to Saturday. Dark = done, light = still booked.", keyDone: "Done", keyBooked: "Booked", notWeek: "Not worked this week",
      lessons1: "1 lesson", lessonsN: "{n} lessons", note: "Muscles are matched from the exercise names.", noPlans: "No workout plans for this week's lessons yet.",
      muscles: "Muscles", rLast: "Last week", r30: "Last 30 days", autoLast: "Nothing yet this week, so last week is shown.", lastSub: "Lessons you did last week, Sunday to Saturday.", d30Sub: "Lessons you did in the last 30 days.", noPlansRange: "No workout plans for these lessons.", notRange: "Not worked in this period",
      body: "Body figure", bodyAuto: "From my BoostApp profile", male: "Male", female: "Female", neutral: "Not specified",
      found: "Found: {x}", notFound: "Not found in your profile — neutral figure", bodyHint: "Used for the muscle map. Stays in this browser.", mapStyle: "Muscle map", classic: "Classic (flat)", turn: "3D turn", turnAround: "Turn around", styleHint: "Classic shows front and back side by side. 3D turn shows one shaded figure you can tilt and turn around." },
    he: { showAll: "הצג את כל ה-{n}", showFewer: "הצג פחות", whole: "כל השיעור", main: "שרירים עיקריים", help: "עוזרים", less: "פחות", more: "יותר עבודה", front: "מלפנים", back: "מאחור",
      unmapped: "עדיין לא ממופה", cond: "מכשיר / כושר", helping: "עוזר", notPart: "לא עובד בחלק הזה", notLesson: "לא עובד בשיעור הזה",
      week: "השבוע", weekSub: "שיעורים שבוצעו ושהוזמנו, ראשון עד שבת. כהה = בוצע, בהיר = מוזמן.", keyDone: "בוצע", keyBooked: "מוזמן", notWeek: "לא עבדו השבוע",
      lessons1: "שיעור 1", lessonsN: "{n} שיעורים", note: "השרירים מותאמים לפי שמות התרגילים.", noPlans: "עדיין אין תוכניות אימון לשיעורי השבוע.",
      muscles: "שרירים", rLast: "שבוע שעבר", r30: "30 יום אחרונים", autoLast: "עדיין אין כלום השבוע, לכן מוצג שבוע שעבר.", lastSub: "שיעורים שביצעת בשבוע שעבר, ראשון עד שבת.", d30Sub: "שיעורים שביצעת ב‑30 הימים האחרונים.", noPlansRange: "אין תוכניות אימון לשיעורים האלה.", notRange: "לא עבדו בתקופה הזו",
      body: "דמות הגוף", bodyAuto: "מהפרופיל שלי ב‑BoostApp", male: "גבר", female: "אישה", neutral: "לא צוין",
      found: "נמצא: {x}", notFound: "לא נמצא בפרופיל — דמות ניטרלית", bodyHint: "משמש למפת השרירים. נשמר רק בדפדפן הזה.", mapStyle: "מפת שרירים", classic: "קלאסית (שטוחה)", turn: "תלת‑ממד מסתובבת", turnAround: "סובב", styleHint: "קלאסית מציגה חזית וגב זה לצד זה. תלת‑ממד מציגה דמות אחת מוצללת שאפשר להטות ולסובב." },
    ru: { showAll: "Показать все ({n})", showFewer: "Свернуть", whole: "Всё занятие", main: "Основные мышцы", help: "Вспомогательные", less: "Меньше", more: "больше работы", front: "Спереди", back: "Сзади",
      unmapped: "пока не сопоставлено", cond: "тренажёр / кардио", helping: "вспомогательно", notPart: "Не работает в этой части", notLesson: "Не работает на этом занятии",
      week: "Эта неделя", weekSub: "Пройденные и забронированные занятия, с воскресенья по субботу. Тёмное = пройдено, светлое = забронировано.", keyDone: "Пройдено", keyBooked: "Забронировано", notWeek: "Не нагружались на этой неделе",
      lessons1: "1 занятие", lessonsN: "занятий: {n}", note: "Мышцы определены по названиям упражнений.", noPlans: "Планов тренировок на эту неделю пока нет.",
      muscles: "Мышцы", rLast: "Прошлая неделя", r30: "30 дней", autoLast: "На этой неделе пока пусто, поэтому показана прошлая.", lastSub: "Пройденные занятия прошлой недели, с воскресенья по субботу.", d30Sub: "Пройденные занятия за последние 30 дней.", noPlansRange: "Нет планов тренировок для этих занятий.", notRange: "Не нагружались за этот период",
      body: "Фигура тела", bodyAuto: "Из моего профиля BoostApp", male: "Мужская", female: "Женская", neutral: "Не указано",
      found: "Найдено: {x}", notFound: "Не найдено в профиле — нейтральная фигура", bodyHint: "Для карты мышц. Хранится только в этом браузере.", mapStyle: "Карта мышц", classic: "Классическая (плоская)", turn: "3D с поворотом", turnAround: "Повернуть", styleHint: "Классическая показывает перед и спину рядом. 3D показывает одну объёмную фигуру, которую можно наклонить и повернуть." },
    uk: { showAll: "Показати всі ({n})", showFewer: "Згорнути", whole: "Усе заняття", main: "Основні м'язи", help: "Допоміжні", less: "Менше", more: "більше роботи", front: "Спереду", back: "Ззаду",
      unmapped: "ще не зіставлено", cond: "тренажер / кардіо", helping: "допоміжно", notPart: "Не працює в цій частині", notLesson: "Не працює на цьому занятті",
      week: "Цей тиждень", weekSub: "Пройдені й заброньовані заняття, з неділі до суботи. Темне = пройдено, світле = заброньовано.", keyDone: "Пройдено", keyBooked: "Заброньовано", notWeek: "Не навантажувалися цього тижня",
      lessons1: "1 заняття", lessonsN: "занять: {n}", note: "М'язи визначено за назвами вправ.", noPlans: "Планів тренувань на цей тиждень поки немає.",
      muscles: "М'язи", rLast: "Минулий тиждень", r30: "30 днів", autoLast: "Цього тижня поки порожньо, тому показано минулий.", lastSub: "Пройдені заняття минулого тижня, з неділі до суботи.", d30Sub: "Пройдені заняття за останні 30 днів.", noPlansRange: "Немає планів тренувань для цих занять.", notRange: "Не навантажувалися за цей період",
      body: "Фігура тіла", bodyAuto: "З мого профілю BoostApp", male: "Чоловіча", female: "Жіноча", neutral: "Не вказано",
      found: "Знайдено: {x}", notFound: "Не знайдено в профілі — нейтральна фігура", bodyHint: "Для карти м'язів. Зберігається лише в цьому браузері.", mapStyle: "Карта м'язів", classic: "Класична (пласка)", turn: "3D з поворотом", turnAround: "Повернути", styleHint: "Класична показує перед і спину поруч. 3D показує одну об'ємну фігуру, яку можна нахилити й повернути." },
    ar: { showAll: "عرض الكل ({n})", showFewer: "عرض أقل", whole: "الدرس كله", main: "العضلات الرئيسية", help: "مساعدة", less: "أقل", more: "عمل أكثر", front: "أمام", back: "خلف",
      unmapped: "غير مُصنّف بعد", cond: "جهاز / لياقة", helping: "مساعدة", notPart: "لا تعمل في هذا الجزء", notLesson: "لا تعمل في هذا الدرس",
      week: "هذا الأسبوع", weekSub: "الدروس المنجزة والمحجوزة، من الأحد إلى السبت. الداكن = منجز، الفاتح = محجوز.", keyDone: "تم", keyBooked: "محجوز", notWeek: "لم تعمل هذا الأسبوع",
      lessons1: "درس واحد", lessonsN: "دروس: {n}", note: "العضلات مستخرجة من أسماء التمارين.", noPlans: "لا توجد خطط تمرين لدروس هذا الأسبوع بعد.",
      muscles: "العضلات", rLast: "الأسبوع الماضي", r30: "آخر 30 يومًا", autoLast: "لا شيء بعد هذا الأسبوع، لذا يُعرض الأسبوع الماضي.", lastSub: "الدروس التي أنجزتها الأسبوع الماضي، من الأحد إلى السبت.", d30Sub: "الدروس التي أنجزتها في آخر 30 يومًا.", noPlansRange: "لا توجد خطط تمرين لهذه الدروس.", notRange: "لم تعمل في هذه الفترة",
      body: "شكل الجسم", bodyAuto: "من ملفي في BoostApp", male: "ذكر", female: "أنثى", neutral: "غير محدد",
      found: "تم العثور: {x}", notFound: "غير موجود في الملف — شكل محايد", bodyHint: "يُستخدم لخريطة العضلات. يبقى في هذا المتصفح فقط.", mapStyle: "خريطة العضلات", classic: "كلاسيكية (مسطحة)", turn: "ثلاثية الأبعاد", turnAround: "استدر", styleHint: "الكلاسيكية تعرض الأمام والخلف جنبًا إلى جنب. ثلاثية الأبعاد تعرض شكلًا واحدًا مظللًا يمكن إمالته وتدويره." },
  };
  const NAMES = {
    en: { traps: "Traps", shoulders: "Shoulders", chest: "Chest", biceps: "Biceps", triceps: "Triceps", forearms: "Forearms & grip", abs: "Abs", obliques: "Obliques", lats: "Lats", upperBack: "Upper back", lowerBack: "Lower back", glutes: "Glutes", abductors: "Outer hip", adductors: "Inner thigh", quads: "Quads", hamstrings: "Hamstrings", calves: "Calves" },
    he: { traps: "טרפזים", shoulders: "כתפיים", chest: "חזה", biceps: "יד קדמית", triceps: "יד אחורית", forearms: "אמות ואחיזה", abs: "בטן", obliques: "אלכסוני בטן", lats: "רחב גבי", upperBack: "גב עליון", lowerBack: "גב תחתון", glutes: "ישבן", abductors: "ירך חיצונית", adductors: "ירך פנימית", quads: "ירך קדמית", hamstrings: "ירך אחורית", calves: "שוקיים" },
    ru: { traps: "Трапеции", shoulders: "Плечи", chest: "Грудь", biceps: "Бицепс", triceps: "Трицепс", forearms: "Предплечья и хват", abs: "Пресс", obliques: "Косые мышцы", lats: "Широчайшие", upperBack: "Верх спины", lowerBack: "Поясница", glutes: "Ягодицы", abductors: "Внешнее бедро", adductors: "Внутреннее бедро", quads: "Квадрицепсы", hamstrings: "Задняя поверхность бедра", calves: "Икры" },
    uk: { traps: "Трапеції", shoulders: "Плечі", chest: "Груди", biceps: "Біцепс", triceps: "Трицепс", forearms: "Передпліччя й хват", abs: "Прес", obliques: "Косі м'язи", lats: "Найширші", upperBack: "Верх спини", lowerBack: "Поперек", glutes: "Сідниці", abductors: "Зовнішнє стегно", adductors: "Внутрішнє стегно", quads: "Квадрицепси", hamstrings: "Задня поверхня стегна", calves: "Литки" },
    ar: { traps: "شبه المنحرفة", shoulders: "الأكتاف", chest: "الصدر", biceps: "البايسبس", triceps: "الترايسبس", forearms: "الساعدان والقبضة", abs: "البطن", obliques: "الجانبية", lats: "الظهرية العريضة", upperBack: "أعلى الظهر", lowerBack: "أسفل الظهر", glutes: "الألوية", abductors: "الورك الخارجي", adductors: "الفخذ الداخلي", quads: "الفخذ الأمامي", hamstrings: "الفخذ الخلفي", calves: "السمانة" },
  };
  let LANG = "en";
  const t = (k, p) => { let s = (S[LANG] || S.en)[k] ?? S.en[k] ?? k; if (p) for (const [a, b] of Object.entries(p)) s = s.replace("{" + a + "}", b); return s; };
  const nm = g => (NAMES[LANG] || NAMES.en)[g] || NAMES.en[g] || g;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const short = n => String(n || "").replace(/\s+—.*$/, "");

  // ---- CSS -------------------------------------------------------------------
  const CSS = `
  :root { --fig:#d5ddd9; --fig-m:#bcc8c3; --fig-hair:#9aa8a2; --mm-1:#a9e8d1; --mm-2:#62d6ae; --mm-3:#22b585; --mm-4:#00936a; --mm-p:#00936a; --mm-s:#7fe0bf; --mm-hl:#063a2b; }
  html[data-theme="dark"] { --fig:#2b3a3d; --fig-m:#3b4d51; --fig-hair:#4a5d61; --mm-1:#1f6b51; --mm-2:#1d8f66; --mm-3:#20ad7c; --mm-4:#2fd69b; --mm-p:#2fd69b; --mm-s:#1c9268; --mm-hl:#eafff5; }
  .mm-body { fill:var(--fig); } .mm-hair { fill:var(--fig-hair); }
  .mm-m { fill:var(--fig-m); stroke:var(--fig); stroke-width:1.2; transition:fill .15s, opacity .15s; }
  .mp-figs .mm-m { cursor:pointer; }
  .mm-ln { stroke:var(--fig); stroke-width:1.2; fill:none; pointer-events:none; }
  .mm-m.p { fill:var(--mm-p); } .mm-m.s { fill:var(--mm-s); }
  .mm-m.h1 { fill:var(--mm-1); } .mm-m.h2 { fill:var(--mm-2); } .mm-m.h3 { fill:var(--mm-3); } .mm-m.h4 { fill:var(--mm-4); }
  .mm-m.hov { stroke:var(--mm-hl); stroke-width:1.6; }
  .mp-dim .mm-m:not(.p):not(.s):not(.hov) { opacity:.55; }
  .mp-mini { display:inline-flex; gap:1px; flex:0 0 auto; } .mp-mini .mm-fig { width:22px; height:48px; }
  .mp { container-type:inline-size; position:relative; font-size:13px; color:var(--text); }
  .mp-chips { display:flex; gap:6px; flex-wrap:wrap; margin:0 0 10px; }
  .mp-chip { border:1px solid var(--line); background:var(--card); color:var(--text); border-radius:999px; padding:4px 11px; font-size:12px; font-weight:600; cursor:pointer; font-family:inherit; }
  .mp-chip:hover { background:var(--hover); }
  .mp-chip.on { background:var(--ink, #063a2b); border-color:var(--ink, #063a2b); color:var(--green, #00e0a0); }
  html[data-theme="dark"] .mp-chip.on { background:var(--green-deep); border-color:var(--green-deep); color:#06140f; }
  .mp-grid { display:grid; grid-template-columns:minmax(200px, 280px) 1fr; gap:18px; align-items:start; }
  @container (max-width: 560px) { .mp-grid { grid-template-columns:1fr; } .mp-figs .mm-fig { max-width:96px; } .mp-li { flex-wrap:wrap; } .mp-li .ms { flex-basis:100%; text-align:start; padding-inline-start:28px; } }
  .mp-figwrap { position:relative; }
  .mp.nolist .mp-list { display:none; }
  .mp.compact .mp-grid { grid-template-columns:1fr; } .mp.compact .mp-figwrap { max-width:210px; margin:0 auto; width:100%; } .mp.compact .mp-figs .mm-fig { max-width:92px; }
  .mp.compact .mp-li { flex-wrap:wrap; } .mp.compact .mp-li .ms { flex-basis:100%; text-align:start; padding-inline-start:28px; }
  .mp-figs { display:flex; gap:4px; justify-content:center; direction:ltr; }
  .mp-figs .mm-fig { width:50%; max-width:140px; }
  .mp-cap { display:flex; justify-content:space-around; font-size:11px; color:var(--muted); margin-top:2px; }
  .mp-legend { display:flex; gap:12px; justify-content:center; font-size:11.5px; margin-top:8px; flex-wrap:wrap; }
  .mp-legend i { display:inline-block; width:10px; height:10px; border-radius:3px; margin-inline-end:5px; vertical-align:-1px; }
  .mp-scale { display:inline-flex; gap:2px; vertical-align:-1px; margin:0 5px; } .mp-scale i { margin:0; }
  .mp-tip { position:absolute; pointer-events:none; background:var(--card); border:1px solid var(--line); box-shadow:0 4px 14px rgba(0,0,0,.14); border-radius:8px; padding:6px 9px; font-size:12px; max-width:230px; z-index:5; }
  .mp-tip b { display:block; margin-bottom:2px; } .mp-tip .mu { color:var(--muted); }
  .mp-blk { margin:0 0 10px; border-radius:10px; padding:6px 8px; border:1px solid transparent; }
  .mp-blk.on { border-color:var(--line); background:var(--hover); } .mp-blk.off { opacity:.45; }
  .mp-bh { font-weight:700; font-size:12.5px; } .mp-bh span { font-weight:400; color:var(--muted); font-size:11.5px; }
  .mp-blk ol { list-style:none; margin:4px 0 0; padding:0; }
  .mp-li { display:flex; gap:8px; align-items:baseline; padding:3px 6px; border-radius:6px; font-size:12.5px; }
  .mp-li:hover, .mp-li.hit { background:var(--ghost); }
  .mp-li .k { font-weight:700; flex:0 0 20px; } .mp-li .n { flex:1 1 auto; min-width:0; }
  .mp-li .ms { font-size:11px; color:var(--muted); text-align:end; flex:0 1 auto; } .mp-li .ms em { font-style:normal; color:var(--text); font-weight:600; }
  .mp-note { font-size:11px; color:var(--muted); margin-top:6px; }
  .mp-top { font-size:12px; color:var(--muted); }
  .mp-wk-days { display:flex; gap:5px; flex-wrap:wrap; margin-bottom:10px; }
  .mp-wk-day { font-size:11px; font-weight:600; padding:2px 8px; border-radius:999px; background:var(--ghost); color:var(--muted); }
  .mp-wk-sum { font-size:12px; color:var(--muted); margin-bottom:10px; }
  .mp-wk-day.done { background:var(--mm-1); color:var(--text); }
  .mp-rank { display:flex; flex-direction:column; gap:2px; }
  .mp-rr { display:grid; grid-template-columns:minmax(90px, 140px) 1fr auto; gap:10px; align-items:center; font-size:12.5px; padding:3px 6px; border-radius:6px; }
  .mp-rr:hover, .mp-rr.hit { background:var(--ghost); } .mp-rr[hidden] { display:none; }
  .mp-bar { height:8px; border-radius:4px; background:var(--ghost); overflow:hidden; display:flex; direction:ltr; }
  .mp-bar i { display:block; height:100%; } .mp-bar .d { background:var(--mm-4); } .mp-bar .b { background:var(--mm-1); }
  .mp-all { background:none; border:0; color:var(--green-deep, #00a87a); font:inherit; font-weight:600; font-size:12.5px; padding:6px; cursor:pointer; }
  .mp-rr .n { color:var(--muted); font-size:11px; white-space:nowrap; }
  .mp-none { margin-top:10px; font-size:12px; } .mp-none b { display:block; margin-bottom:4px; }
  .mp-none span { display:inline-block; margin:0 4px 4px 0; padding:2px 8px; border-radius:999px; border:1px dashed var(--line); color:var(--muted); font-size:11px; }
  :root { --mm3-hi:40%; --mm3-lo:22%; --mm3-edge:16%; --mm3-shine:45%; --mm3-side:28%; --mm3-shadow:rgba(0,0,0,.22); }
  html[data-theme="dark"] { --mm3-hi:18%; --mm3-lo:38%; --mm3-edge:35%; --mm3-shine:12%; --mm3-side:45%; --mm3-shadow:rgba(0,0,0,.45); }
  .mp-stage { position:relative; height:340px; perspective:900px; touch-action:pan-y; cursor:grab; user-select:none; -webkit-user-select:none; direction:ltr; overflow:hidden; }
  .mp-rig { position:absolute; inset:0; transform-style:preserve-3d; transition:transform .8s cubic-bezier(.2,.7,.2,1); }
  .mp-rig.drag { transition:none; } .mp-rig .mm-m { cursor:pointer; }
  .mp-lyr, .mp-face { position:absolute; left:50%; top:50%; width:140px; height:308px; margin:-160px 0 0 -70px; backface-visibility:hidden; -webkit-backface-visibility:hidden; }
  .mp-lyr, .mp-face .mm-fig { width:140px; height:308px; } .mp-lyr { pointer-events:none; backface-visibility:visible; -webkit-backface-visibility:visible; }
  .mp-lyr .mm-fig, .mp-face .mm-fig { display:block; width:100%; height:100%; }
  .mp-lyr .mm-body { fill:color-mix(in srgb, var(--fig), #000 var(--mm3-side)); }
  .mp-face.f { transform:translateZ(8px); } .mp-face.b { transform:rotateY(180deg) translateZ(8px); }
  .mp-face .mm-m { stroke:color-mix(in srgb, var(--fig), #000 22%); stroke-width:.9; } .mp-face .mm-ln { stroke:color-mix(in srgb, var(--fig), #000 22%); stroke-width:1.1; }
  .mp-face .mm-m.hov { stroke:var(--mm-hl); stroke-width:1.8; }
  .mp-shadow { position:absolute; left:50%; bottom:6px; width:130px; height:16px; margin-left:-65px; border-radius:50%; background:radial-gradient(closest-side, var(--mm3-shadow), transparent); }
  .mp.compact .mp-stage { height:282px; } .mp.compact .mp-lyr, .mp.compact .mp-face { width:118px; height:260px; margin:-136px 0 0 -59px; }
  @container (max-width: 560px) { .mp-stage { height:282px; } .mp-lyr, .mp-face { width:118px; height:260px; margin:-136px 0 0 -59px; } }
  .mp-turnbar { display:flex; justify-content:center; margin-top:6px; }
  .mp-turn { border:1px solid var(--line); background:var(--card); color:var(--text); border-radius:999px; padding:5px 14px; font-size:12px; font-weight:600; cursor:pointer; font-family:inherit; }
  .mp-turn:hover { background:var(--hover); }
  .mp-face.f .mm-body { fill:url(#mm3-F-limb); }
  .mp-face.f .mm-m.L { fill:url(#mm3-F-b-L); }
  .mp-face.f .mm-m.L.p { fill:url(#mm3-F-p-L); }
  .mp-face.f .mm-m.L.s { fill:url(#mm3-F-s-L); }
  .mp-face.f .mm-m.L.h1 { fill:url(#mm3-F-h1-L); }
  .mp-face.f .mm-m.L.h2 { fill:url(#mm3-F-h2-L); }
  .mp-face.f .mm-m.L.h3 { fill:url(#mm3-F-h3-L); }
  .mp-face.f .mm-m.L.h4 { fill:url(#mm3-F-h4-L); }
  .mp-face.f .mm-m.R { fill:url(#mm3-F-b-R); }
  .mp-face.f .mm-m.R.p { fill:url(#mm3-F-p-R); }
  .mp-face.f .mm-m.R.s { fill:url(#mm3-F-s-R); }
  .mp-face.f .mm-m.R.h1 { fill:url(#mm3-F-h1-R); }
  .mp-face.f .mm-m.R.h2 { fill:url(#mm3-F-h2-R); }
  .mp-face.f .mm-m.R.h3 { fill:url(#mm3-F-h3-R); }
  .mp-face.f .mm-m.R.h4 { fill:url(#mm3-F-h4-R); }
  .mp-face.b .mm-body { fill:url(#mm3-B-limb); }
  .mp-face.b .mm-m.L { fill:url(#mm3-B-b-L); }
  .mp-face.b .mm-m.L.p { fill:url(#mm3-B-p-L); }
  .mp-face.b .mm-m.L.s { fill:url(#mm3-B-s-L); }
  .mp-face.b .mm-m.L.h1 { fill:url(#mm3-B-h1-L); }
  .mp-face.b .mm-m.L.h2 { fill:url(#mm3-B-h2-L); }
  .mp-face.b .mm-m.L.h3 { fill:url(#mm3-B-h3-L); }
  .mp-face.b .mm-m.L.h4 { fill:url(#mm3-B-h4-L); }
  .mp-face.b .mm-m.R { fill:url(#mm3-B-b-R); }
  .mp-face.b .mm-m.R.p { fill:url(#mm3-B-p-R); }
  .mp-face.b .mm-m.R.s { fill:url(#mm3-B-s-R); }
  .mp-face.b .mm-m.R.h1 { fill:url(#mm3-B-h1-R); }
  .mp-face.b .mm-m.R.h2 { fill:url(#mm3-B-h2-R); }
  .mp-face.b .mm-m.R.h3 { fill:url(#mm3-B-h3-R); }
  .mp-face.b .mm-m.R.h4 { fill:url(#mm3-B-h4-R); }`;
  let cssDone = false;
  function ensureCss() { if (cssDone || typeof document === "undefined") return; const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st); cssDone = true; }

  // ---- 3D turn style (opt.style === "turn") ------------------------------------
  // One shaded figure that tilts in perspective and turns around for the back.
  // Shading = radial gradients per muscle half (L/R), one set per face, shared
  // by every panel on the page; their colours follow the theme's CSS variables.
  const GVAR = { b: "--fig-m", p: "--mm-p", s: "--mm-s", h1: "--mm-1", h2: "--mm-2", h3: "--mm-3", h4: "--mm-4" };
  let defs = null;
  function ensureDefs() {
    if (defs || typeof document === "undefined") return;
    const st = (c) => `style="stop-color:${c}"`;
    let g = "";
    for (const F of ["F", "B"]) {
      for (const side of ["L", "R"]) for (const [k, v] of Object.entries(GVAR)) {
        const cx = side === "L" ? .4 : .6;
        g += `<radialGradient id="mm3-${F}-${k}-${side}" data-cx="${cx}" data-face="${F}" cx="${cx}" cy=".34" r=".75" fx="${cx}" fy=".3">` +
          `<stop offset="0" ${st(`color-mix(in srgb, var(${v}), #fff var(--mm3-hi))`)}/><stop offset=".55" ${st(`var(${v})`)}/>` +
          `<stop offset="1" ${st(`color-mix(in srgb, var(${v}), #000 var(--mm3-lo))`)}/></radialGradient>`;
      }
      const edge = st("color-mix(in srgb, var(--fig), #000 var(--mm3-edge))");
      g += `<linearGradient id="mm3-${F}-limb" data-face="${F}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" ${edge}/><stop offset=".28" ${st("var(--fig)")}/>` +
        `<stop offset=".48" ${st("color-mix(in srgb, var(--fig), #fff var(--mm3-shine))")}/><stop offset=".7" ${st("var(--fig)")}/><stop offset="1" ${edge}/></linearGradient>`;
    }
    const wrap = document.createElement("div");
    wrap.innerHTML = `<svg width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>${g}</defs></svg>`;
    defs = wrap.firstChild; document.body.appendChild(defs);
  }
  // Light stays put while the figure tilts: slide the highlights the other way.
  function light(tilt) {
    if (!defs) return;
    const sn = Math.sin(tilt * Math.PI / 180);
    defs.querySelectorAll("radialGradient").forEach(el => {
      const cx = (+el.dataset.cx + (el.dataset.face === "F" ? -sn : sn) * .28).toFixed(3);
      el.setAttribute("cx", cx); el.setAttribute("fx", cx);
    });
    defs.querySelectorAll("linearGradient").forEach(el => {
      const m = .48 + (el.dataset.face === "F" ? -sn : sn) * .25, st = el.querySelectorAll("stop");
      st[1].setAttribute("offset", Math.max(.04, m - .2).toFixed(3)); st[2].setAttribute("offset", m.toFixed(3)); st[3].setAttribute("offset", Math.min(.96, m + .22).toFixed(3));
    });
  }
  const can3d = () => { const W = root.CSS; return !!(W && W.supports && W.supports("transform-style", "preserve-3d") && W.supports("color", "color-mix(in srgb, red, blue)")); };
  function figs3d(sex) {
    return `<div class="mp-stage"><div class="mp-shadow"></div><div class="mp-rig">` +
      [6, 3, 0, -3, -6].map(z => `<div class="mp-lyr" style="transform:translateZ(${z}px)">${BF().silhouette(sex)}</div>`).join("") +
      `<div class="mp-face f">${BF().svg("front", sex, { shade: true })}</div><div class="mp-face b">${BF().svg("back", sex, { shade: true })}</div></div></div>`;
  }
  // Wires tilt (drag) and Turn around; returns nothing. cap = caption element.
  function turnable(stage, btn, cap) {
    const rig = stage.querySelector(".mp-rig");
    let base = 0, tilt = -16, drag = null;
    const set = () => { rig.style.transform = `rotateX(-4deg) rotateY(${base + tilt}deg)`; light(tilt); if (cap) cap.textContent = t(base ? "back" : "front"); };
    stage.addEventListener("pointerdown", e => { drag = { x: e.clientX, t0: tilt, moved: false }; });
    stage.addEventListener("pointermove", e => {
      if (!drag) return; const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 4) return;
      drag.moved = true; rig.classList.add("drag");
      tilt = Math.max(-40, Math.min(40, drag.t0 + dx * .4)); set();
    });
    const end = () => { if (drag && drag.moved) rig.classList.remove("drag"); drag = null; };
    stage.addEventListener("pointerup", end); stage.addEventListener("pointerleave", end); stage.addEventListener("pointercancel", end);
    btn.addEventListener("click", e => { e.stopPropagation(); base = base ? 0 : 180; set(); });
    set();
  }

  // ---- data --------------------------------------------------------------------
  function parse(text, date) {
    if (!text || !LP()) return null;
    try { const plan = LP().parsePlan(text, { date }); const parts = plan.blocks.filter(b => b.items && b.items.length); return parts.length ? { plan, parts, all: parts.flatMap(b => b.items) } : null; }
    catch (e) { return null; }
  }
  function levels(score) {
    const max = Math.max(0, ...Object.values(score)), out = {};
    for (const [m, v] of Object.entries(score)) { if (!v) continue; const r = v / max; out[m] = r > .75 ? 4 : r > .5 ? 3 : r > .25 ? 2 : 1; }
    return out;
  }
  function sets(items) {
    const p = new Set(), s = new Set();
    items.forEach(it => { const r = MM().musclesFor(it.name); r.primary.forEach(m => p.add(m)); r.secondary.forEach(m => s.add(m)); });
    p.forEach(m => s.delete(m)); return { p, s };
  }
  function paint(root, mode, dim) {
    root.querySelectorAll(".mm-m").forEach(el => {
      const m = el.dataset.m; el.classList.remove("p", "s", "h1", "h2", "h3", "h4");
      if (mode.heat) { if (mode.heat[m]) el.classList.add("h" + mode.heat[m]); }
      else if (mode.p.has(m)) el.classList.add("p"); else if (mode.s.has(m)) el.classList.add("s");
    });
    root.classList.toggle("mp-dim", !!dim);
  }
  function top(lesson, n) { return Object.entries(MM().score(lesson.all)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([m]) => nm(m)); }
  function figs(sex) { return BF().svg("front", sex) + BF().svg("back", sex); }

  // Mini front+back figure for a list row (whole-lesson heat).
  function mini(lesson, sex) {
    ensureCss();
    const el = document.createElement("span"); el.className = "mp-mini"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = figs(sex); paint(el, { heat: levels(MM().score(lesson.all)) });
    return el;
  }

  // Full lesson panel: chips, figures, plan list. Returns { setPart, preview }.
  function panel(container, lesson, opt = {}) {
    ensureCss();
    const sex = opt.sex || "neutral";
    const turn = opt.style === "turn" && can3d();
    if (turn) ensureDefs();
    let part = "all", prev = null;
    container.classList.add("mp"); container.classList.toggle("compact", !!opt.compact); container.classList.toggle("nolist", opt.list === false);
    const figHtml = turn
      ? `${figs3d(sex)}<div class="mp-cap"><span class="mp-side"></span></div><div class="mp-turnbar"><button type="button" class="mp-turn">${esc(t("turnAround"))}</button></div>`
      : `<div class="mp-figs">${figs(sex)}</div><div class="mp-cap"><span>${esc(t("front"))}</span><span>${esc(t("back"))}</span></div>`;
    container.innerHTML = `
      <div class="mp-chips">${[["all", t("whole")]].concat(lesson.parts.map(b => [b.key, b.key + " · " + b.label])).map(([k, l]) => `<button type="button" class="mp-chip" data-p="${esc(k)}">${esc(l)}</button>`).join("")}</div>
      <div class="mp-grid">
        <div class="mp-figwrap">${figHtml}<div class="mp-legend"></div><div class="mp-tip" hidden></div></div>
        <div class="mp-list"></div>
      </div>`;
    if (turn) turnable(container.querySelector(".mp-stage"), container.querySelector(".mp-turn"), container.querySelector(".mp-side"));
    const F = container.querySelector(turn ? ".mp-rig" : ".mp-figs"), list = container.querySelector(".mp-list"), tip = container.querySelector(".mp-tip"), lg = container.querySelector(".mp-legend");
    const cur = () => (prev || part) === "all" ? lesson.all : (lesson.parts.find(b => b.key === (prev || part)) || { items: [] }).items;
    list.innerHTML = lesson.parts.map(b => `<div class="mp-blk" data-b="${esc(b.key)}"><div class="mp-bh">${esc(b.key + " · " + b.label)} <span>${esc(opt.modeText ? opt.modeText(b) : (b.focus || ""))}</span></div><ol>${b.items.map((it, i) => {
      const m = MM().musclesFor(it.name);
      const ms = m.unmapped ? esc(t("unmapped")) : m.tag ? esc(t("cond")) : `<em>${esc(m.primary.map(nm).join(", "))}</em>${m.secondary.length ? " · " + esc(m.secondary.map(nm).join(", ")) : ""}`;
      return `<li class="mp-li" data-b="${esc(b.key)}" data-i="${i}"><span class="k">${esc(it.key)}</span><span class="n">${esc(short(it.name))}</span><span class="ms">${ms}</span></li>`;
    }).join("")}</ol></div>`).join("") + `<div class="mp-note">${esc(t("note"))}</div>`;
    const itemOf = li => lesson.parts.find(b => b.key === li.dataset.b).items[+li.dataset.i];
    function draw(only) {
      const k = prev || part;
      if (only) paint(F, only, true);
      else if (k === "all") paint(F, { heat: levels(MM().score(lesson.all)) });
      else paint(F, sets(cur()));
      lg.innerHTML = (k === "all" && !only)
        ? `<span>${esc(t("less"))}<span class="mp-scale"><i style="background:var(--mm-1)"></i><i style="background:var(--mm-2)"></i><i style="background:var(--mm-3)"></i><i style="background:var(--mm-4)"></i></span>${esc(t("more"))}</span>`
        : `<span><i style="background:var(--mm-p)"></i>${esc(t("main"))}</span><span><i style="background:var(--mm-s)"></i>${esc(t("help"))}</span>`;
      container.querySelectorAll(".mp-chip").forEach(c => c.classList.toggle("on", c.dataset.p === k));
      container.querySelectorAll(".mp-blk").forEach(b => { b.classList.toggle("on", k !== "all" && b.dataset.b === k); b.classList.toggle("off", k !== "all" && b.dataset.b !== k); });
    }
    container.querySelectorAll(".mp-chip").forEach(c => c.addEventListener("click", e => { e.stopPropagation(); part = c.dataset.p; prev = null; draw(); }));
    list.querySelectorAll(".mp-li").forEach(li => { li.addEventListener("mouseenter", () => draw(sets([itemOf(li)]))); li.addEventListener("mouseleave", () => draw()); });
    F.querySelectorAll(".mm-m").forEach(el => {
      el.addEventListener("mouseenter", () => hover(el.dataset.m));
      el.addEventListener("mousemove", e => { const box = container.querySelector(".mp-figwrap").getBoundingClientRect(); let x = e.clientX - box.left + 12; if (x + tip.offsetWidth > box.width) x = e.clientX - box.left - tip.offsetWidth - 8; tip.style.left = Math.max(0, x) + "px"; tip.style.top = (e.clientY - box.top + 10) + "px"; });
      el.addEventListener("mouseleave", () => hover(null));
    });
    function hover(m) {
      F.querySelectorAll(".mm-m").forEach(el => el.classList.toggle("hov", el.dataset.m === m));
      list.querySelectorAll(".mp-li").forEach(li => { const r = MM().musclesFor(itemOf(li).name); li.classList.toggle("hit", !!m && (r.primary.includes(m) || r.secondary.includes(m))); });
      if (!m) { tip.hidden = true; return; }
      const hits = cur().map(it => ({ it, r: MM().musclesFor(it.name) })).filter(x => x.r.primary.includes(m) || x.r.secondary.includes(m));
      tip.innerHTML = `<b>${esc(nm(m))}</b>` + (hits.length ? hits.map(x => `${esc(x.it.key)} ${esc(short(x.it.name).replace(/,.*$/, ""))}${x.r.primary.includes(m) ? "" : ` <span class="mu">(${esc(t("helping"))})</span>`}`).join("<br>")
        : `<span class="mu">${esc(t((prev || part) === "all" ? "notLesson" : "notPart"))}</span>`);
      tip.hidden = false;
    }
    draw();
    return {
      setPart(k) { part = k || "all"; prev = null; draw(); },
      preview(k) { const nk = k && lesson.parts.some(b => b.key === k) ? k : null; if (nk === prev) return; prev = nk; draw(); },
    };
  }

  // Week coverage: lessons [{date, lesson, done}] for one Sun–Sat week.
  function week(container, items, opt = {}) {
    ensureCss();
    const sex = opt.sex || "neutral", done = {}, booked = {}, hitN = {};
    items.forEach(x => { const sc = MM().score(x.lesson.all), tgt = x.done ? done : booked; for (const [m, v] of Object.entries(sc)) { tgt[m] = (tgt[m] || 0) + v; hitN[m] = (hitN[m] || 0) + 1; } });
    const tot = {}; MM().GROUPS.forEach(m => { const v = (done[m] || 0) + (booked[m] || 0); if (v) tot[m] = v; });
    const max = Math.max(1, ...Object.values(tot));
    const rows = Object.entries(tot).sort((a, b) => b[1] - a[1]);
    const none = MM().GROUPS.filter(m => !tot[m]);
    // opt.top: show only the top N muscles with a "Show all" button; the
    // lesson count is left out when every muscle has the same one.
    const topN = opt.top || 0, sameN = new Set(rows.map(([m]) => hitN[m])).size <= 1;
    container.classList.add("mp");
    container.innerHTML = `
      ${opt.summary != null ? `<div class="mp-wk-sum">${esc(opt.summary)}</div>` : `<div class="mp-wk-days">${items.map(x => `<span class="mp-wk-day${x.done ? " done" : ""}">${esc(x.label)}${x.done ? " ✓" : ""}</span>`).join("")}</div>`}
      <div class="mp-grid">
        <div><div class="mp-figs">${figs(sex)}</div><div class="mp-legend"><span>${esc(t("less"))}<span class="mp-scale"><i style="background:var(--mm-1)"></i><i style="background:var(--mm-2)"></i><i style="background:var(--mm-3)"></i><i style="background:var(--mm-4)"></i></span>${esc(t("more"))}</span></div></div>
        <div><div class="mp-rank">${rows.map(([m], i) => `<div class="mp-rr${topN && i >= topN ? " mp-extra" : ""}" data-m="${m}"${topN && i >= topN ? " hidden" : ""}><span>${esc(nm(m))}</span>
            <span class="mp-bar"><i class="d" style="width:${(done[m] || 0) / max * 100}%"></i><i class="b" style="width:${(booked[m] || 0) / max * 100}%"></i></span>
            ${sameN ? "" : `<span class="n">${esc(hitN[m] === 1 ? t("lessons1") : t("lessonsN", { n: hitN[m] }))}</span>`}</div>`).join("")}</div>
          ${topN && rows.length > topN ? `<button type="button" class="mp-all">${esc(t("showAll", { n: rows.length }))}</button>` : ""}
          ${none.length ? `<div class="mp-none"><b>${esc(opt.none || t("notWeek"))}</b>${none.map(m => `<span>${esc(nm(m))}</span>`).join("")}</div>` : ""}</div>
      </div>`;
    const F = container.querySelector(".mp-figs");
    paint(F, { heat: levels(tot) });
    const all = container.querySelector(".mp-all");
    if (all) all.addEventListener("click", () => {
      const show = all.dataset.open !== "1"; all.dataset.open = show ? "1" : "";
      container.querySelectorAll(".mp-extra").forEach(r => { r.hidden = !show; });
      all.textContent = show ? t("showFewer") : t("showAll", { n: rows.length });
    });
    const hl = m => { F.querySelectorAll(".mm-m").forEach(el => el.classList.toggle("hov", el.dataset.m === m)); container.querySelectorAll(".mp-rr").forEach(r => r.classList.toggle("hit", r.dataset.m === m)); };
    F.querySelectorAll(".mm-m").forEach(el => { el.addEventListener("mouseenter", () => hl(el.dataset.m)); el.addEventListener("mouseleave", () => hl(null)); });
    container.querySelectorAll(".mp-rr").forEach(r => { r.addEventListener("mouseenter", () => hl(r.dataset.m)); r.addEventListener("mouseleave", () => hl(null)); });
  }

  const api = { setLang(l) { LANG = S[l] ? l : "en"; }, t, name: nm, parse, top, mini, panel, week, css: ensureCss };
  root.MusclePanel = api;
})(typeof self !== "undefined" ? self : this);
