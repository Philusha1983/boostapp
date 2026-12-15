/*
 * Auto-Book: seasonal themes on the screens (signed 15 Dec 2026). GPL-3.0-or-later.
 *
 * Picks (Philip, 15 Dec 2026): header + accents + booking moment on every tab;
 * eve/holiday labels in My lessons; booking sound off by default, offered on a
 * theme's first day; First rain by dates; Israel's calendar for everyone;
 * personal milestones, birthday only if added. Lesson states keep their colours.
 *
 * The calendar itself is ../seasons.js (AbSeasons), shared with the engine.
 */
"use strict";

const SSN = {
  cur: null,          // last resolve(): { theme, plain, dayId, night, milestone }
  timer: null,
  observer: null,
  stillAt: 0,
};

// ---------------------------------------------------------------- words
const SS_I18N = {
  en: { row: "Seasonal themes", on: "On", off: "Off", plainDay: "Plain today", everyday: "Everyday look today", now: "Now showing",
    sw_on: "Seasonal themes", sw_onWhy: "Holidays and seasons change the header and colours. Off = plain all year.",
    sw_cel: "Celebrate bookings", sw_celWhy: "Confetti, sparks or snow for 2 seconds when a lesson is booked",
    sw_snd: "Sound on booking", sw_sndWhy: "Bells, a pop or fireworks. Never when the phone is on silent.", sw_sndWhyChrome: "Bells, a pop or fireworks.",
    sw_marks: "Holiday labels in My lessons", sw_marksWhy: "Eve and holiday days get a label: hours may change",
    sw_ms: "Personal milestones", sw_msWhy: "Your 50th, 100th lesson and your studio anniversary",
    bday: "Birthday", bdayWhy: "Only if you add it. Stays on this device.", add: "Add", remove: "Remove", save: "Save", day: "Day", month: "Month",
    tryT: "Preview other themes", tryWhy: "Just a peek: after a minute the app goes back to today's theme on its own. Nothing to choose, it changes by itself through the year.",
    plainNote: "Memorial days, Tisha B'Av, Yom Kippur and 1–10 October always stay plain. Animations follow your device's own setting.",
    sheetOn: "{x} is on", keep: "Keep it", plainNow: "Plain for now", sheetFoot: "Change it anytime in Settings › Seasonal themes.", sheetSound: "Sound when a lesson is booked",
    trying: "Trying {x} for a minute",
    blurb: { newyear: "Confetti on your first booking of the year.", tubishvat: "Almond blossom drifts across the top.", purim: "Confetti and a mask for the day.", passover: "Spring colours all week.", independence: "Blue and white, fireworks when a lesson is booked.", shavuot: "Wheat and white for the day.", summer: "Heat haze in the header until the end of August.", rosh: "Pomegranate and honey for the new year.", sukkot: "A sukkah roof over the header all week.", rain: "A light shower in the header, until late November.", hanukkah: "One more candle each night, gold sparks when a lesson is booked.", winter: "A little snow and lights, until the new year.", milestone: "A gold header for the day." } },
  he: { row: "עיצוב עונתי", on: "פועל", off: "כבוי", plainDay: "יום רגיל ושקט", everyday: "המראה הרגיל היום", now: "מוצג עכשיו",
    sw_on: "עיצוב עונתי", sw_onWhy: "חגים ועונות משנים את הכותרת והצבעים. כבוי = מראה רגיל כל השנה.",
    sw_cel: "חגיגה כשנקבע שיעור", sw_celWhy: "קונפטי, ניצוצות או שלג ל-2 שניות כשנקבע שיעור",
    sw_snd: "צליל כשנקבע שיעור", sw_sndWhy: "פעמונים, פיצוץ קטן או זיקוקים. אף פעם לא כשהטלפון על שקט.", sw_sndWhyChrome: "פעמונים, פיצוץ קטן או זיקוקים.",
    sw_marks: "תוויות חג ב'השיעורים שלי'", sw_marksWhy: "ימי ערב חג וחג מקבלים תווית: ייתכנו שינויי שעות",
    sw_ms: "אבני דרך אישיות", sw_msWhy: "השיעור ה-50, ה-100 ויום השנה שלך בסטודיו",
    bday: "יום הולדת", bdayWhy: "רק אם תוסיפו. נשמר במכשיר הזה בלבד.", add: "הוספה", remove: "הסרה", save: "שמירה", day: "יום", month: "חודש",
    tryT: "הצצה לעיצובים אחרים", tryWhy: "רק הצצה: אחרי דקה האפליקציה חוזרת לעיצוב של היום. אין מה לבחור, העיצוב מתחלף לבד לאורך השנה.",
    plainNote: "ימי זיכרון, תשעה באב, יום כיפור ו-1–10 באוקטובר תמיד נשארים רגילים. האנימציות מכבדות את הגדרת המכשיר.",
    sheetOn: "{x} פועל", keep: "להשאיר", plainNow: "רגיל בינתיים", sheetFoot: "אפשר לשנות בכל עת בהגדרות › עיצוב עונתי.", sheetSound: "צליל כשנקבע שיעור",
    trying: "מנסים {x} לדקה",
    blurb: { newyear: "קונפטי על ההזמנה הראשונה של השנה.", tubishvat: "פריחת שקדייה נישאת בראש המסך.", purim: "קונפטי ומסכה לכבוד החג.", passover: "צבעי אביב כל השבוע.", independence: "כחול-לבן, וזיקוקים כשנקבע שיעור.", shavuot: "חיטה ולבן לכבוד החג.", summer: "אוויר חם מרצד בראש המסך עד סוף אוגוסט.", rosh: "רימון ודבש לשנה החדשה.", sukkot: "סכך מעל ראש המסך כל השבוע.", rain: "טפטוף קל בראש המסך עד סוף נובמבר.", hanukkah: "עוד נר בכל ערב, וניצוצות זהב כשנקבע שיעור.", winter: "קצת שלג ואורות, עד השנה החדשה.", milestone: "כותרת זהב לכל היום." } },
  ru: { row: "Сезонное оформление", on: "Вкл.", off: "Выкл.", plainDay: "Сегодня без оформления", everyday: "Сегодня обычный вид", now: "Сейчас",
    sw_on: "Сезонное оформление", sw_onWhy: "Праздники и сезоны меняют шапку и цвета. Выкл. = обычный вид весь год.",
    sw_cel: "Праздновать запись", sw_celWhy: "Конфетти, искры или снег на 2 секунды, когда занятие записано",
    sw_snd: "Звук при записи", sw_sndWhy: "Колокольчики, хлопок или салют. Никогда в беззвучном режиме.", sw_sndWhyChrome: "Колокольчики, хлопок или салют.",
    sw_marks: "Праздники в «Мои занятия»", sw_marksWhy: "Канун и праздничные дни помечены: часы могут измениться",
    sw_ms: "Личные рубежи", sw_msWhy: "50-е, 100-е занятие и годовщина в студии",
    bday: "День рождения", bdayWhy: "Только если добавите. Хранится на этом устройстве.", add: "Добавить", remove: "Удалить", save: "Сохранить", day: "День", month: "Месяц",
    tryT: "Посмотреть другие", tryWhy: "Только взглянуть: через минуту вернётся сегодняшнее. Выбирать ничего не нужно, оформление меняется само в течение года.",
    plainNote: "Дни памяти, 9 ава, Йом Кипур и 1–10 октября всегда без оформления. Анимация следует настройке устройства.",
    sheetOn: "{x}: оформление включено", keep: "Оставить", plainNow: "Пока без него", sheetFoot: "Изменить можно в Настройки › Сезонное оформление.", sheetSound: "Звук при записи на занятие",
    trying: "Пробуем «{x}» минуту",
    blurb: { newyear: "Конфетти на первую запись в году.", tubishvat: "Цветы миндаля летят по верху экрана.", purim: "Конфетти и маска на весь день.", passover: "Весенние цвета всю неделю.", independence: "Бело-голубые цвета и салют при записи.", shavuot: "Пшеница и белый цвет на весь день.", summer: "Жаркое марево в шапке до конца августа.", rosh: "Гранат и мёд к новому году.", sukkot: "Крыша сукки над шапкой всю неделю.", rain: "Лёгкий дождик в шапке до конца ноября.", hanukkah: "Каждый вечер на одну свечу больше и золотые искры при записи.", winter: "Немного снега и огоньков до Нового года.", milestone: "Золотая шапка на весь день." } },
  uk: { row: "Сезонне оформлення", on: "Увімк.", off: "Вимк.", plainDay: "Сьогодні без оформлення", everyday: "Сьогодні звичайний вигляд", now: "Зараз",
    sw_on: "Сезонне оформлення", sw_onWhy: "Свята й сезони змінюють шапку та кольори. Вимк. = звичайний вигляд увесь рік.",
    sw_cel: "Святкувати запис", sw_celWhy: "Конфеті, іскри чи сніг на 2 секунди, коли заняття записано",
    sw_snd: "Звук під час запису", sw_sndWhy: "Дзвіночки, хлопок або салют. Ніколи в беззвучному режимі.", sw_sndWhyChrome: "Дзвіночки, хлопок або салют.",
    sw_marks: "Свята в «Мої заняття»", sw_marksWhy: "Переддень і святкові дні позначені: години можуть змінитися",
    sw_ms: "Особисті рубежі", sw_msWhy: "50-те, 100-те заняття й річниця в студії",
    bday: "День народження", bdayWhy: "Лише якщо додасте. Зберігається на цьому пристрої.", add: "Додати", remove: "Видалити", save: "Зберегти", day: "День", month: "Місяць",
    tryT: "Переглянути інші", tryWhy: "Лише глянути: за хвилину повернеться сьогоднішнє. Нічого обирати не треба, оформлення змінюється саме протягом року.",
    plainNote: "Дні пам'яті, 9 ава, Йом Кіпур і 1–10 жовтня завжди без оформлення. Анімація слідує налаштуванню пристрою.",
    sheetOn: "{x}: оформлення увімкнено", keep: "Залишити", plainNow: "Поки без нього", sheetFoot: "Змінити можна в Налаштування › Сезонне оформлення.", sheetSound: "Звук під час запису на заняття",
    trying: "Пробуємо «{x}» хвилину",
    blurb: { newyear: "Конфеті на перший запис у році.", tubishvat: "Цвіт мигдалю летить угорі екрана.", purim: "Конфеті й маска на весь день.", passover: "Весняні кольори весь тиждень.", independence: "Біло-блакитні кольори й салют під час запису.", shavuot: "Пшениця й білий колір на весь день.", summer: "Спекотне марево вгорі до кінця серпня.", rosh: "Гранат і мед до нового року.", sukkot: "Дах сукки над шапкою весь тиждень.", rain: "Легкий дощик угорі до кінця листопада.", hanukkah: "Щовечора на одну свічку більше й золоті іскри під час запису.", winter: "Трохи снігу й вогників до Нового року.", milestone: "Золота шапка на весь день." } },
  ar: { row: "مظهر المواسم", on: "مفعّل", off: "متوقف", plainDay: "يوم عادي هادئ", everyday: "المظهر العادي اليوم", now: "المعروض الآن",
    sw_on: "مظهر المواسم", sw_onWhy: "الأعياد والفصول تغيّر الشريط العلوي والألوان. متوقف = مظهر عادي طوال السنة.",
    sw_cel: "احتفال عند الحجز", sw_celWhy: "قصاصات أو شرارات أو ثلج لثانيتين عند حجز درس",
    sw_snd: "صوت عند الحجز", sw_sndWhy: "أجراس أو فرقعة أو ألعاب نارية. أبدًا والهاتف على الصامت.", sw_sndWhyChrome: "أجراس أو فرقعة أو ألعاب نارية.",
    sw_marks: "تسميات الأعياد في دروسي", sw_marksWhy: "أيام العشية والعيد تحمل تسمية: قد تتغير الساعات",
    sw_ms: "إنجازات شخصية", sw_msWhy: "الدرس الخمسون والمئة وذكرى انضمامك للاستوديو",
    bday: "عيد الميلاد", bdayWhy: "فقط إن أضفته. يبقى على هذا الجهاز.", add: "إضافة", remove: "إزالة", save: "حفظ", day: "اليوم", month: "الشهر",
    tryT: "معاينة مظاهر أخرى", tryWhy: "مجرد نظرة: بعد دقيقة يعود مظهر اليوم تلقائيًا. لا حاجة للاختيار، المظهر يتغير وحده خلال السنة.",
    plainNote: "أيام الذكرى والتاسع من آب ويوم الغفران و1–10 تشرين الأول تبقى دائمًا عادية. الحركة تتبع إعداد جهازك.",
    sheetOn: "مظهر {x} مفعّل", keep: "إبقاؤه", plainNow: "عادي الآن", sheetFoot: "يمكن تغييره في الإعدادات › مظهر المواسم.", sheetSound: "صوت عند حجز درس",
    trying: "تجربة {x} لدقيقة",
    blurb: { newyear: "قصاصات ملونة عند أول حجز في السنة.", tubishvat: "أزهار اللوز تتطاير في الأعلى.", purim: "قصاصات ملونة وقناع لهذا اليوم.", passover: "ألوان الربيع طوال الأسبوع.", independence: "أزرق وأبيض، وألعاب نارية عند الحجز.", shavuot: "قمح وأبيض لهذا اليوم.", summer: "سراب حرارة في الأعلى حتى نهاية آب.", rosh: "رمان وعسل للسنة الجديدة.", sukkot: "سقف عريشة في الأعلى طوال الأسبوع.", rain: "رذاذ خفيف في الأعلى حتى أواخر تشرين الثاني.", hanukkah: "شمعة إضافية كل ليلة، وشرارات ذهبية عند الحجز.", winter: "قليل من الثلج والأضواء حتى رأس السنة.", milestone: "شريط ذهبي طوال اليوم." } },
};
const ss = (k, v) => { const L = SS_I18N[LANG] || SS_I18N.en; let s = L[k] != null ? L[k] : SS_I18N.en[k]; return v ? String(s).replace(/\{(\w+)\}/g, (_, x) => v[x] != null ? v[x] : "") : s; };
const ssBlurb = (id) => ((SS_I18N[LANG] || SS_I18N.en).blurb[id]) || SS_I18N.en.blurb[id] || "";

