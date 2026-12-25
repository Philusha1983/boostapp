/*
 * Auto-Book: the after-lesson review (signed 6 Dec 2026; shared with Chrome since 2.0).
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Runs in the phone app's engine page (after phone-engine.js) and in the
 * extension's service worker (importScripts from background.js). The review
 * asks on one device (signed 14 Dec 2026): on by default on the phone, off by
 * default in Chrome (Settings switches it on). About 77 minutes after a booked lesson starts
 * (2 minutes after plans.js saves the final copy of its plan) the phone asks
 * "How did FUNCTIONAL go?". The notification opens a review built from that
 * lesson's own plan (workoutlog.js turns the plan into questions); its
 * buttons are Log now, Later (one more reminder, at 20:00) and I wasn't there.
 *
 * Everything stays on the device, in bsab_workout_log:
 *   { "<date> <time> <className>": {
 *       date, time, className, startAt,
 *       status: "pending" | "partial" | "done" | "absent" | "skipped",
 *       askedAt, remindedAt, savedAt, keyLifts,
 *       items: { "A1": { ex, name, st: "done"|"changed"|"skipped", kg, reps[], cal, holdSec, totalReps, sub, reason } },
 *       parts: { "C": "done"|"partly"|"skipped" },
 *       effort (1-10), hurt: { areas[], level, during } | null, notes } }
 * Nothing is sent anywhere.
 */
