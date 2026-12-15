/*
 * Auto-Book: seasonal themes (signed 15 Dec 2026). GPL-3.0-or-later.
 *
 * Decides which theme a moment belongs to, from Israel's calendar:
 * Hebrew-date holidays come from the browser's own Hebrew calendar (Intl), so
 * there is no date list to update each year. Shared by the screens (ui/seasons-ui.js),
 * the extension's service worker and the phone engine (booking notification).
 *
 * Order when two overlap: plain day > personal milestone > holiday > season > everyday.
 * Hebrew-date days start at 17:00 the evening before, like the days themselves.
 */
(function (root) {
  "use strict";
  const TZ = "Asia/Jerusalem";
  const EVENING = 17;
  const pad = (n) => String(n).padStart(2, "0");

  // ---------------------------------------------------------------- dates
  // "YYYY-MM-DD" (studio calendar) <-> a UTC noon Date, so day sums never cross DST.
  const toDate = (ymd) => { const [y, m, d] = ymd.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d, 12)); };
  const toYmd = (dt) => dt.getUTCFullYear() + "-" + pad(dt.getUTCMonth() + 1) + "-" + pad(dt.getUTCDate());
  const addDays = (ymd, n) => toYmd(new Date(toDate(ymd).getTime() + n * 864e5));
  const weekday = (ymd) => toDate(ymd).getUTCDay();            // 0 = Sunday
  // Studio-local date and hour of a moment.
  function local(now) {
    const p = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(now).forEach(x => { p[x.type] = x.value; });
    return { ymd: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24 };
  }

  let HEB = null;
  try { HEB = new Intl.DateTimeFormat("en-u-ca-hebrew", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); } catch (e) { HEB = null; }
  const hebCache = new Map();
  // { d: 14, m: "Adar II", y: 5787 } for a "YYYY-MM-DD" (the daytime of that date).
  function hebrew(ymd) {
    if (!HEB) return null;
    let v = hebCache.get(ymd);
    if (!v) {
      const p = {};
      HEB.formatToParts(toDate(ymd)).forEach(x => { p[x.type] = x.value; });
      v = { d: Number(p.day), m: String(p.month || "").replace("Tishrei", "Tishri"), y: Number(p.year) };
      if (hebCache.size > 2000) hebCache.clear();
      hebCache.set(ymd, v);
    }
    return v;
  }
  const isAdar = (m) => m === "Adar" || m === "Adar II";      // Purim: Adar II in a leap year

  // Gregorian date of a Hebrew date near a given Gregorian year (searched, then cached).
  const findCache = new Map();
  function findHebrew(gy, month, day) {
    const k = gy + month + day;
    if (findCache.has(k)) return findCache.get(k);
    let hit = null;
    for (let ymd = `${gy}-01-01`; ymd < `${gy + 1}-01-01`; ymd = addDays(ymd, 1)) {
      const h = hebrew(ymd); if (h && h.m === month && h.d === day) { hit = ymd; break; }
    }
    findCache.set(k, hit);
    return hit;
  }
  // Israel's moved days: Holocaust Remembrance Day, Memorial Day, Independence Day, Tisha B'Av.
  function movedDays(gy) {
    const out = {};
    let shoah = findHebrew(gy, "Nisan", 27);
    if (shoah) { const w = weekday(shoah); if (w === 5) shoah = addDays(shoah, -1); else if (w === 0) shoah = addDays(shoah, 1); out[shoah] = "shoah"; }
    let atz = findHebrew(gy, "Iyar", 5);
    if (atz) {
      const w = weekday(atz);
      if (w === 5) atz = addDays(atz, -1); else if (w === 6) atz = addDays(atz, -2); else if (w === 1) atz = addDays(atz, 1);
      out[addDays(atz, -1)] = "zikaron"; out[atz] = "atzmaut";
    }
    let av = findHebrew(gy, "Av", 9);
    if (av) { if (weekday(av) === 6) av = addDays(av, 1); out[av] = "tishabav"; }
    return out;
  }
  const movedCache = new Map();
  const moved = (ymd) => { const gy = Number(ymd.slice(0, 4)); if (!movedCache.has(gy)) movedCache.set(gy, movedDays(gy)); return movedCache.get(gy)[ymd] || null; };

  // What a Hebrew date is. { id, theme, kind: "plain"|"holiday", eve, hours, night }
  // id names the day (for labels), theme the look it gets.
  function hebrewDay(ymd) {
    const mv = moved(ymd);
    if (mv === "shoah" || mv === "zikaron" || mv === "tishabav") return { id: mv, kind: "plain" };
    if (mv === "atzmaut") return { id: "atzmaut", theme: "independence", kind: "holiday" };
    const h = hebrew(ymd); if (!h) return null;
    const { d, m } = h;
    if (m === "Tishri") {
      if (d === 1 || d === 2) return { id: "rosh", theme: "rosh", kind: "holiday", hours: true };
      if (d === 10) return { id: "kippur", kind: "plain" };
      if (d === 15) return { id: "sukkot", theme: "sukkot", kind: "holiday", hours: true };
      if (d >= 16 && d <= 21) return { id: "cholhamoed", theme: "sukkot", kind: "holiday", hours: true };
      if (d === 22) return { id: "simchat", theme: "sukkot", kind: "holiday", hours: true };
    }
    if (m === "Shevat" && d === 15) return { id: "tubishvat", theme: "tubishvat", kind: "holiday" };
    if (isAdar(m) && d === 14) return { id: "purim", theme: "purim", kind: "holiday" };
    if (m === "Nisan") {
      if (d === 15 || d === 21) return { id: "pesach", theme: "passover", kind: "holiday", hours: true };
      if (d > 15 && d < 21) return { id: "cholhamoed", theme: "passover", kind: "holiday", hours: true };
    }
    if (m === "Sivan" && d === 6) return { id: "shavuot", theme: "shavuot", kind: "holiday", hours: true };
    // Hanukkah: 25 Kislev + 7 days. Night n = the evening before day n.
    const k25 = (() => { for (let i = 0; i < 8; i++) { const x = hebrew(addDays(ymd, -i)); if (x && x.m === "Kislev" && x.d === 25) return i; } return -1; })();
    if (k25 >= 0) return { id: "hanukkah", theme: "hanukkah", kind: "holiday", night: k25 + 1 };
    return null;
  }
  // Eves worth a label (studios often run short hours).
  function eveOf(ymd) {
    const next = hebrewDay(addDays(ymd, 1));
    if (!next || hebrewDay(ymd)) return null;
    if (["rosh", "kippur", "sukkot", "pesach", "shavuot"].includes(next.id)) return next.id;
    return null;
  }
  // Gregorian parts of the year.
  function gregorian(ymd) {
    const md = ymd.slice(5);
    if (md >= "10-01" && md <= "10-10") return { id: "october", kind: "plain" };
    if (md >= "01-01" && md <= "01-07") return { id: "newyear", theme: "newyear", kind: "holiday" };
    if (md >= "12-01") return { id: "winter", theme: "winter", kind: "season" };
    if (md >= "07-01" && md <= "08-31") return { id: "summer", theme: "summer", kind: "season" };
    if (md >= "10-23" && md <= "11-23") return { id: "rain", theme: "rain", kind: "season" };
    return null;
  }

  // ---------------------------------------------------------------- public
  /**
   * The theme for a moment.
   * opts: { milestone: { kind: "lessons"|"anniversary"|"birthday", n } | null }
   * Returns { theme: id|null, plain: bool, dayId, night, milestone }.
   * theme null = the everyday look; plain = a plain day (no greeting, no sound, no confetti).
   */
  function resolve(now, opts) {
    const L = local(now || new Date());
    const heDay = L.hour >= EVENING ? addDays(L.ymd, 1) : L.ymd;   // Hebrew days start in the evening
    const he = hebrewDay(heDay), gr = gregorian(L.ymd), grEve = gregorian(heDay);
    // 1–10 October wins over everything, its eve included (Rosh Hashana there is skipped).
    if (gr && gr.kind === "plain") return { theme: null, plain: true, dayId: gr.id };
    if (he && he.kind === "plain") return { theme: null, plain: true, dayId: he.id };
    if (grEve && grEve.kind === "plain" && he) return { theme: null, plain: true, dayId: grEve.id };
    const ms = opts && opts.milestone;
    if (ms) return { theme: "milestone", plain: false, dayId: "milestone", milestone: ms };
    if (he && he.kind === "holiday") {
      // Hanukkah: the same candle count as today's label in My lessons (tonight's candle).
      let night = he.night || 0;
      if (he.id === "hanukkah") { const m = dayMark(L.ymd); if (m && m.night) night = m.night; }
      return { theme: he.theme, plain: false, dayId: he.id, night };
    }
    if (gr) return { theme: gr.theme, plain: false, dayId: gr.id };
    return { theme: null, plain: false, dayId: null };
  }

  /** A label for a calendar day in My lessons, or null. { id, quiet, hours, eve, night } */
  function dayMark(ymd) {
    const he = hebrewDay(ymd), gr = gregorian(ymd);
    if (he && he.kind === "plain") return { id: he.id, quiet: true };
    // Hanukkah: the candle lit on this day's evening (the eve of 25 Kislev = night 1).
    const tmr = hebrewDay(addDays(ymd, 1));
    if (tmr && tmr.id === "hanukkah") return { id: "hanukkah", night: tmr.night };
    if (he && he.id === "hanukkah") return { id: "hanukkah" };
    if (he) return { id: he.id, hours: !!he.hours, night: he.night || 0 };
    const eve = eveOf(ymd);
    if (eve) return { id: eve, eve: true, hours: true };
    if (gr && gr.id === "october") return null;               // the period itself carries no label
    return null;
  }

  // ---------------------------------------------------------------- words
  const NAMES = {
    en: { tubishvat: "Tu BiShvat", purim: "Purim", pesach: "Passover", cholhamoed: "Chol HaMoed", shoah: "Holocaust Remembrance Day", zikaron: "Memorial Day", atzmaut: "Independence Day", shavuot: "Shavuot", tishabav: "Tisha B'Av", rosh: "Rosh Hashana", kippur: "Yom Kippur", sukkot: "Sukkot", simchat: "Simchat Torah", hanukkah: "Hanukkah",
      newyear: "New year", winter: "Winter", summer: "Summer", rain: "First rain", milestone: "Milestone", independence: "Independence Day", passover: "Passover",
      eve: "Erev {x}", hours: "hours may change", night: "night {n}" },
    he: { tubishvat: "ט״ו בשבט", purim: "פורים", pesach: "פסח", cholhamoed: "חול המועד", shoah: "יום השואה", zikaron: "יום הזיכרון", atzmaut: "יום העצמאות", shavuot: "שבועות", tishabav: "תשעה באב", rosh: "ראש השנה", kippur: "יום כיפור", sukkot: "סוכות", simchat: "שמחת תורה", hanukkah: "חנוכה",
      newyear: "שנה חדשה", winter: "חורף", summer: "קיץ", rain: "יורה", milestone: "אבן דרך", independence: "יום העצמאות", passover: "פסח",
      eve: "ערב {x}", hours: "ייתכנו שינויי שעות", night: "נר {n}" },
    ru: { tubishvat: "Ту би-Шват", purim: "Пурим", pesach: "Песах", cholhamoed: "Холь а-моэд", shoah: "День памяти Катастрофы", zikaron: "День памяти павших", atzmaut: "День независимости", shavuot: "Шавуот", tishabav: "9 ава", rosh: "Рош а-Шана", kippur: "Йом Кипур", sukkot: "Суккот", simchat: "Симхат Тора", hanukkah: "Ханука",
      newyear: "Новый год", winter: "Зима", summer: "Лето", rain: "Первый дождь", milestone: "Рубеж", independence: "День независимости", passover: "Песах",
      eve: "Канун: {x}", hours: "часы могут измениться", night: "свеча {n}" },
    uk: { tubishvat: "Ту бі-Шват", purim: "Пурим", pesach: "Песах", cholhamoed: "Холь га-моед", shoah: "День пам'яті Голокосту", zikaron: "День пам'яті полеглих", atzmaut: "День незалежності", shavuot: "Шавуот", tishabav: "9 ава", rosh: "Рош га-Шана", kippur: "Йом Кіпур", sukkot: "Суккот", simchat: "Сімхат Тора", hanukkah: "Ханука",
      newyear: "Новий рік", winter: "Зима", summer: "Літо", rain: "Перший дощ", milestone: "Рубіж", independence: "День незалежності", passover: "Песах",
      eve: "Переддень: {x}", hours: "години можуть змінитися", night: "свічка {n}" },
    ar: { tubishvat: "طو بشفاط", purim: "عيد المساخر", pesach: "عيد الفصح اليهودي", cholhamoed: "أيام العيد الوسطى", shoah: "يوم ذكرى المحرقة", zikaron: "يوم الذكرى", atzmaut: "يوم الاستقلال", shavuot: "عيد الأسابيع", tishabav: "التاسع من آب", rosh: "رأس السنة العبرية", kippur: "يوم الغفران", sukkot: "عيد العُرش", simchat: "فرحة التوراة", hanukkah: "عيد الأنوار",
      newyear: "رأس السنة", winter: "الشتاء", summer: "الصيف", rain: "المطر الأول", milestone: "إنجاز", independence: "يوم الاستقلال", passover: "عيد الفصح اليهودي",
      eve: "عشية {x}", hours: "قد تتغير الساعات", night: "الليلة {n}" },
  };
  // Greeting after a booking, per theme. Empty = no greeting (the look still changes).
  const GREET = {
    en: { newyear: "Happy new year!", tubishvat: "Happy Tu BiShvat!", purim: "Happy Purim!", passover: "Chag Pesach sameach!", independence: "Happy Independence Day!", shavuot: "Chag Shavuot sameach!", rosh: "Shana tova!", sukkot: "Chag Sukkot sameach!", hanukkah: "Happy Hanukkah!", winter: "Stay warm out there.", summer: "Bring water!", rain: "Grab an umbrella.", lessons: "Lesson {n}!", anniversary: "Happy studio anniversary!", birthday: "Happy birthday!" },
    he: { newyear: "שנה טובה!", tubishvat: "ט״ו בשבט שמח!", purim: "פורים שמח!", passover: "חג פסח שמח!", independence: "חג עצמאות שמח!", shavuot: "חג שבועות שמח!", rosh: "שנה טובה!", sukkot: "חג סוכות שמח!", hanukkah: "חנוכה שמח!", winter: "תתלבשו חם!", summer: "אל תשכחו מים!", rain: "קחו מטרייה.", lessons: "שיעור מספר {n}!", anniversary: "יום שנה בסטודיו!", birthday: "יום הולדת שמח!" },
    ru: { newyear: "С Новым годом!", tubishvat: "Хорошего Ту би-Шват!", purim: "Весёлого Пурима!", passover: "Хорошего Песаха!", independence: "С Днём независимости!", shavuot: "Хорошего Шавуота!", rosh: "Шана това!", sukkot: "Хорошего Суккота!", hanukkah: "Счастливой Хануки!", winter: "Одевайтесь теплее!", summer: "Не забудьте воду!", rain: "Возьмите зонт.", lessons: "Занятие №{n}!", anniversary: "С годовщиной в студии!", birthday: "С днём рождения!" },
    uk: { newyear: "З Новим роком!", tubishvat: "Гарного Ту бі-Шват!", purim: "Веселого Пуриму!", passover: "Гарного Песаху!", independence: "З Днем незалежності!", shavuot: "Гарного Шавуоту!", rosh: "Шана това!", sukkot: "Гарного Суккоту!", hanukkah: "Щасливої Хануки!", winter: "Одягайтеся тепліше!", summer: "Не забудьте воду!", rain: "Візьміть парасольку.", lessons: "Заняття №{n}!", anniversary: "З річницею в студії!", birthday: "З днем народження!" },
    // Independence Day: no greeting in Arabic (the look still changes).
    ar: { newyear: "سنة سعيدة!", tubishvat: "عيد أشجار سعيد!", purim: "عيد مساخر سعيد!", passover: "عيد فصح سعيد!", independence: "", shavuot: "عيد أسابيع سعيد!", rosh: "سنة سعيدة!", sukkot: "عيد عُرش سعيد!", hanukkah: "عيد أنوار سعيد!", winter: "ابقَ دافئًا!", summer: "لا تنسَ الماء!", rain: "خذ مظلة.", lessons: "الدرس رقم {n}!", anniversary: "ذكرى سنوية سعيدة في الاستوديو!", birthday: "عيد ميلاد سعيد!" },
  };
  const fill = (s, v) => String(s || "").replace(/\{(\w+)\}/g, (_, k) => v[k] != null ? v[k] : "");
  const words = (lang) => NAMES[lang] || NAMES.en;
  function name(id, lang) { return words(lang)[id] || NAMES.en[id] || ""; }
  /** "Erev Pesach · hours may change", "Hanukkah · night 3", "Memorial Day" */
  function markLabel(mark, lang) {
    if (!mark) return "";
    const W = words(lang);
    let s = mark.eve ? fill(W.eve, { x: name(mark.id, lang) }) : name(mark.id, lang);
    if (mark.night) s += " · " + fill(W.night, { n: mark.night });
    else if (mark.hours) s += " · " + W.hours;
    return s;
  }
  function greeting(r, lang) {
    if (!r || !r.theme) return "";
    const G = GREET[lang] || GREET.en;
    if (r.theme === "milestone") { const m = r.milestone || {}; return fill(G[m.kind] != null ? G[m.kind] : GREET.en[m.kind], { n: m.n }); }
    return G[r.theme] != null ? G[r.theme] : (GREET.en[r.theme] || "");
  }
  /** Greeting for a booking right now, honouring the user's switch. */
  function bookingGreeting(cfg, now) {
    if (!cfg || cfg.seasonal === false) return "";
    const ms = cfg.seasonMilestoneToday || null;
    const r = resolve(now || new Date(), { milestone: ms && ms.date === local(now || new Date()).ymd ? ms : null });
    return greeting(r, cfg.lang || "en");
  }

  const api = { resolve, dayMark, markLabel, greeting, bookingGreeting, name, hebrewDay, local, addDays, THEMES: ["newyear", "tubishvat", "purim", "passover", "independence", "shavuot", "summer", "rosh", "sukkot", "rain", "hanukkah", "winter", "milestone"] };
  root.AbSeasons = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