// ---------------------------------------------------------------- looks
// parts: header particles; burst: what flies on a booking; sound: which jingle.
const SS_LOOK = {
  newyear:      { parts: "confetti", burst: "confetti", sound: "pop" },
  tubishvat:    { parts: "petal",    burst: "petal",    sound: "chime" },
  purim:        { parts: "confetti", burst: "confetti", sound: "pop" },
  passover:     { parts: "pollen",   burst: "confetti", sound: "chime" },
  independence: { parts: "spark",    burst: "spark",    sound: "fireworks" },
  shavuot:      { parts: "pollen",   burst: "confetti", sound: "chime" },
  summer:       { parts: "haze",     burst: "spark",    sound: "chime" },
  rosh:         { parts: "gold",     burst: "gold",     sound: "chime" },
  sukkot:       { parts: "none",     burst: "confetti", sound: "chime" },
  rain:         { parts: "rain",     burst: "spark",    sound: "chime" },
  hanukkah:     { parts: "gold",     burst: "gold",     sound: "bells" },
  winter:       { parts: "lights",   burst: "snow",     sound: "bells" },
  milestone:    { parts: "gold",     burst: "gold",     sound: "fireworks" },
};
const SS_COLORS = {
  confetti: ["#FFC861", "#E2504A", "#4BE3A6", "#7FC8FF", "#F48FB1"], petal: ["#FBE3EC", "#F6B8CC"], pollen: ["#FFD54F", "#FFFFFF"],
  spark: ["#FFFFFF", "#7FC8FF"], gold: ["#FFC861", "#FFE2A8"], rain: ["#7FC8FF"], snow: ["#FFFFFF"], lights: ["#E2504A", "#FFC861", "#4BE3A6", "#7FC8FF"], haze: ["rgba(255,200,97,.22)"],
};
// Small drawings for the header row (aria-hidden; the words beside them carry the meaning).
function ssHero(theme, night) {
  const S = (w, body) => `<svg class="ssn-hero" width="${w}" height="34" viewBox="0 0 ${w} 40" aria-hidden="true">${body}</svg>`;
  switch (theme) {
    case "winter": return S(40, `<path d="M20 3 8 20h6L6 31h28L26 20h6Z" fill="#2FA36B"/><rect x="17" y="31" width="6" height="6" fill="#7A4A21"/><circle cx="15" cy="24" r="2" fill="#E2504A"/><circle cx="25" cy="17" r="2" fill="#FFC861"/><circle cx="22" cy="27" r="2" fill="#7FC8FF"/>`);
    case "hanukkah": {
      let c = "";
      for (let i = 0; i < 9; i++) {
        const sh = i === 4, x = 4 + i * 5.5, lit = sh || (i > 4 ? i - 4 <= night : 4 - i + 4 <= night);
        c += `<rect x="${x}" y="${sh ? 12 : 17}" width="3" height="${sh ? 18 : 13}" rx="1" fill="#DDE6F5"/><ellipse cx="${x + 1.5}" cy="${sh ? 8 : 13}" rx="2" ry="3.4" fill="${lit ? "#FFC861" : "rgba(255,255,255,.14)"}"/>`;
      }
      return S(54, c + `<path d="M4 30h46M27 30v8M19 38h16" stroke="#FFC861" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);
    }
    case "newyear": return S(40, `<path d="M6 36 15 12l13 13Z" fill="#FFC861"/><path d="M24 8l2-5M30 14l6-2M28 9l5-5" stroke="#F48FB1" stroke-width="2.5" stroke-linecap="round"/>`);
    case "tubishvat": return S(40, `<path d="M6 34C14 26 22 18 34 8" stroke="#8A5A44" stroke-width="2.5" fill="none"/><g fill="#F6B8CC"><circle cx="14" cy="24" r="5"/><circle cx="24" cy="15" r="5"/><circle cx="31" cy="23" r="4"/></g><g fill="#FFE2A8"><circle cx="14" cy="24" r="1.6"/><circle cx="24" cy="15" r="1.6"/></g>`);
    case "purim": return S(44, `<path d="M4 14c6-4 30-4 36 0-1 12-8 16-12 12l-6-3-6 3C12 30 5 26 4 14Z" fill="#FFC861"/><ellipse cx="14" cy="17" rx="4" ry="3" fill="#3A1E46"/><ellipse cx="30" cy="17" rx="4" ry="3" fill="#3A1E46"/><path d="M38 12 42 2" stroke="#F48FB1" stroke-width="3" stroke-linecap="round"/>`);
    case "passover": return S(40, `<path d="M20 22v16" stroke="#4BE3A6" stroke-width="2.5"/><g fill="#FFE59A"><circle cx="20" cy="9" r="6"/><circle cx="29" cy="16" r="6"/><circle cx="11" cy="16" r="6"/><circle cx="15" cy="25" r="6"/><circle cx="25" cy="25" r="6"/></g><circle cx="20" cy="18" r="4.5" fill="#E2504A"/>`);
    case "independence": return S(40, `<g stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"><path d="M20 4v8M20 28v8M4 20h8M28 20h8M9 9l5 5M26 26l5 5M31 9l-5 5M14 26l-5 5"/></g><circle cx="20" cy="20" r="3" fill="#7FC8FF"/>`);
    case "shavuot": return S(40, `<path d="M20 38V8" stroke="#E7C36A" stroke-width="2.4"/><g fill="#E7C36A"><ellipse cx="15" cy="12" rx="3" ry="5" transform="rotate(-30 15 12)"/><ellipse cx="25" cy="12" rx="3" ry="5" transform="rotate(30 25 12)"/><ellipse cx="15" cy="21" rx="3" ry="5" transform="rotate(-30 15 21)"/><ellipse cx="25" cy="21" rx="3" ry="5" transform="rotate(30 25 21)"/><ellipse cx="20" cy="5" rx="3" ry="5"/></g>`);
    case "summer": return S(40, `<circle cx="20" cy="20" r="8" fill="#FFC861"/><g stroke="#FFC861" stroke-width="2.4" stroke-linecap="round"><path d="M20 3v5M20 32v5M3 20h5M32 20h5M8 8l3 3M29 29l3 3M32 8l-3 3M11 29l-3 3"/></g>`);
    case "rosh": return S(40, `<circle cx="20" cy="23" r="13" fill="#C8324A"/><path d="M15 10l2-6 3 4 3-4 2 6Z" fill="#C8324A"/><circle cx="15" cy="20" r="2.4" fill="#FFD0BE" opacity=".7"/>`);
    case "sukkot": return S(44, `<path d="M4 12h36" stroke="#8FCB6A" stroke-width="5" stroke-linecap="round"/><path d="M8 12v26M36 12v26" stroke="#C79A5B" stroke-width="3"/><circle cx="16" cy="18" r="2.4" fill="#FFC861"/><circle cx="28" cy="20" r="2.4" fill="#E2504A"/>`);
    case "rain": return S(40, `<path d="M10 24a7 7 0 0 1 2-14 9 9 0 0 1 17 3 6 6 0 0 1 1 11Z" fill="#DDEBF7"/><g stroke="#7FC8FF" stroke-width="2.4" stroke-linecap="round"><path d="M14 29l-2 5M21 29l-2 5M28 29l-2 5"/></g>`);
    case "milestone": return S(40, `<path d="M13 2h14l-3 12h-8Z" fill="#E2504A"/><circle cx="20" cy="25" r="12" fill="#FFC861"/><path d="m20 18 2 4.4 4.8.5-3.6 3.2 1 4.7-4.2-2.4-4.2 2.4 1-4.7-3.6-3.2 4.8-.5Z" fill="#3A2E0E"/>`);
  }
  return "";
}
function ssParticles(kind, n0) {
  if (!kind || kind === "none") return "";
  const sets = { snow: [14, 3, 5, "50%", "fall"], petal: [12, 6, 8, "60% 0", "fall"], confetti: [16, 4, 7, "1px", "fall"], spark: [14, 2, 4, "50%", "twinkle"],
    rain: [16, 2, 2, "2px", "fall", 12], gold: [12, 3, 5, "50%", "twinkle"], pollen: [10, 3, 5, "50%", "fall"], haze: [4, 140, 140, "50%", "drift", 4], lights: [11, 7, 7, "50%", "twinkle"] };
  const s = sets[kind]; if (!s) return "";
  const [n, a, b, r, anim, hh] = s, cols = SS_COLORS[kind];
  let out = "";
  for (let k = 0; k < (n0 || n); k++) {
    const w = a + ((k * 7) % (b - a + 1));
    const row = kind === "lights";
    const left = row ? 3 + k * 9 : (k * 37 + 11) % 96, top = row ? 4 + (k % 2) * 6 : (k * 23) % 60;
    const dur = anim === "fall" ? 4 + (k % 5) : anim === "drift" ? 6 + k : 1.4 + (k % 4) * .4;
    out += `<i class="ssn-p ssn-${anim}" style="left:${left}%;top:${top}px;width:${w}px;height:${hh || w}px;border-radius:${r};background:${cols[k % cols.length]};animation-duration:${dur}s;animation-delay:-${(k * .37).toFixed(2)}s"></i>`;
  }
  if (kind === "lights") out += ssParticles("snow", 10);
  return out;
}

// ---------------------------------------------------------------- which theme now
const ssOn = () => cfg().seasonal !== false;
function ssNow() {
  if (!window.AbSeasons) return { theme: null, plain: false };
  // Test hooks: a moment to pretend (harness), or a theme being tried in Settings.
  const at = ls.get("seasonAt", null);
  const now = at ? new Date(at) : new Date();
  let tr = ls.get("seasonTry", null);
  // Off means off: a preview never outlives the switch.
  if (tr && !ssOn()) { ls.set("seasonTry", null); tr = null; }
  if (tr && tr.until > Date.now()) return { theme: tr.theme, plain: false, trying: true, night: tr.theme === "hanukkah" ? 3 : 0, milestone: tr.theme === "milestone" ? { kind: "lessons", n: 100 } : null };
  const ms = cfg().seasonMilestones !== false ? ssMilestoneToday(now) : null;
  return AbSeasons.resolve(now, { milestone: ms });
}
function ssTodayYmd() { const at = ls.get("seasonAt", null); return window.AbSeasons ? AbSeasons.local(at ? new Date(at) : new Date()).ymd : ""; }

// ---------------------------------------------------------------- apply
function seasonApply() {
  const r = ssNow();
  const show = !!r.theme && ssOn();
  SSN.cur = show ? r : { theme: null, plain: r.plain };
  const html = document.documentElement;
  if (show) html.dataset.season = r.theme; else delete html.dataset.season;
  document.querySelectorAll("header.top").forEach(ssDecorate);
  clearTimeout(SSN.timer);
  // Re-check every 10 minutes: evenings start Hebrew-date days, a tried theme runs out.
  const tr = ls.get("seasonTry", null);
  const next = tr && tr.until > Date.now() ? tr.until - Date.now() + 200 : 10 * 60e3;
  SSN.timer = setTimeout(seasonApply, next);
  if (!SSN.observer) {
    // Headers are drawn by each tab; decorate any new one as it appears.
    SSN.observer = new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches && n.matches("header.top")) ssDecorate(n);
        else if (n.querySelectorAll) n.querySelectorAll("header.top").forEach(ssDecorate);
      }
    });
    SSN.observer.observe(document.body, { childList: true, subtree: true });
  }
}
function ssDecorate(hd) {
  const r = SSN.cur || {};
  const key = r.theme ? r.theme + ":" + (r.night || 0) + ":" + LANG : "";
  if (hd.dataset.ssn === key) return;
  hd.dataset.ssn = key;
  hd.querySelectorAll(".ssn-fx,.ssn-row").forEach(x => x.remove());
  if (!r.theme) return;
  const look = SS_LOOK[r.theme] || {};
  // Particles move for ~10 s after the app opens, then hold still (battery, attention).
  const still = reduced() || (SSN.stillAt && Date.now() > SSN.stillAt);
  hd.insertAdjacentHTML("afterbegin", `<div class="ssn-fx${still ? " still" : ""}" aria-hidden="true">${ssParticles(look.parts)}</div>`);
  const title = r.theme === "milestone" ? AbSeasons.greeting(r, LANG)
    : ["winter", "summer", "rain"].includes(r.theme) ? AbSeasons.name(r.theme, LANG)
    : (AbSeasons.greeting(r, LANG) || AbSeasons.name(r.theme, LANG));
  const sub = r.theme === "hanukkah" && r.night ? AbSeasons.markLabel({ id: "hanukkah", night: r.night }, LANG) : "";
  hd.insertAdjacentHTML("beforeend", `<div class="ssn-row">${ssHero(r.theme, r.night || 0)}<div class="ssn-tx"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</div></div>`);
  if (!SSN.stillAt) SSN.stillAt = Date.now() + 10e3;
  if (!still) setTimeout(() => { const fx = hd.querySelector(".ssn-fx"); if (fx) fx.classList.add("still"); }, 10e3);
}