(function () {
  "use strict";
  const G = typeof self !== "undefined" ? self : window;
  const H = G.UI_HANDLERS = G.UI_HANDLERS || {};
  const PHONE = G.AB_PLATFORM === "phone";
  const W = G.WorkoutLog, P = G.LessonPlanParser;
  const LOG_KEY = "bsab_workout_log", QUEUE_KEY = "bsab_review_queue";
  const PREFIX = "review:", LATER = "reviewLater:";
  const AFTER_START_MS = 77 * 60e3;          // plans.js final capture runs at +75
  const NIGHT_FROM = 22, NIGHT_TO = 7, MORNING = "08:00", EVENING = "20:00";
  const KEEP_PENDING_DAYS = 3;
  // Weekly repeat reminder (signed 14 Dec 2026): 5 minutes before a booked lesson,
  // while you wait at the studio. On the phone it rides the exact-alarm path ("exact:").
  const REPEAT = PHONE ? "exact:repeat:" : "repeat:", REPEAT_BEFORE_MS = 5 * 60e3;
  // Live lesson card (signed 15 Dec 2026, phone only): Start on the 5-minute
  // reminder, or by itself at the lesson's start when Settings says so.
  const LIVE_AUTO = "exact:liveAuto:";
  const liveOn = (cfg) => PHONE && cfg.liveLesson !== false;

  const WORDS = {
    en: { asPlanned: "Did it as planned", change: "Change something", savedQ: "Saved ✓ How hard was it?", easy: "😌 Easy", solid: "💪 Solid", brutal: "🥵 Brutal", resT: "{n} of {m} lessons logged this month", resLogged: "{cls} logged", bestL: "New best: {name} {w}", levelL: "First time on {c}! Next: {next}", open: "Open", undo: "Undo",
          title: "How did {cls} go?", again: "Still want to log {cls}?", plan: "{day} · {n} key lifts to log · about 30 seconds", plan1: "{day} · 1 key lift to log · about 30 seconds",
          noPlan: "{day} · effort and notes · about 10 seconds", log: "Log now", later: "Later", absent: "I wasn't there", today: "Today {time}", yday: "Yesterday {time}",
          rTitle: "{cls} in 5 min · last time → today", rTitleW: "{cls} in 5 min · Week {n}: {phase}", newEx: "new exercise", moreReps: "same weight, more reps", beat: "beat {n} reps", same: "same", colors: { pink: "pink", blue: "blue", yellow: "yellow", purple: "purple", green: "green", orange: "orange", red: "red", grey: "grey" }, livePart: "{day} · {parts} logged in class · the rest in one tap", liveStart: "▶ Start live lesson", liveRTitle: "{cls} in 5 min", liveRBody: "Start the live card to follow the parts and log each one in a break.", liveAutoBody: "The live card starts by itself at {time}." },
    he: { asPlanned: "עשיתי לפי התוכנית", change: "לשנות משהו", savedQ: "נשמר ✓ כמה היה קשה?", easy: "😌 קל", solid: "💪 טוב", brutal: "🥵 קשוח", resT: "{n} מתוך {m} שיעורים תועדו החודש", resLogged: "{cls} תועד", bestL: "שיא חדש: {name} {w}", levelL: "פעם ראשונה על {c}! הבא: {next}", open: "לפתוח", undo: "לבטל",
          title: "איך היה {cls}?", again: "עדיין רוצה לתעד את {cls}?", plan: "{day} · {n} תרגילי מפתח לתעד · כחצי דקה", plan1: "{day} · תרגיל מפתח אחד לתעד · כחצי דקה",
          noPlan: "{day} · מאמץ והערות · כעשר שניות", log: "לתעד עכשיו", later: "אחר כך", absent: "לא הייתי", today: "היום {time}", yday: "אתמול {time}",
          rTitle: "{cls} בעוד 5 דק׳ · בפעם הקודמת ← היום", rTitleW: "{cls} בעוד 5 דק׳ · שבוע {n}: {phase}", newEx: "תרגיל חדש", moreReps: "אותו משקל, יותר חזרות", beat: "לעבור {n} חזרות", same: "אותו דבר", colors: { pink: "ורוד", blue: "כחול", yellow: "צהוב", purple: "סגול", green: "ירוק", orange: "כתום", red: "אדום", grey: "אפור" }, livePart: "{day} · {parts} תועדו בשיעור · השאר בנגיעה אחת", liveStart: "▶ להתחיל שיעור חי", liveRTitle: "{cls} בעוד 5 דק׳", liveRBody: "הכרטיס החי מראה את חלקי השיעור ומאפשר לתעד כל חלק בהפסקה.", liveAutoBody: "הכרטיס החי יתחיל לבד ב-{time}." },
    uk: { asPlanned: "Зробив за планом", change: "Щось змінити", savedQ: "Збережено ✓ Наскільки було важко?", easy: "😌 Легко", solid: "💪 Добре", brutal: "🥵 Жорстко", resT: "{n} з {m} занять записано цього місяця", resLogged: "{cls} записано", bestL: "Новий рекорд: {name} {w}", levelL: "Уперше {c}! Далі: {next}", open: "Відкрити", undo: "Скасувати",
          title: "Як пройшло {cls}?", again: "Ще хочете записати {cls}?", plan: "{day} · {n} ключових вправ · близько 30 секунд", plan1: "{day} · 1 ключова вправа · близько 30 секунд",
          noPlan: "{day} · зусилля й нотатки · близько 10 секунд", log: "Записати", later: "Пізніше", absent: "Мене не було", today: "Сьогодні {time}", yday: "Учора {time}",
          rTitle: "{cls} за 5 хв · минулого разу → сьогодні", rTitleW: "{cls} за 5 хв · тиждень {n}: {phase}", newEx: "нова вправа", moreReps: "та сама вага, більше повторів", beat: "побити {n} повт.", same: "так само", colors: { pink: "рожева", blue: "синя", yellow: "жовта", purple: "фіолетова", green: "зелена", orange: "помаранчева", red: "червона", grey: "сіра" }, livePart: "{day} · {parts} записано на занятті · решта одним дотиком", liveStart: "▶ Почати живе заняття", liveRTitle: "{cls} за 5 хв", liveRBody: "Жива картка показує частини заняття, і кожну можна записати на перерві.", liveAutoBody: "Жива картка почнеться сама о {time}." },
    ru: { asPlanned: "Сделал по плану", change: "Что-то изменить", savedQ: "Сохранено ✓ Насколько было тяжело?", easy: "😌 Легко", solid: "💪 Нормально", brutal: "🥵 Жёстко", resT: "{n} из {m} занятий записано в этом месяце", resLogged: "{cls} записано", bestL: "Новый рекорд: {name} {w}", levelL: "Впервые {c}! Дальше: {next}", open: "Открыть", undo: "Отменить",
          title: "Как прошло {cls}?", again: "Ещё хотите записать {cls}?", plan: "{day} · {n} ключевых упражнений · около 30 секунд", plan1: "{day} · 1 ключевое упражнение · около 30 секунд",
          noPlan: "{day} · усилие и заметки · около 10 секунд", log: "Записать", later: "Позже", absent: "Меня не было", today: "Сегодня {time}", yday: "Вчера {time}",
          rTitle: "{cls} через 5 мин · в прошлый раз → сегодня", rTitleW: "{cls} через 5 мин · неделя {n}: {phase}", newEx: "новое упражнение", moreReps: "тот же вес, больше повторов", beat: "побить {n} повт.", same: "так же", colors: { pink: "розовая", blue: "синяя", yellow: "жёлтая", purple: "фиолетовая", green: "зелёная", orange: "оранжевая", red: "красная", grey: "серая" }, livePart: "{day} · {parts} записано на занятии · остальное одним касанием", liveStart: "▶ Начать живое занятие", liveRTitle: "{cls} через 5 мин", liveRBody: "Живая карточка показывает части занятия, и каждую можно записать в перерыве.", liveAutoBody: "Живая карточка начнётся сама в {time}." },
    ar: { asPlanned: "نفّذت حسب الخطة", change: "تغيير شيء", savedQ: "تم الحفظ ✓ ما مدى الصعوبة؟", easy: "😌 سهل", solid: "💪 جيد", brutal: "🥵 قاسٍ", resT: "سُجّل {n} من {m} دروس هذا الشهر", resLogged: "تم تسجيل {cls}", bestL: "رقم جديد: {name} {w}", levelL: "أول مرة على {c}! التالي: {next}", open: "فتح", undo: "تراجع",
          title: "كيف كان {cls}؟", again: "هل ما زلت تريد تسجيل {cls}؟", plan: "{day} · {n} تمارين أساسية للتسجيل · نحو 30 ثانية", plan1: "{day} · تمرين أساسي واحد للتسجيل · نحو 30 ثانية",
          noPlan: "{day} · الجهد والملاحظات · نحو 10 ثوانٍ", log: "سجّل الآن", later: "لاحقًا", absent: "لم أحضر", today: "اليوم {time}", yday: "أمس {time}",
          rTitle: "{cls} بعد 5 دقائق · المرة الماضية ← اليوم", rTitleW: "{cls} بعد 5 دقائق · الأسبوع {n}: {phase}", newEx: "تمرين جديد", moreReps: "نفس الوزن، تكرارات أكثر", beat: "تجاوز {n} تكرارات", same: "نفسه", colors: { pink: "وردي", blue: "أزرق", yellow: "أصفر", purple: "بنفسجي", green: "أخضر", orange: "برتقالي", red: "أحمر", grey: "رمادي" }, livePart: "{day} · {parts} سُجّلت في الدرس · الباقي بلمسة واحدة", liveStart: "▶ ابدأ الدرس المباشر", liveRTitle: "{cls} بعد 5 دقائق", liveRBody: "البطاقة المباشرة تعرض أجزاء الدرس ويمكنك تسجيل كل جزء في الاستراحة.", liveAutoBody: "ستبدأ البطاقة المباشرة وحدها في {time}." }
  };
  const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => p[k] != null ? p[k] : m);

  const studioHour = (ms) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jerusalem", hour: "2-digit", hourCycle: "h23" }).format(ms));
  const keyOf = (q) => lpKey(q.date, q.time, q.className);

  async function getLog() { return (await chrome.storage.local.get(LOG_KEY))[LOG_KEY] || {}; }
  async function putEntry(key, patch) {
    const log = await getLog();
    log[key] = Object.assign({}, log[key] || {}, patch);
    await chrome.storage.local.set({ [LOG_KEY]: log });
    return log[key];
  }
  // Ask on one device: the phone asks unless switched off, Chrome only if switched on.
  const enabled = async () => { const v = (await getConfig()).workoutReview; return PHONE ? v !== false : v === true; };

  // ---- notifications: the phone app's own (buttons handled in Kotlin), or Chrome's ----
  const NOTE = G.AB_REVIEW_NOTIFY || {
    // Chrome shows at most two buttons; a click on the body opens the review.
    maxButtons: 2,
    show(id, title, body, key, actions) {
      const btns = actions.slice(0, 2);
      const opts = { type: "basic", iconUrl: "icons/icon128.png", title, message: body, priority: 2,
        buttons: btns.map(a => ({ title: a.label })) };
      chrome.storage.session.set({ ["rvnote:" + id]: { key, actions: btns.map(a => a.id) } }).catch(() => {});
      chrome.notifications.clear(id, () => chrome.notifications.create(id, opts));
    },
    clear(id) { try { chrome.notifications.clear(id); } catch (e) {} }
  };
  if (!G.AB_REVIEW_NOTIFY && chrome.notifications && chrome.notifications.onButtonClicked) {
    const openReview = (key) => chrome.tabs.create({ url: chrome.runtime.getURL("ui/index.html?full=1&review=" + encodeURIComponent(key)) });
    const act = async (id, idx) => {
      const o = await chrome.storage.session.get("rvnote:" + id), n = o["rvnote:" + id];
      if (!n) return;
      const a = idx < 0 ? "log" : (n.actions[idx] || "log");
      if (a === "log" || a === "sheet" || a === "open") { openReview(n.key); NOTE.clear(id); }
      else await H.workoutAction({ key: n.key, action: a });
    };
    chrome.notifications.onButtonClicked.addListener((id, idx) => { if (id.startsWith(PREFIX)) act(id, idx); });
    chrome.notifications.onClicked.addListener((id) => { if (id.startsWith(PREFIX)) act(id, -1); });
  }
  const MAX_BTN = NOTE.maxButtons || 3;

  // ---- 1. one alarm per booked lesson ------------------------------------------------
  // Booked = in BoostApp's registrations (synced hourly and after every booking).
  // A future lesson that leaves the list was cancelled: its alarm goes too.
  async function armReviews() {
    try {
      const o = await chrome.storage.local.get(["bsab_registrations", QUEUE_KEY]);
      const regs = o.bsab_registrations || {}, items = regs.items || [], queue = o[QUEUE_KEY] || {};
      const now = Date.now(), on = await enabled();
      const all = await chrome.alarms.getAll();
      const have = new Set(all.filter(a => a.name.startsWith(PREFIX)).map(a => a.name));
      const haveRep = new Set(all.filter(a => a.name.startsWith(REPEAT)).map(a => a.name));
      const cfg0 = await getConfig();
      const rep = on && (cfg0.repeatReminder !== false || liveOn(cfg0));
      const auto = on && liveOn(cfg0) && cfg0.liveAuto === true;
      const haveAuto = new Set(all.filter(a => a.name.startsWith(LIVE_AUTO)).map(a => a.name));
      const booked = new Set();
      if (on) items.forEach(r => {
        if (!r.startAt || !r.time || !r.className) return;
        const when = r.startAt + AFTER_START_MS;
        if (when < now - 6 * 3600e3) return;
        booked.add(String(r.startAt));
        queue[r.startAt] = { date: lpStudioDate(r.startAt), time: String(r.time).slice(0, 5), className: r.className, startAt: r.startAt };
        if (when > now && !have.has(PREFIX + r.startAt)) chrome.alarms.create(PREFIX + r.startAt, { when });
        const before = r.startAt - REPEAT_BEFORE_MS;
        if (rep && before > now && !haveRep.has(REPEAT + r.startAt) && lpIsStudioClass(r.className)) chrome.alarms.create(REPEAT + r.startAt, { when: before });
        if (auto && r.startAt > now && !haveAuto.has(LIVE_AUTO + r.startAt) && lpIsStudioClass(r.className)) chrome.alarms.create(LIVE_AUTO + r.startAt, { when: r.startAt });
      });
      // A cancelled lesson (or the switch turned off) takes its reminder with it.
      for (const name of haveRep) if (!rep || !booked.has(name.slice(REPEAT.length))) await chrome.alarms.clear(name);
      for (const name of haveAuto) if (!auto || !booked.has(name.slice(LIVE_AUTO.length))) await chrome.alarms.clear(name);
      for (const s of Object.keys(queue)) {
        const startAt = Number(s), synced = regs.syncedAt || 0;
        const cancelled = !booked.has(s) && synced > 0 && synced < startAt;   // list fetched before the lesson, lesson not on it
        if (!on || cancelled || startAt + KEEP_PENDING_DAYS * 864e5 < now) {
          delete queue[s];
          if (have.has(PREFIX + s)) await chrome.alarms.clear(PREFIX + s);
        }
      }
      await chrome.storage.local.set({ [QUEUE_KEY]: queue });
    } catch (e) { console.log("[Auto-Book] armReviews failed:", String(e && e.message || e)); }
  }

  // ---- 2. the lesson's plan, as questions ------------------------------------------
  async function planFor(q) {
    const o = await chrome.storage.local.get([LP_KEY, DP_KEY]);
    let e = lpPick(o[LP_KEY] || {}, q.date, q.time, q.className);
    if ((!e || !e.text || !e.final) && lpIsStudioClass(q.className) && Date.now() > q.startAt + 65 * 60e3) {
      try { e = await capturePlan({ date: q.date, time: q.time, className: q.className, startAt: q.startAt }, "final"); } catch (x) {}
    }
    if (e && e.text && e.dateMatches !== false) return { text: e.text, links: e.links || [] };
    const type = lpDayType(q.className), d = type && lpDayPlan(o[DP_KEY] || {}, q.date, type);
    return d && d.text ? { text: d.text, links: d.links || [] } : { text: null, links: [] };
  }
  function keyLiftsOf(plan) {
    try { return plan.text ? W.buildReview(P.parsePlan(plan.text, { date: null }), plan.links).keyLifts : 0; } catch (e) { return 0; }
  }

  // ---- 3. the notification ---------------------------------------------------------
  async function ask(q, again, reshow) {
    const key = keyOf(q), log = await getLog(), cur = log[key];
    // Logged, partly logged or "wasn't there". Parts logged on the live card still get asked about the rest.
    if (cur && cur.status && cur.status !== "pending" && !(cur.live && cur.status === "partial")) return;
    const cfg = await getConfig(), w = WORDS[cfg.lang] || WORDS.en;
    const plan = await planFor(q), n = keyLiftsOf(plan);
    const today = lpStudioDate(Date.now()) === q.date;
    const day = fill(today ? w.today : w.yday, { time: q.time });
    const liveDone = cur && cur.live && cur.parts ? Object.keys(cur.parts).filter(k => cur.parts[k] === "done" && cur.liveParts && cur.liveParts[k]) : [];
    const body = liveDone.length ? fill(w.livePart || "{day} · {parts} logged in class · the rest in one tap", { day, parts: liveDone.join(", ") })
      : fill(n === 1 ? w.plan1 : n ? w.plan : w.noPlan, { day, n });
    if (!reshow) await putEntry(key, Object.assign({ date: q.date, time: q.time, className: q.className, startAt: q.startAt, status: cur && cur.status === "partial" ? "partial" : "pending", keyLifts: n },
      again ? { remindedAt: Date.now() } : { askedAt: Date.now() }));
    // Quick log (signed 15 Dec 2026): one tap saves the lesson as planned; the
    // notification itself asks the next question. The body opens the small sheet.
    const actions = [{ id: "asPlanned", label: w.asPlanned }, { id: "sheet", label: w.change }, again ? { id: "absent", label: w.absent } : { id: "later", label: w.later }];
    const title = fill(again ? w.again : w.title, { cls: q.className });
    NOTE.show(PREFIX + q.startAt, title, body, key, actions);
    console.log("[Auto-Book] review asked", key, again ? "(reminder)" : "", n + " key lifts");
  }

  // Never at night: a lesson that ends late is asked about at 08:00.
  function quietUntil(ms) {
    const hr = studioHour(ms);
    if (hr >= NIGHT_FROM || hr < NIGHT_TO) {
      const ds = lpStudioDate(hr >= NIGHT_FROM ? ms + 12 * 3600e3 : ms);
      return studioTimeMs(ds, MORNING);
    }
    return null;
  }

  chrome.alarms.onAlarm.addListener(async (a) => {
    if (!a || !a.name) return;
    if (a.name === "poll") { await armReviews(); return; }
    if (a.name.startsWith(REPEAT)) { await remindRepeat(a.name.slice(REPEAT.length)); return; }
    if (a.name.startsWith(LIVE_AUTO)) { if (H.liveAction && (await enabled())) await H.liveAction({ action: "liveStart", startAt: Number(a.name.slice(LIVE_AUTO.length)), auto: true }); return; }
    const later = a.name.startsWith(LATER);
    if (!later && !a.name.startsWith(PREFIX)) return;
    if (!(await enabled())) return;
    const s = a.name.slice(later ? LATER.length : PREFIX.length);
    const q = ((await chrome.storage.local.get(QUEUE_KEY))[QUEUE_KEY] || {})[s];
    if (!q) return;
    const quiet = quietUntil(Date.now());
    if (quiet) { chrome.alarms.create(a.name, { when: quiet }); return; }
    await ask(q, later);
  });

  // Notification buttons (Kotlin ReviewActionReceiver) and the review screen.
  H.workoutAction = async (msg) => {
    if (String(msg.action || "").startsWith("live") && H.liveAction) return H.liveAction(msg);
    const key = String(msg.key || ""), log = await getLog(), e = log[key];
    if (!e) return { ok: false };
    const qa = String(msg.action || "");
    if (qa === "asPlanned") {
      // Already logged (the full review, or the other device): keep those answers.
      if (e.status === "done" || (e.status === "partial" && !e.live)) { await noteResult(e); return { ok: true, entry: e }; }
      const r = await quickSave(key, {});
      if (r.ok) await (MAX_BTN >= 3 ? noteEffort(r.entry) : noteResult(r.entry));
      return r;
    }
    if (qa.startsWith("effort:")) {
      const n = Math.max(1, Math.min(10, Number(qa.slice(7)) || 0));
      const en = await putEntry(key, { effort: n });
      await noteResult(en);
      return { ok: true };
    }
    if (qa === "undoQuick") {
      const r = await quickUndo(key);
      if (r.ok && r.entry.status === "pending") await ask(r.entry, false, true);
      return r;
    }
    NOTE.clear(PREFIX + e.startAt);
    // "Wasn't there" and "Skip this lesson" (the My lessons card) close the review;
    // prevStatus lets the card's Undo put it back.
    if (msg.action === "absent" || msg.action === "skip") {
      await chrome.alarms.clear(LATER + e.startAt);
      await putEntry(key, { status: msg.action === "skip" ? "skipped" : "absent", prevStatus: e.status === "partial" ? "partial" : "pending", savedAt: Date.now(), laterAt: null });
      return { ok: true };
    }
    if (msg.action === "undo") {
      await chrome.alarms.clear(LATER + e.startAt);
      const back = e.status === "skipped" || e.status === "absent" ? (e.prevStatus || "pending") : e.status;
      await putEntry(key, { status: back, laterAt: null });
      return { ok: true };
    }
    if (msg.action === "later") {
      const now = Date.now();
      let when = Math.max(studioTimeMs(lpStudioDate(now), EVENING), now + 60 * 60e3);
      const quiet = quietUntil(when); if (quiet) when = quiet;
      chrome.alarms.create(LATER + e.startAt, { when });
      await putEntry(key, { laterAt: when });
      return { ok: true, at: when };
    }
    return { ok: false };
  };

  // Reviews still waiting for an answer (newest first): the Lessons tab shows them.
  const isoDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
  H.workoutPending = async () => {
    const log = await getLog(), now = Date.now();
    return Object.entries(log)
      .filter(([, e]) => (e.status === "pending" || e.status === "partial") && e.startAt && now - e.startAt < KEEP_PENDING_DAYS * 864e5)
      // "Remind me later" hides the card until the reminder comes.
      .filter(([, e]) => !(e.laterAt && e.laterAt > now))
      // Parts logged on the live card: the banner waits for the after-lesson question.
      .filter(([, e]) => !(e.live && e.startAt && now < e.startAt + AFTER_START_MS))
      // BoostApp's booked list keeps the date as display text ("Mon 07/12 20:00"),
      // which older queue entries copied: the banner then read "undefined NaN/0".
      // The start time always has the real day.
      .map(([key, e]) => ({ key, date: isoDay(e.date) ? e.date : lpStudioDate(e.startAt), time: e.time || "", className: e.className || "", status: e.status, keyLifts: e.keyLifts || 0 }))
      .sort((x, y) => y.date.localeCompare(x.date) || y.time.localeCompare(x.time));
  };
  // One review: the saved answers, the plan (text + video links) and the rest of the log (for "Last time").
  H.workoutGet = async (msg) => {
    const key = String(msg.key || ""), log = await getLog(), e = log[key];
    if (!e) return { ok: false };
    if (!isoDay(e.date) && e.startAt) e.date = lpStudioDate(e.startAt);
    const plan = await planFor(e);
    const cfg = await getConfig();
    const others = {};
    Object.keys(log).forEach(k => { if (k !== key && log[k].items && log[k].date <= e.date) others[k] = log[k]; });
    // Today's targets (weekly repeat): the review starts from them, so "as planned" is one tap.
    let targets = {};
    try {
      const pv = await preview({ date: e.date, time: e.time, className: e.className, startAt: e.startAt }, { log: await fillWeeks(log) });
      (pv.lifts || []).forEach(l => { targets[l.key] = { to: l.to, from: l.from, dir: l.dir, cue: l.cue, why: l.why, refWeek: l.refWeek }; });
    } catch (x) {}
    return { ok: true, key, entry: e, plan, log: others, steps: cfg.workoutSteps || null, targets, kbColors: cfg.kbColors !== false };
  };
  // Save (partly or done). Answers are merged into the entry; status says which.
  H.workoutSave = async (msg) => {
    const key = String(msg.key || ""), log = await getLog();
    if (!log[key]) return { ok: false };
    const d = msg.data || {}, patch = { savedAt: Date.now(), status: msg.final ? "done" : "partial" };
    ["items", "parts", "effort", "hurt", "notes"].forEach(f => { if (f in d) patch[f] = d[f]; });
    const e = await putEntry(key, patch);
    NOTE.clear(PREFIX + e.startAt);
    await chrome.alarms.clear(LATER + e.startAt);
    return { ok: true, entry: e };
  };

  // A finished lesson you want to log yourself (Lesson info › Log workout):
  // works on either device, whether or not this one asks after lessons.
  H.workoutStart = async (msg) => {
    const startAt = Number(msg.startAt) || 0, time = String(msg.time || "").slice(0, 5), className = String(msg.className || "");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(msg.date || "") ? msg.date : (startAt ? lpStudioDate(startAt) : "");
    if (!date || !time || !className) return { ok: false };
    const key = lpKey(date, time, className), log = await getLog();
    if (!log[key]) {
      const n = keyLiftsOf(await planFor({ date, time, className, startAt: startAt || studioTimeMs(date, time) }));
      await putEntry(key, { date, time, className, startAt: startAt || studioTimeMs(date, time), status: "pending", keyLifts: n, askedAt: Date.now(), self: true });
    }
    return { ok: true, key };
  };


  // ---- 3b. quick log (signed 15 Dec 2026) -------------------------------------------
  // "Did it as planned" from the notification, or the small sheet over any app:
  // the same answers the full review would start from (today's target, else last
  // time's weight; planned reps; other parts done), saved in one go.
  const EFFORT = { easy: 4, solid: 7, brutal: 9 };
  async function planned(e, log) {
    const plan = await planFor(e), cfg = await getConfig();
    let review = null;
    try { if (plan.text) review = W.buildReview(P.parsePlan(plan.text, { date: e.date }), plan.links || [], cfg.workoutSteps || undefined); } catch (x) {}
    const targets = {};
    try { const pv = await preview(e, { log }); (pv.lifts || []).forEach(l => { if (l.to != null) targets[l.key] = l.to; }); } catch (x) {}
    const items = {}, parts = {}, lifts = [];
    if (review) review.parts.forEach(p => {
      if (!p.keyPart) { if (!p.stretch) parts[p.key] = "done"; return; }
      p.items.forEach(q => {
        const hist = histFor(log, q.ex, e);
        const lastKg = hist.filter(x => x.kg != null).pop(), lastReps = hist.filter(x => x.reps && x.reps.length).pop();
        const kg = q.kg ? (targets[q.key] != null ? targets[q.key] : lastKg ? lastKg.kg : null) : undefined;
        items[q.key] = { ex: q.ex, name: q.name, st: "done", kg,
          planned: q.reps ? q.reps.slice() : undefined,
          reps: q.reps ? (q.kind === "max" && lastReps ? q.reps.map((v, i) => lastReps.reps[i] != null ? lastReps.reps[i] : v) : q.reps.slice()) : undefined,
          cal: q.cal, holdSec: q.holdSec, totalReps: q.totalReps };
        const prev = hist.filter(x => x.kg != null).map(x => x.kg);
        lifts.push({ key: q.key, part: p.key, name: q.name, ex: q.ex, equipment: q.equipment || null, kind: q.kind,
          unit: q.kg ? q.kg.unit : null, step: q.kg ? q.kg.step : null, optional: !!(q.kg && q.kg.optional), target: kg != null ? kg : null,
          prevBest: prev.length ? Math.max.apply(null, prev) : null });
      });
    });
    const labels = {}; if (review) review.parts.forEach(p => { labels[p.key] = p.label || ""; });
    return { items, parts, lifts, labels, hasPlan: !!review };
  }
  // Month count, new bests and kettlebell colour level-ups for a saved lesson.
  async function quickSum(key, lifts) {
    const log = await getLog(), e = log[key], cfg = await getConfig(), now = Date.now();
    const month = String(e.date).slice(0, 7);
    const inMonth = Object.values(log).filter(x => x && x.date && String(x.date).slice(0, 7) === month && x.status !== "absent" && x.status !== "skipped" && (x.startAt || 0) <= now);
    const logged = inMonth.filter(x => x.status === "done" || x.status === "partial").length;
    const bests = [];
    (lifts || []).forEach(l => {
      const it = e.items && e.items[l.key];
      if (!it || it.kg == null || l.prevBest == null || !(it.kg > l.prevBest + 1e-9)) return;
      const bell = l.equipment === "kettlebell" && cfg.kbColors !== false;
      const c = bell ? W.kbColor(it.kg) : null, nx = bell ? W.nextBell(it.kg, 1) : null;
      bests.push({ key: l.key, name: l.name, kg: it.kg, eq: l.equipment, color: c, next: nx, nextColor: nx != null ? W.kbColor(nx) : null });
    });
    return { logged, of: Math.max(logged, inMonth.length), bests };
  }
  // 0 added kg on a pull-up is a bodyweight pull-up: no weight logged.
  const overKg = (l, v) => { const n = Math.max(0, Number(v)); return l && l.optional && !n ? null : n; };
  async function quickSave(key, opts) {
    const log = await fillWeeks(await getLog()), e = log[key];
    if (!e) return { ok: false };
    if (!isoDay(e.date) && e.startAt) e.date = lpStudioDate(e.startAt);
    const pl = await planned(e, log);
    // Parts logged during the lesson (live card) keep their answers.
    const items = e.live && e.items ? Object.assign(pl.items, e.items) : pl.items, kg = (opts && opts.kg) || {};
    Object.keys(kg).forEach(k => { if (items[k] && kg[k] != null && isFinite(kg[k])) items[k].kg = overKg(pl.lifts.find(l => l.key === k), kg[k]); });
    const patch = { status: "done", savedAt: Date.now(), quick: true, laterAt: null,
      quickPrev: { status: e.status || "pending", items: e.items || null, parts: e.parts || null, effort: e.effort || null },
      items, parts: Object.assign({}, pl.parts, e.parts || {}) };
    if (opts && opts.effort) patch.effort = opts.effort;
    await putEntry(key, patch);
    await chrome.alarms.clear(LATER + e.startAt);
    const sum = await quickSum(key, pl.lifts);
    const en = await putEntry(key, { quickSum: sum });
    return { ok: true, entry: en, summary: sum };
  }
  async function quickUndo(key) {
    const log = await getLog(), e = log[key];
    if (!e || !e.quickPrev) return { ok: false };
    const p = e.quickPrev;
    log[key] = Object.assign({}, e, { status: p.status, items: p.items || undefined, parts: p.parts || undefined, effort: p.effort || undefined, quick: undefined, quickPrev: undefined, quickSum: undefined, savedAt: undefined });
    Object.keys(log[key]).forEach(k => { if (log[key][k] === undefined) delete log[key][k]; });
    await chrome.storage.local.set({ [LOG_KEY]: log });
    return { ok: true, entry: log[key] };
  }
  const kgText = (b, w) => b.color ? (w.colors[b.color] || b.color) + " " + fmtKg(b.kg) : fmtKg(b.kg) + " kg";
  async function noteEffort(e) {
    const w = WORDS[(await getConfig()).lang] || WORDS.en;
    const today = lpStudioDate(Date.now()) === e.date;
    NOTE.show(PREFIX + e.startAt, w.savedQ, e.className + " · " + fill(today ? w.today : w.yday, { time: e.time }), keyOf(e),
      [{ id: "effort:" + EFFORT.easy, label: w.easy }, { id: "effort:" + EFFORT.solid, label: w.solid }, { id: "effort:" + EFFORT.brutal, label: w.brutal }]);
  }
  async function noteResult(e) {
    const w = WORDS[(await getConfig()).lang] || WORDS.en, s = e.quickSum || { logged: 1, of: 1, bests: [] };
    const lines = (s.bests || []).map(b => {
      const name = b.name.length > 26 ? b.name.split(/\s+/).slice(-3).join(" ") : b.name;
      let t = fill(w.bestL, { name, w: kgText(b, w) });
      if (b.color && b.nextColor) t += "\n" + fill(w.levelL, { c: w.colors[b.color] || b.color, next: (w.colors[b.nextColor] || b.nextColor) + " " + fmtKg(b.next) });
      return t;
    });
    NOTE.show(PREFIX + e.startAt, fill(w.resT, { n: s.logged, m: s.of }), lines.length ? lines.join("\n") : fill(w.resLogged, { cls: e.className }), keyOf(e),
      [{ id: "open", label: w.open }, { id: "undoQuick", label: w.undo }]);
  }
  // The sheet over any app (phone) asks for this.
  H.workoutQuickGet = async (msg) => {
    const key = String(msg.key || "");
    // The live card's Change, before anything of this lesson is logged.
    const lq = msg.part && G.AB_LIVE_LESSON && G.AB_LIVE_LESSON(key);
    if (lq && !(await getLog())[key]) await putEntry(key, { date: lq.date, time: lq.time, className: lq.className, startAt: lq.startAt, status: "pending", live: true });
    const log = await fillWeeks(await getLog()), e = log[key];
    if (!e) return { ok: false };
    if (!isoDay(e.date) && e.startAt) e.date = lpStudioDate(e.startAt);
    const cfg = await getConfig(), pl = await planned(e, log);
    const part = msg.part ? String(msg.part) : null;
    const lifts = pl.lifts.filter(l => !part || l.part === part).map(l => Object.assign({}, l, { kg: e.items && e.items[l.key] && e.items[l.key].kg != null ? e.items[l.key].kg : l.target }));
    return { ok: true, key, part, live: !!e.live, partLabel: part && pl.labels ? pl.labels[part] || "" : "", date: e.date, time: e.time, className: e.className, status: e.status, effort: e.effort || null,
      hasPlan: pl.hasPlan, lifts, summary: e.quickSum || null, lang: cfg.lang || "en", theme: cfg.theme || "system", kbColors: cfg.kbColors !== false, efforts: EFFORT };
  };
  H.workoutQuickSave = async (msg) => {
    const key = String(msg.key || "");
    const effort = Number(msg.effort) || null;
    const r = await quickSave(key, { kg: msg.kg || {}, effort: effort ? Math.max(1, Math.min(10, effort)) : null });
    if (r.ok) NOTE.clear(PREFIX + r.entry.startAt);
    return r;
  };
  H.workoutQuickUndo = async (msg) => quickUndo(String(msg.key || ""));

  // ---- 3c. one part, logged during the lesson (live card, signed 15 Dec 2026) -------------
  // "✓ A as planned" or the sheet's Save: that part's lifts at today's targets
  // (or the changed weights), merged into the lesson's log as "partial". The
  // after-lesson question then only needs the rest.
  async function partSave(q, part, kgOver) {
    const key = keyOf(q);
    let log = await getLog();
    if (!log[key]) await putEntry(key, { date: q.date, time: q.time, className: q.className, startAt: q.startAt, status: "pending", askedAt: null });
    log = await fillWeeks(await getLog());
    const e = log[key], pl = await planned(e, log);
    const items = Object.assign({}, e.items || {}), kg = kgOver || {};
    pl.lifts.filter(l => l.part === part).forEach(l => {
      const it = Object.assign({}, pl.items[l.key]);
      if (kg[l.key] != null && isFinite(kg[l.key])) { it.kg = overKg(l, kg[l.key]); it.st = "changed"; }
      items[l.key] = it;
    });
    const parts = Object.assign({}, e.parts || {}, { [part]: "done" });
    const liveParts = Object.assign({}, e.liveParts || {}, { [part]: Object.keys(kg).length ? "changed" : "planned" });
    const en = await putEntry(key, { items, parts, liveParts, live: true, status: e.status === "done" ? "done" : "partial", savedAt: Date.now() });
    return { ok: true, entry: en, parts: Object.keys(liveParts) };
  }
  H.workoutPartSave = async (msg) => {
    const q = G.AB_LIVE_LESSON && G.AB_LIVE_LESSON(String(msg.key || ""));
    if (!q) return { ok: false };
    const r = await partSave(q, String(msg.part || ""), msg.kg || {});
    if (r.ok && H.liveAfterSave) await H.liveAfterSave(String(msg.part || ""));
    return r;
  };
  // The live card (phone, live-engine.js) builds on these.
  G.AB_REVIEW = { planFor, planned, keyOf, getLog, putEntry, partSave, preview, fillWeeks, words: (lang) => WORDS[lang] || WORDS.en };

  // ---- 4. weekly repeat: last time → today, per lift (signed 14 Dec 2026) -----------------
  // Each logged lesson gets its plan's week number once, so "Week 1's KBs" can find Week 1.
  async function fillWeeks(log) {
    const miss = Object.keys(log).filter(k => log[k] && log[k].items && log[k].week === undefined);
    if (!miss.length) return log;
    const o = await chrome.storage.local.get([LP_KEY, DP_KEY]);
    for (const k of miss) {
      const e = log[k];
      let text = null;
      const lp = lpPick(o[LP_KEY] || {}, e.date, e.time, e.className);
      if (lp && lp.text && lp.dateMatches !== false) text = lp.text;
      else { const type = lpDayType(e.className), d = type && lpDayPlan(o[DP_KEY] || {}, e.date, type); text = d && d.text || null; }
      let hd = {};
      try { hd = text ? (P.parsePlan(text, { date: e.date }).header || {}) : {}; } catch (x) {}
      e.week = hd.weekNumber || null; e.phase = hd.phase || null;
    }
    await chrome.storage.local.set({ [LOG_KEY]: log });
    return log;
  }
  // This exercise's earlier logs, oldest first.
  function histFor(log, ex, cur) {
    const before = (x) => x.date < cur.date || (x.date === cur.date && String(x.time) < String(cur.time));
    const out = [];
    Object.values(log).filter(x => x && x.items && x.date && before(x) && x.status !== "absent" && x.status !== "skipped")
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .forEach(x => Object.values(x.items).forEach(it => {
        if (!it || it.ex !== ex) return;
        out.push({ date: x.date, time: x.time, className: x.className, week: x.week || null, kg: it.kg != null ? it.kg : null, reps: it.reps || null,
          planned: it.planned || null, st: it.st, sub: it.sub || null, effort: x.effort || null, hurt: x.hurt || null });
      }));
    return out;
  }
  async function preview(q, opts) {
    opts = opts || {};
    let plan = await planFor(q);
    if (!plan.text && H.lessonPlan && Date.now() < q.startAt + 2 * 3600e3) {
      try { const r = await H.lessonPlan({ date: q.date, time: q.time, className: q.className }); if (r && r.text && (!r.headerDate || r.headerDate === q.date)) plan = { text: r.text, links: [] }; } catch (x) {}
    }
    const cfg = await getConfig();
    const base = { ok: true, key: keyOf(q), date: q.date, time: q.time, className: q.className, startAt: q.startAt, kbColors: cfg.kbColors !== false };
    if (!plan.text) return Object.assign(base, { hasPlan: false, lifts: [] });
    let review;
    try { review = W.buildReview(P.parsePlan(plan.text, { date: q.date }), plan.links, cfg.workoutSteps || undefined); }
    catch (x) { return Object.assign(base, { hasPlan: false, lifts: [] }); }
    const log = opts.log || await fillWeeks(await getLog());
    const deload = /deload/i.test(review.phase || "");
    const lifts = [];
    review.parts.filter(p => p.keyPart).forEach(p => p.items.forEach(it => {
      if (!it.kg && !it.reps && it.kind !== "max") return;
      const hist = histFor(log, it.ex, q), cue = W.cueOf(it, review);
      const s = W.suggest(it, cue, hist, { steps: cfg.workoutSteps || undefined, partLabel: p.label, deload, week: review.week });
      const best = hist.reduce((m, h) => Math.max(m, ...(h.reps || []).filter(v => v != null), 0), 0) || null;
      lifts.push({ key: it.key, part: p.label, partKey: p.key, name: it.name, ex: it.ex, kind: it.kind, equipment: it.equipment,
        unit: it.kg ? it.kg.unit : null, step: it.kg ? it.kg.step : null, presc: it.presc, reps: it.reps || null,
        cue: cue ? (cue.text || null) : null, mark: cue ? (cue.mark || null) : null, cueDir: cue ? cue.dir : null,
        dir: s.dir, from: s.from, to: s.to, why: s.why, refWeek: s.refWeek || null, refDate: s.refDate, was: s.was || null, best,
        hist: hist.slice(-6).map(h => ({ date: h.date, week: h.week, kg: h.kg, reps: h.reps, st: h.st, sub: h.sub })) });
    }));
    return Object.assign(base, { hasPlan: true, week: review.week, phase: review.phase, prose: review.prose, lifts,
      repeats: lifts.filter(l => l.hist.length).length });
  }
  // History › Workouts: every logged lesson (no 7-day limit), oldest first, with its plan's week.
  H.workoutHistory = async () => {
    const log = await fillWeeks(await getLog()), cfg = await getConfig();
    const list = Object.entries(log).filter(([, e]) => e && e.date && (e.items || e.effort || e.notes || e.hurt) && e.status !== "absent" && e.status !== "skipped")
      .map(([key, e]) => ({ key, date: e.date, time: e.time || "", className: e.className || "", status: e.status, week: e.week || null, phase: e.phase || null,
        items: e.items || {}, parts: e.parts || {}, effort: e.effort || null, hurt: e.hurt || null, notes: e.notes || "" }))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return { ok: true, list, kbColors: cfg.kbColors !== false };
  };
  H.workoutPreview = async (msg) => {
    const startAt = Number(msg.startAt) || 0, time = String(msg.time || "").slice(0, 5), className = String(msg.className || "");
    const date = /^\d{4}-\d{2}-\d{2}$/.test(msg.date || "") ? msg.date : (startAt ? lpStudioDate(startAt) : "");
    if (!date || !time || !className) return { ok: false };
    return preview({ date, time, className, startAt: startAt || studioTimeMs(date, time) });
  };

  const fmtKg = (v) => (Math.round(v * 100) / 100).toString();
  function liftLine(l, w, colors) {
    const name = l.name.length > 26 ? l.name.split(/\s+/).slice(-3).join(" ") : l.name;
    const kg = (v) => {
      const c = colors && l.equipment === "kettlebell" && W.kbColor(v);
      return c ? (w.colors[c] || c) + " " + fmtKg(v) : fmtKg(v) + " kg";
    };
    if (l.dir === "swap") return name + ": " + w.newEx;
    if (l.from == null) return l.kind === "max" && l.best ? name + ": " + fill(w.beat, { n: l.best }) : null;
    if (l.dir === "up") return name + " " + kg(l.from) + " → " + kg(l.to) + " ▲";
    if (l.dir === "down") return name + " " + kg(l.from) + " → " + kg(l.to) + " ▼";
    if (l.dir === "reps") return name + " " + kg(l.from) + ", " + w.moreReps;
    return name + " " + kg(l.from) + " = " + w.same;
  }
  async function remindRepeat(s) {
    const cfg = await getConfig(), live = liveOn(cfg), weights = cfg.repeatReminder !== false;
    if (!(await enabled()) || (!weights && !live)) return;
    const startAt = Number(s);
    const regs = ((await chrome.storage.local.get("bsab_registrations")).bsab_registrations || {}).items || [];
    const r = regs.find(x => Number(x.startAt) === startAt);
    if (!r) return;                                                     // cancelled since
    const q = { date: lpStudioDate(startAt), time: String(r.time).slice(0, 5), className: r.className, startAt };
    const w = WORDS[cfg.lang] || WORDS.en;
    const p = weights ? await preview(q) : { hasPlan: false, repeats: 0, lifts: [] };
    const lines = p.hasPlan && p.repeats ? p.lifts.filter(l => l.hist.length).map(l => liftLine(l, w, p.kbColors)).filter(Boolean) : [];
    if (!lines.length && !live) { console.log("[Auto-Book] repeat reminder: nothing repeats", keyOf(q)); return; }
    const auto = live && cfg.liveAuto === true;
    const title = lines.length ? (p.week && p.phase ? fill(w.rTitleW, { cls: q.className, n: p.week, phase: p.phase }) : fill(w.rTitle, { cls: q.className })) : fill(w.liveRTitle, { cls: q.className });
    if (!lines.length) lines.push(fill(auto ? w.liveAutoBody : w.liveRBody, { time: q.time }));
    // Android allows the live card only once the lesson is yours and under way,
    // so it is offered here and starts on the tap (or by itself at the start).
    const actions = [];
    if (live && !auto) actions.push({ id: "liveStart", label: w.liveStart });
    if (p.hasPlan) actions.push({ id: "log", label: w.seePlan || "See plan" });
    NOTE.show(PREFIX + "plan:" + startAt, title, lines.join("\n"), "plan:" + keyOf(q), actions);
    console.log("[Auto-Book] lesson reminder", keyOf(q), lines.length + " lines", live ? (auto ? "live auto" : "live offered") : "");
  }

  // Re-arm whenever the bookings change (a booking, the hourly sync), or the switch moves.
  let armTimer = null;
  const rearm = () => { clearTimeout(armTimer); armTimer = setTimeout(armReviews, 500); };
  if (PHONE) {
    // The phone's storage has no onChanged events, so watch the writes.
    const local = chrome.storage.local, realSet = local.set;
    local.set = function (obj, cb) {
      const r = realSet.call(local, obj, cb);
      if (obj && (obj.bsab_registrations || obj.bsab_config)) rearm();
      return r;
    };
  } else {
    chrome.storage.onChanged.addListener((ch, areaName) => { if (areaName === "local" && (ch.bsab_registrations || ch.bsab_config)) rearm(); });
  }
  armReviews();
})();