// ---------------------------------------------------------------- day labels
const ssMarksOn = () => cfg().seasonMarks !== false;
function seasonMark(ymd) {
  if (!window.AbSeasons || !ssMarksOn()) return null;
  try { return AbSeasons.dayMark(ymd); } catch (e) { return null; }
}
/** A small label for an agenda or day header, or "". */
function seasonMarkHtml(ymd) {
  const m = seasonMark(ymd); if (!m) return "";
  return `<span class="ssn-mark${m.quiet ? " quiet" : ""}">${esc(AbSeasons.markLabel(m, LANG))}</span>`;
}
/** Class for a Month cell: "ssn-hol" (festive, eve) or "ssn-quiet". */
function seasonCellClass(ymd) {
  const m = seasonMark(ymd); if (!m) return "";
  return m.quiet ? "ssn-quiet" : "ssn-hol";
}

// ---------------------------------------------------------------- booking moment
function seasonGreeting() {
  const r = SSN.cur; if (!r || !r.theme || !window.AbSeasons) return "";
  return AbSeasons.greeting(r, LANG);
}
/** Book now / Add lesson succeeded: the toast plus the theme's greeting and moment. */
function seasonBooked(msg) {
  const g = seasonGreeting();
  toast(g ? msg + " · " + g : msg);
  const tst = document.querySelector(".toast"); if (tst && SSN.cur && SSN.cur.theme) tst.classList.add("ssn-toast");
  seasonCelebrate();
}
function seasonCelebrate(force) {
  const r = SSN.cur; if (!r || !r.theme) return;
  // New year: confetti only on the first booking of the year.
  if (r.theme === "newyear" && !force) { const y = ssTodayYmd().slice(0, 4); if (ls.get("ssnNewYear", "") === y) return; ls.set("ssnNewYear", y); }
  if (cfg().seasonCelebrate !== false && !reduced()) ssBurst(SS_LOOK[r.theme] || {});
  if (cfg().seasonSound === true) ssSound((SS_LOOK[r.theme] || {}).sound || "chime");
  if (K && K.haptic) try { K.haptic(); } catch (e) {}
}
function ssBurst(look) {
  document.querySelectorAll(".ssn-burst").forEach(x => x.remove());
  const cols = SS_COLORS[look.burst] || SS_COLORS.confetti;
  const box = h(`<div class="ssn-burst" aria-hidden="true"></div>`);
  const flat = look.burst === "confetti" || look.burst === "petal";
  for (let i = 0; i < 30; i++) {
    const a = (Math.PI * (0.15 + 0.7 * (i / 29))) + (Math.random() - .5) * .3;     // a fan upwards
    const dist = 170 + Math.random() * 170;
    const p = document.createElement("i");
    p.style.cssText = `width:${flat ? 6 : 5}px;height:${flat ? 11 : 5}px;border-radius:${flat ? "1px" : "50%"};background:${cols[i % cols.length]};animation-delay:${(i % 4) * 40}ms;animation-duration:${1100 + (i % 5) * 160}ms`;
    p.style.setProperty("--dx", Math.round(-Math.cos(a) * dist) + "px");
    p.style.setProperty("--dy", Math.round(-Math.sin(a) * dist) + "px");
    p.style.setProperty("--rot", Math.round((Math.random() - .5) * 720) + "deg");
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2200);
}
// Short jingles made on the spot (no sound files). Never when the phone is on silent.
let ssAudio = null;
function ssSound(kind) {
  try {
    if (K && K.ringerSilent && K.ringerSilent()) return;
    ssAudio = ssAudio || new (window.AudioContext || window.webkitAudioContext)();
    const ac = ssAudio, t0 = ac.currentTime + .02;
    const tone = (f, at, len, vol, type) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t0 + at);
      g.gain.setValueAtTime(0, t0 + at); g.gain.linearRampToValueAtTime(vol, t0 + at + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + at + len);
      o.connect(g).connect(ac.destination); o.start(t0 + at); o.stop(t0 + at + len + .05);
    };
    const noise = (at, len, vol) => {
      const b = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g).connect(ac.destination); s.start(t0 + at);
    };
    if (kind === "bells") [1568, 2093, 1760, 2349, 1976].forEach((f, i) => tone(f, i * .09, .5, .12));
    else if (kind === "pop") { noise(0, .08, .35); tone(880, .02, .25, .12, "triangle"); tone(1320, .1, .3, .1, "triangle"); }
    else if (kind === "fireworks") { [0, .25, .45].forEach((at, i) => { noise(at, .35, .25); tone(600 + i * 250, at, .3, .06, "triangle"); }); }
    else [1047, 1319, 1568].forEach((f, i) => tone(f, i * .1, .6, .12));
  } catch (e) {}
}
// A lesson booked in the background (alarm, hourly check): the moment plays when you next look.
function seasonCheckBackground() {
  const targets = (S.st && S.st.targets) || [];
  const last = ls.get("ssnSeenBooked", 0);
  let newest = 0;
  targets.forEach(tg => { const r = tg.lastResult; if (r && r.kind === "booked" && r.at > newest) newest = r.at; });
  if (!last) { ls.set("ssnSeenBooked", newest || Date.now()); return; }
  if (newest > last) {
    ls.set("ssnSeenBooked", newest);
    // Only for fresh ones (the last 3 hours): an old booking is no moment.
    if (Date.now() - newest < 3 * 3600e3 && SSN.cur && SSN.cur.theme) { const g = seasonGreeting(); if (g) { toast(g); const tst = document.querySelector(".toast"); if (tst) tst.classList.add("ssn-toast"); } seasonCelebrate(); }
  }
}

// ---------------------------------------------------------------- milestones
const SS_STEPS = [50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000];
function ssMilestoneToday(now) {
  const today = AbSeasons.local(now).ymd;
  const c = cfg();
  if (c.birthday && today.slice(5) === c.birthday) return { kind: "birthday", date: today };
  const m = ls.get("ssnMilestone", null);
  if (m && m.date === today) return m;
  const ann = ls.get("ssnFirstLesson", null);
  if (ann && ann.slice(5) === today.slice(5) && ann.slice(0, 4) < today.slice(0, 4)) return { kind: "anniversary", n: Number(today.slice(0, 4)) - Number(ann.slice(0, 4)), date: today };
  return null;
}
// Count attended lessons; when a step is crossed, today is that milestone's day.
async function seasonMilestones() {
  if (!window.AbSeasons) return;
  let recs = S.history;
  if (!recs) { const r = await send({ cmd: "getHistory", cachedOnly: true }).catch(() => null); recs = r && r.records; }
  if (!Array.isArray(recs)) return;
  const today = ssTodayYmd();
  const att = recs.filter(r => r.status === "attended" && r.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  if (att.length) ls.set("ssnFirstLesson", att[0].date);
  const prev = ls.get("ssnCount", null), n = att.length;
  ls.set("ssnCount", n);
  if (prev == null || n <= prev) return;
  const step = SS_STEPS.filter(s => s > prev && s <= n).pop();
  if (!step) return;
  const ms = { kind: "lessons", n: step, date: today };
  ls.set("ssnMilestone", ms);
  // The engine's booking notification reads it too.
  await send({ cmd: "updateConfig", config: { seasonMilestoneToday: ms } }).catch(() => {});
  seasonApply();
  if (cfg().seasonal !== false && cfg().seasonMilestones !== false) { toast(AbSeasons.greeting({ theme: "milestone", milestone: ms }, LANG)); seasonCelebrate(true); }
}

// ---------------------------------------------------------------- first day of a theme
function seasonFirstDay() {
  const r = SSN.cur;
  if (!r || !r.theme || r.trying || r.theme === "milestone" || !ssOn()) return;
  const key = r.theme + ":" + ssTodayYmd().slice(0, 4);
  const seen = ls.get("ssnSeen", {});
  if (seen[key]) return;
  seen[key] = 1; ls.set("ssnSeen", seen);
  if (document.querySelector(".sheet")) return;          // something else is open: just the header this time
  const look = SS_LOOK[r.theme] || {};
  const name = AbSeasons.name(r.theme, LANG);
  const el = h(`<div class="ssn-sheet"><div class="ssn-sh-hero"><div class="ssn-fx" aria-hidden="true">${ssParticles(look.parts)}</div>${ssHero(r.theme, r.night || 0)}<b>${esc(ss("sheetOn", { x: name }))}</b></div>
    <p class="ssn-sh-p">${esc(ssBlurb(r.theme))}</p>
    <button class="li" id="ssnSnd" role="switch" aria-checked="${cfg().seasonSound === true}"><div class="grow"><div class="lbl">${esc(ss("sheetSound"))}</div></div><span class="switch ${cfg().seasonSound === true ? "on" : ""}"><span class="track"></span></span></button>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn soft" id="ssnPlain" style="flex:1">${esc(ss("plainNow"))}</button><button class="btn primary" id="ssnKeep" style="flex:1">${esc(ss("keep"))}</button></div>
    <p class="muted small" style="text-align:center;margin:10px 0 0">${esc(ss("sheetFoot"))}</p></div>`);
  const sh = openSheet(el);
  $("#ssnSnd", el).onclick = async (e) => {
    const next = cfg().seasonSound !== true;
    await send({ cmd: "updateConfig", config: { seasonSound: next } }); await reloadState();
    e.currentTarget.setAttribute("aria-checked", String(next)); $(".switch", e.currentTarget).classList.toggle("on", next);
    if (next) ssSound(look.sound || "chime");
  };
  $("#ssnKeep", el).onclick = () => sh.close();
  $("#ssnPlain", el).onclick = async () => { await send({ cmd: "updateConfig", config: { seasonal: false } }); await reloadState(); sh.close(); seasonApply(); };
}

// ---------------------------------------------------------------- Settings › Seasonal themes
function seasonRowValue() {
  if (!ssOn()) return ss("off");
  const r = SSN.cur || {};
  return r.theme ? ss("on") + " · " + (r.theme === "milestone" ? AbSeasons.greeting(r, LANG) : AbSeasons.name(r.theme, LANG)) : ss("on");
}
/** Settings hook: the "Seasonal themes" row inside the slot renderSettings() keeps for it. */
function renderSeasonalSettings(slot, page) {
  if (!slot) return;
  slot.outerHTML = `<button class="li" id="ssnRow"><div class="grow"><div class="lbl">${esc(ss("row"))}</div></div><span class="val">${esc(seasonRowValue())}</span>${ICON.chev}</button>`;
  const b = page.querySelector("#ssnRow");
  if (b) b.onclick = () => openSeasonSettings(() => renderSettings(page));
}
function openSeasonSettings(onDone) {
  const l = openPush(ss("row"), t("tab_settings"), (host) => ssRenderSettings(host));
  // Leaving the page ends any preview, so only the real theme (or none) stays.
  l.onClose = () => { ls.set("seasonTry", null); seasonApply(); if (onDone) onDone(); };
}
function ssRenderSettings(host) {
  const c = cfg(), r = SSN.cur || {};
  const sw = (id, key, label, why, on, dis) => `<button class="li${dis ? " dis" : ""}" id="${id}" data-k="${key}" role="switch" aria-checked="${on}" ${dis ? "disabled" : ""}><div class="grow"><div class="lbl">${esc(label)}</div><div class="why">${esc(why)}</div></div><span class="switch ${on ? "on" : ""}"><span class="track"></span></span></button>`;
  const on = ssOn();
  const prevTheme = r.theme || null;
  const look = SS_LOOK[prevTheme] || {};
  const nowLine = prevTheme ? (prevTheme === "milestone" ? AbSeasons.greeting(r, LANG) : AbSeasons.name(prevTheme, LANG)) : (r.plain ? ss("plainDay") : ss("everyday"));
  const bd = c.birthday ? (() => { const [m, d] = c.birthday.split("-").map(Number); try { return new Intl.DateTimeFormat(LANG, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, d))); } catch (e) { return c.birthday; } })() : "";
  const tries = AbSeasons.THEMES.filter(x => x !== "milestone");
  host.innerHTML = `
    <div class="ssn-prev" data-season-prev="${esc(prevTheme || "")}"><div class="ssn-fx" aria-hidden="true">${ssParticles(look.parts)}</div>
      <div class="ssn-prev-tx"><span>${esc(ss("now"))}</span><b>${esc(nowLine)}</b>${prevTheme ? `<span>${esc(r.trying ? ss("trying", { x: AbSeasons.name(prevTheme, LANG) }) : ssBlurb(prevTheme))}</span>` : ""}</div>${ssHero(prevTheme, r.night || 0)}</div>
    <div class="sect" style="margin:2px 2px -4px">${esc(ss("tryT"))}</div>
    <div class="ssn-chips">${tries.map(x => `<button class="chip${r.trying && prevTheme === x ? " on" : ""}" data-try="${x}"${on ? "" : " disabled"}>${esc(AbSeasons.name(x, LANG))}</button>`).join("")}</div>
    <p class="muted small" style="margin:-4px 2px 0">${esc(ss("tryWhy"))}</p>
    <div class="list">
      ${sw("ssnOn", "seasonal", ss("sw_on"), ss("sw_onWhy"), on)}
      ${sw("ssnCel", "seasonCelebrate", ss("sw_cel"), ss("sw_celWhy"), on && c.seasonCelebrate !== false, !on)}
      ${sw("ssnSnd2", "seasonSound", ss("sw_snd"), ss(CHROME ? "sw_sndWhyChrome" : "sw_sndWhy"), on && c.seasonSound === true, !on)}
      ${sw("ssnMarks", "seasonMarks", ss("sw_marks"), ss("sw_marksWhy"), c.seasonMarks !== false)}
      ${sw("ssnMs", "seasonMilestones", ss("sw_ms"), ss("sw_msWhy"), on && c.seasonMilestones !== false, !on)}
      <button class="li" id="ssnBday"><div class="grow"><div class="lbl">${esc(ss("bday"))}</div><div class="why">${esc(bd || ss("bdayWhy"))}</div></div><span class="val" style="color:var(--link);font-weight:600">${esc(bd ? ss("remove") : ss("add"))}</span></button>
    </div>
    <p class="muted small" style="line-height:1.5;margin:0 2px">${esc(ss("plainNote"))}</p>`;
  const redraw = () => ssRenderSettings(host);
  host.querySelectorAll("button[data-k]").forEach(b => b.onclick = async () => {
    const k = b.dataset.k, cur = k === "seasonSound" ? c[k] === true : c[k] !== false;
    if (k === "seasonal") ls.set("seasonTry", null);
    await send({ cmd: "updateConfig", config: { [k]: !cur } }); await reloadState();
    if (k === "seasonSound" && !cur) ssSound((SS_LOOK[(SSN.cur || {}).theme] || {}).sound || "chime");
    seasonApply(); redraw();
  });
  host.querySelectorAll("[data-try]").forEach(b => b.onclick = () => {
    ls.set("seasonTry", { theme: b.dataset.try, until: Date.now() + 60e3 });
    SSN.stillAt = 0; seasonApply(); redraw();
    setTimeout(() => { seasonCelebrate(true); }, 250);
    setTimeout(() => { if (host.isConnected) redraw(); }, 60.5e3);
  });
  $("#ssnBday", host).onclick = async () => {
    if (c.birthday) { await send({ cmd: "updateConfig", config: { birthday: "" } }); await reloadState(); seasonApply(); redraw(); return; }
    ssPickBirthday(async (md) => { await send({ cmd: "updateConfig", config: { birthday: md } }); await reloadState(); seasonApply(); redraw(); });
  };
}
function ssPickBirthday(done) {
  let months = [];
  try { const f = new Intl.DateTimeFormat(LANG, { month: "long", timeZone: "UTC" }); months = Array.from({ length: 12 }, (_, i) => f.format(new Date(Date.UTC(2000, i, 1)))); } catch (e) { months = Array.from({ length: 12 }, (_, i) => String(i + 1)); }
  const el = h(`<div><div class="sh-t"><b>${esc(ss("bday"))}</b></div><div class="sh-sub" style="margin-bottom:12px">${esc(ss("bdayWhy"))}</div>
    <div style="display:flex;gap:8px"><label class="ssn-sel" style="flex:1"><span>${esc(ss("day"))}</span><select id="bdD">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("")}</select></label>
    <label class="ssn-sel" style="flex:2"><span>${esc(ss("month"))}</span><select id="bdM">${months.map((m, i) => `<option value="${i + 1}">${esc(m)}</option>`).join("")}</select></label></div>
    <button class="btn primary big" id="bdOk" style="margin-top:14px">${esc(ss("save"))}</button></div>`);
  const sh = openSheet(el);
  $("#bdOk", el).onclick = () => { const md = String($("#bdM", el).value).padStart(2, "0") + "-" + String($("#bdD", el).value).padStart(2, "0"); sh.close(); done(md); };
}

// ---------------------------------------------------------------- start
/** Called once the main screen is up. */
function seasonStart() {
  seasonApply();
  seasonCheckBackground();
  setTimeout(seasonFirstDay, reduced() ? 300 : 1200);
  setTimeout(() => { seasonMilestones().catch(() => {}); }, 4000);
}
