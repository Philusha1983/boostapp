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

/* ============================================================================
 * Auto-Book — background service worker
 * ----------------------------------------------------------------------------
 * Polls the BoostApp lesson API on a schedule, enriches each watch-list target
 * with live info (class name, teacher, registered/capacity), and — when the
 * studio's registration window opens (per class; 72h only as a fallback) —
 * automatically registers the user.
 *
 * All requests reuse the user's logged-in session cookie (credentials:include),
 * so the user must be signed in to BoostApp in this Chrome profile.
 *
 * IMPORTANT: this cannot register earlier than the studio's server allows.
 * It detects the open moment and fires within seconds.
 * ==========================================================================*/

// Fitbit bridge (OAuth + lesson→activity logging) — shares this global scope.
importScripts("classtypes.js");
importScripts("fitbit.js");
importScripts("calendar.js");
importScripts("lessonplan-parse.js");
importScripts("workoutlog.js");
importScripts("plans.js");
importScripts("invite.js");
importScripts("seasons.js");   // seasonal greeting on the booking notification (15 Dec 2026)
// bsab_lesson_parts { "<date> <time> <className>": { savedAt, guess, segs:[{key,t0,t1}], auto } }
const LPARTS_KEY = "bsab_lesson_parts";
// bsab_body { pref: "auto"|"male"|"female"|"neutral", detected: "male"|"female"|null, checkedAt }
// Body figure for the muscle map. "auto" = from the BoostApp profile (read by
// content.js at most weekly); nothing found → neutral figure.
const BODY_KEY = "bsab_body";
async function getBody() { const o = await chrome.storage.local.get(BODY_KEY); return Object.assign({ pref: "auto", detected: null, checkedAt: 0 }, o[BODY_KEY] || {}); }
// bsab_mapStyle "classic" | "turn" — muscle map look, per person (Settings).
// Missing = "classic" (the flat front + back figures).
const MAPSTYLE_KEY = "bsab_mapStyle";
async function getMapStyle() { const o = await chrome.storage.local.get(MAPSTYLE_KEY); return o[MAPSTYLE_KEY] === "turn" ? "turn" : "classic"; }
function bodySex(b) { return b.pref === "auto" ? (b.detected || "neutral") : (["male", "female", "neutral"].includes(b.pref) ? b.pref : "neutral"); }

const API_URL = "https://app.boostapp.co.il/controllerAction/OrderClasses.php";

// ---------------------------------------------------------------------------
// Studio timezone
// BoostApp sends wall-clock date/time strings in the STUDIO's local time
// (Israel). All timing math must interpret them in that zone — not the
// device's — or a laptop that travels across timezones computes the 72h open
// moment hours off (west = fires late, spots gone; east = fires early, the
// tight retry exhausts before the window actually opens). Israel's DST is
// handled by Intl.
// ---------------------------------------------------------------------------
const STUDIO_TZ = "Asia/Jerusalem";

// Offset (ms) of `tz` from UTC at the instant `date` (DST-aware).
function tzOffsetMs(tz, date) {
  const p = {};
  new Intl.DateTimeFormat("en-US", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).formatToParts(date).forEach(x => { p[x.type] = x.value; });
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUTC - date.getTime();
}

// Epoch ms of "YYYY-MM-DD" + "HH:MM[:SS]" wall-clock time in the studio zone.
function studioTimeMs(dateStr, timeStr) {
  const [y, mo, d] = dateStr.split("-").map(Number);
  const [h, mi, s] = String(timeStr || "00:00:00").split(":").map(n => Number(n) || 0);
  const naive = Date.UTC(y, mo - 1, d, h, mi, s || 0);   // pretend the wall clock is UTC…
  let off = tzOffsetMs(STUDIO_TZ, new Date(naive));      // …then subtract the zone offset,
  const off2 = tzOffsetMs(STUDIO_TZ, new Date(naive - off)); // re-checked once for DST edges
  return naive - off2;
}

// Studio-zone wall-clock parts of an epoch instant → { date:"YYYY-MM-DD", time:"HH:MM" }.
function studioParts(ms) {
  const p = {};
  new Intl.DateTimeFormat("en-US", {
    timeZone: STUDIO_TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  }).formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${String(+p.hour % 24).padStart(2, "0")}:${p.minute}` };
}

const DEFAULT_CONFIG = {
  companyNum: "256826",          // Training Harmony studio
  getUrl: "6284d298e4b18",       // studio public token (from the lessons URL)
  pollMinutes: 1,                // how often to poll for enrichment / detection
  autoBook: true,                // master switch for automatic registration
  snipeWindowMin: 5,             // start tight fast-retry this many minutes before open
  dailyLimitOverride: 0,         // 0 = auto-detect from subscription; >0 overrides the local warning
  studioConfirmed: false,        // true once the studio token came from BoostApp, not from our packaged default
  lang: "en",                    // popup UI language: en / he / ru / uk / ar
  theme: "system"                // popup theme: system / light / dark
};

// ---------------------------------------------------------------------------
// Storage helpers
// ---------------------------------------------------------------------------
async function getConfig() {
  const { bsab_config } = await chrome.storage.local.get("bsab_config");
  const cfg = Object.assign({}, DEFAULT_CONFIG, bsab_config || {});
  // Point the class-type table at whatever studio is active. A studio we
  // hold no curated knowledge about gets identity by class id only — no
  // former names, no health mapping, and nothing that rewrites a rule.
  ClassTypes.setStudio(cfg.companyNum);
  return cfg;
}
async function setConfig(patch) {
  const cfg = await getConfig();
  const next = Object.assign(cfg, patch);
  await chrome.storage.local.set({ bsab_config: next });
  return next;
}
async function getTargets() {
  const { bsab_targets } = await chrome.storage.local.get("bsab_targets");
  return Array.isArray(bsab_targets) ? bsab_targets : [];
}
// Version-2 backup ("Move to phone"): merge what only lived in the other
// browser. Entries already here win (they're the fresher copy), except a
// saved plan without text, which the imported one fills in. History of a
// different member is skipped (the store guards itself on clientId too).
async function importExtra(x) {
  const out = { history: 0, plans: 0, health: 0, parts: 0, workouts: 0, body: false, age: false, fitbit: false };
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  const o = await chrome.storage.local.get([BODY_KEY, "bsab_history", LP_KEY, DP_KEY, LH_KEY, LT_KEY, RH_KEY,
    LPARTS_KEY, "bsab_fitbit_synced", LA_KEY, WINDOW_KEY]);
  const patch = {};
  if (isObj(x.body) && ["auto", "male", "female", "neutral"].includes(x.body.pref)) {
    patch[BODY_KEY] = Object.assign({}, o[BODY_KEY] || {}, { pref: x.body.pref }); out.body = true;
  }
  if (x.mapStyle === "turn" || x.mapStyle === "classic") patch[MAPSTYLE_KEY] = x.mapStyle;
  const merge = (key, src, keepLocal, count) => {
    if (!isObj(src)) return;
    const cur = Object.assign({}, o[key] || {});
    let n = 0;
    Object.keys(src).forEach(k => { if (!cur[k] || !keepLocal(cur[k])) { cur[k] = src[k]; n++; } });
    patch[key] = cur; if (count) out[count] += n;
  };
  merge(LP_KEY, x.lessonPlans, (e) => !!(e && e.text), "plans");
  merge(DP_KEY, x.dayPlans, (e) => !!(e && e.text), "plans");
  merge(LH_KEY, x.lessonHealth, () => true, "health");
  merge(LT_KEY, x.hrTraces, () => true, null);
  merge(RH_KEY, x.restingHr, () => true, null);
  merge(LPARTS_KEY, x.lessonParts, () => true, "parts");
  merge("bsab_fitbit_synced", x.fitbitSynced, () => true, null);
  merge(LA_KEY, x.planLookahead, () => true, null);
  // The phone's after-lesson workout log (review-engine.js); entries already on this device win.
  if (isObj(x.workoutLog)) {
    const cur = (await chrome.storage.local.get("bsab_workout_log")).bsab_workout_log || {};
    const next = Object.assign({}, cur);
    Object.keys(x.workoutLog).forEach(k => { if (!next[k]) { next[k] = x.workoutLog[k]; out.workouts++; } });
    patch.bsab_workout_log = next;
  }
  if (isObj(x.studioWindow) && !o[WINDOW_KEY]) patch[WINDOW_KEY] = x.studioWindow;
  if (isObj(x.calendar)) {
    const g = await getGcalState(), gp = {};
    if (GCAL_HORIZONS.includes(Number(x.calendar.horizonDays))) gp.horizonDays = Number(x.calendar.horizonDays);
    if (typeof x.calendar.calendarId === "string" && !g.calendarId) gp.calendarId = x.calendar.calendarId;
    if (Object.keys(gp).length) await setGcalState(gp);
  }
  const h = x.history;
  if (isObj(h) && isObj(h.months)) {
    const cur = o.bsab_history || { months: {}, backfillComplete: false, clientId: null };
    if (!(cur.clientId && h.clientId && String(cur.clientId) !== String(h.clientId))) {
      const months = Object.assign({}, cur.months || {});
      Object.keys(h.months).forEach(m => {
        const mine = months[m], theirs = h.months[m];
        if (!mine || ((theirs && theirs.rows || []).length > (mine.rows || []).length)) months[m] = theirs;
      });
      out.history = Object.values(months).reduce((a, m) => a + ((m && m.rows) || []).length, 0);
      patch.bsab_history = Object.assign({}, cur, { months, clientId: cur.clientId || h.clientId || null, backfillComplete: !!(cur.backfillComplete || h.backfillComplete) });
    }
  }
  await chrome.storage.local.set(patch);
  if (x.hrAge || x.durationMin || isObj(x.fitbit)) {
    const fp = {};
    const f = isObj(x.fitbit) ? x.fitbit : {};
    if (typeof f.sinceDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(f.sinceDate)) fp.sinceDate = f.sinceDate;
    if (typeof f.autoSync === "boolean") fp.autoSync = f.autoSync;
    if (isObj(f.hrMaxCal)) fp.hrMaxCal = f.hrMaxCal;
    if (Object.keys(fp).length) out.fitbit = true;
    if (Number(x.hrAge) >= 10 && Number(x.hrAge) <= 100) { fp.hrAge = Number(x.hrAge); out.age = true; }
    if (Number(x.durationMin) >= 20 && Number(x.durationMin) <= 180) fp.durationMin = Number(x.durationMin);
    if (Object.keys(fp).length) await setFitbitState(fp);
  }
  return out;
}
async function setTargets(targets) {
  await chrome.storage.local.set({ bsab_targets: targets });
  gcalKick();   // rules, skips and bookings all pass through here: refresh calendar placeholders
  return targets;
}
async function updateTarget(id, patch) {
  const targets = await getTargets();
  const i = targets.findIndex(t => t.id === id);
  if (i >= 0) {
    targets[i] = Object.assign(targets[i], patch);
    await setTargets(targets);
  }
  return targets;
}

// ---------------------------------------------------------------------------
// Versioning: update check + storage schema
//
// Distribution is by zip (loaded unpacked), which never auto-updates — so the
// extension itself checks GitHub Releases once a day and the popup shows an
// "update available" banner. Set GITHUB_REPO ("owner/repo") after creating
// the GitHub repository; while empty, update checks and the feedback link
// are silently disabled.
// ---------------------------------------------------------------------------
const GITHUB_REPO = "Philusha1983/boostapp";
const UPDATE_CHECK_ALARM = "updateCheck";
const UPDATE_CHECK_MAX_AGE_MS = 60 * 60 * 1000; // popup refreshes cache older than this

// Numeric dotted-version compare: 1 / 0 / -1.
function cmpVersions(a, b) {
  const pa = String(a).split(".").map(Number), pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// GitHub's API is CORS-open, so no extra host permission is needed.
async function checkForUpdate() {
  if (!GITHUB_REPO) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) return null;
    const rel = await res.json();
    const latest = String(rel.tag_name || "").replace(/^v/, "");
    if (!latest) return null;
    const info = { latest, url: rel.html_url, checkedAt: Date.now() };
    await chrome.storage.local.set({ bsab_update: info });
    return info;
  } catch (e) { return null; }
}

// Storage schema version. User data (targets, history cache, auth state)
// survives extension updates, so any future change to a stored format must
// bump SCHEMA_VERSION and add a migration step here — never reinterpret old
// data in place.
const SCHEMA_VERSION = 3;
async function migrateSchema() {
  const { bsab_schema } = await chrome.storage.local.get("bsab_schema");
  const from = bsab_schema || 1;
  // Migrations, oldest first:
  // v1 -> v2 (Oct 2026): the studio renamed every class in BoostApp
  // ("Training Harmony" -> "FUNCTIONAL", "Calisapiens" -> "CALISTHENICS").
  // A rule whose classFilter still holds an old name matches nothing and
  // silently stops booking, so rewrite those filters to the current name.
  // Only names in the ClassTypes table are touched; anything the user typed
  // themselves is left exactly as it is.
  // v2 -> v3 (Oct 2026): "Stretching" turned out to be FLEXIBILITY's former
  // name too, and the weekly slot grid was cached by class name, so every
  // renamed class appeared twice (old and new) until its 21-day TTL ran out.
  // Re-run the rule rewrite with the fuller table and drop the stale cache;
  // it rebuilds on the next refresh, now keyed by class type.
  if (from < 3) {
    await chrome.storage.local.remove("bsab_schedule");
    // getConfig() points ClassTypes at the active studio; at one we do not
    // know, canonical() is the identity and this loop rewrites nothing.
    await getConfig();
    const targets = await getTargets();
    const renamed = [];
    const next = targets.map(t => {
      const now = ClassTypes.canonical(t.classFilter);
      if (!t.classFilter || now === t.classFilter) return t;
      renamed.push(`${t.classFilter} \u2192 ${now} (${t.time || "?"})`);
      return Object.assign({}, t, { classFilter: now });
    });
    if (renamed.length) {
      await setTargets(next);
      notify("Class names changed at the studio",
        `Updated ${renamed.length} rule${renamed.length > 1 ? "s" : ""} to the new names:\n` + renamed.join("\n"));
    }
  }
  await chrome.storage.local.set({ bsab_schema: SCHEMA_VERSION });
}

// ---------------------------------------------------------------------------
// Sign-in verification
// ---------------------------------------------------------------------------
const SITE = "https://app.boostapp.co.il";
const SESSION_COOKIE = "BoostApp_session";

// Quick negative gate: no session cookie at all => definitely signed out.
async function hasSessionCookie() {
  try {
    const c = await chrome.cookies.get({ url: SITE, name: SESSION_COOKIE });
    return !!(c && c.value);
  } catch (e) {
    return true; // can't read cookies -> don't use this as the deciding factor
  }
}

// Sign-in state is established IN-PAGE by the content script (which can use the
// SameSite=Lax session cookie). The background CANNOT authenticate on its own,
// so verifyAuth never downgrades based on a background fetch — it reflects the
// last in-page confirmation, using cookie removal only as a negative signal.
async function verifyAuth(cfg) {
  const store = await chrome.storage.local.get(["bsab_auth", "bsab_client"]);
  const client = store.bsab_client;
  const prev = store.bsab_auth || {};

  let loggedIn = false;
  let reason = "Open BoostApp Home to sync & confirm sign-in";

  if (client && client.clientId) {
    if (!(await hasSessionCookie())) {
      loggedIn = false; reason = "signed out (session ended)";
    } else {
      // Preserve the content script's verdict; default to signed-in once synced.
      loggedIn = prev.loggedIn !== false;
      reason = loggedIn ? "signed in" : "sign in again on BoostApp";
    }
  }

  const auth = { loggedIn, checkedAt: Date.now(), reason, lastSync: client ? client.syncedAt : null };
  await chrome.storage.local.set({ bsab_auth: auth });
  await updateBadgeAndTitle();

  if (prev.loggedIn === true && loggedIn === false) {
    const targets = await getTargets();
    const armed = targets.some(t => t.enabled && !t.booked);
    notify("⚠️ Signed out of BoostApp",
      armed ? "Auto-booking is paused until you sign in again. Open BoostApp and log in."
            : "Sign in to BoostApp so auto-booking can work.");
  }
  return auth;
}

const TOOLTIP_I18N = {
  en: { waitTitle: "⏳ Added to the waiting list", waitBody: "No seat was free for you, so BoostApp put you on the waiting list. Check the BoostApp app for your place.", schedTitle: "The studio changed the timetable", schedMore: "+{n} more changes", movedTitle: "{cls} moved to a new time", movedBody: "Your rule books {from}, but on {day} this class runs at {to}. Open the extension to move the rule.", signin: "Sign in to BoostApp first", checking: "Checking BoostApp connection…",
        today: "Today", at: "at", left: "{n} lessons left this month", none: "No upcoming lessons",
        wd: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] },
  he: { waitTitle: "⏳ נרשמת לרשימת ההמתנה", waitBody: "לא היה מקום פנוי עבורך, ולכן BoostApp רשם אותך לרשימת ההמתנה. בדקו את המקום שלכם באפליקציית BoostApp.", schedTitle: "הסטודיו שינה את מערכת השעות", schedMore: "ועוד {n} שינויים", movedTitle: "{cls} עבר לשעה אחרת", movedBody: "הכלל שלך מזמין {from}, אבל ב-{day} האימון מתקיים ב-{to}. פתחו את התוסף כדי להעביר את הכלל.", signin: "התחבר תחילה ל-BoostApp", checking: "בודק חיבור ל-BoostApp…",
        today: "היום", at: "בשעה", left: "נותרו {n} שיעורים החודש", none: "אין שיעורים קרובים",
        wd: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"] },
  ru: { waitTitle: "⏳ Вы в листе ожидания", waitBody: "Свободного места для вас не было, поэтому BoostApp записал вас в лист ожидания. Своё место в очереди смотрите в приложении BoostApp.", schedTitle: "Студия изменила расписание", schedMore: "ещё {n} изменений", movedTitle: "{cls} перенесён на другое время", movedBody: "Ваше правило бронирует {from}, но {day} занятие идёт в {to}. Откройте расширение, чтобы перенести правило.", signin: "Сначала войдите в BoostApp", checking: "Проверка подключения к BoostApp…",
        today: "Сегодня", at: "в", left: "осталось {n} занятий в этом месяце", none: "Нет ближайших занятий",
        wd: ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"] },
  uk: { waitTitle: "⏳ Ви в списку очікування", waitBody: "Вільного місця для вас не було, тому BoostApp записав вас до списку очікування. Своє місце в черзі дивіться в застосунку BoostApp.", schedTitle: "Студія змінила розклад", schedMore: "ще {n} змін", movedTitle: "{cls} перенесено на інший час", movedBody: "Ваше правило бронює {from}, але {day} заняття відбувається о {to}. Відкрийте розширення, щоб перенести правило.", signin: "Спочатку увійдіть у BoostApp", checking: "Перевірка підключення до BoostApp…",
        today: "Сьогодні", at: "о", left: "залишилось {n} занять цього місяця", none: "Немає найближчих занять",
        wd: ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "П'ятниця", "Субота"] },
  ar: { waitTitle: "⏳ أُضفت إلى قائمة الانتظار", waitBody: "لم يكن هناك مقعد شاغر لك، فأضافك BoostApp إلى قائمة الانتظار. تحقّق من موقعك في تطبيق BoostApp.", schedTitle: "النادي غيّر جدول الحصص", schedMore: "و{n} تغييرات أخرى", movedTitle: "{cls} انتقل إلى وقت آخر", movedBody: "قاعدتك تحجز {from}، لكن في {day} يُقام الدرس في {to}. افتح الإضافة لنقل القاعدة.", signin: "سجّل الدخول إلى BoostApp أولًا", checking: "جارٍ التحقّق من الاتصال بـ BoostApp…",
        today: "اليوم", at: "الساعة", left: "متبقٍ {n} حصص هذا الشهر", none: "لا حصص قادمة",
        wd: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] }
};

function nextWhen(reg, L) {
  if (reg && reg.startAt) {
    const d = new Date(reg.startAt), now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const hh = String(d.getHours()).padStart(2, "0"), mm = String(d.getMinutes()).padStart(2, "0");
    return `${sameDay ? L.today : L.wd[d.getDay()]} ${L.at} ${hh}:${mm}`;
  }
  return (reg && (reg.time || reg.date)) || "";
}

// Update the toolbar badge + hover tooltip from current state.
async function updateBadgeAndTitle() {
  const cfg = await getConfig();
  const L = TOOLTIP_I18N[cfg.lang] || TOOLTIP_I18N.en;
  const store = await chrome.storage.local.get(["bsab_auth", "bsab_registrations", "bsab_subscription"]);
  const auth = store.bsab_auth || { loggedIn: null };

  if (auth.loggedIn !== true) {
    try { chrome.action.setBadgeText({ text: "!" }); chrome.action.setBadgeBackgroundColor({ color: "#c0392b" }); } catch (e) {}
    try { chrome.action.setTitle({ title: auth.loggedIn === null ? L.checking : L.signin }); } catch (e) {}
    return;
  }

  const regs = (store.bsab_registrations && store.bsab_registrations.items) || [];
  try {
    chrome.action.setBadgeText({ text: regs.length ? String(regs.length) : "" });
    chrome.action.setBadgeBackgroundColor({ color: "#00a87a" });
  } catch (e) {}

  let next = null;
  regs.forEach(r => { if (r.startAt && (!next || r.startAt < next.startAt)) next = r; });
  if (!next && regs.length) next = regs[0];

  const subs = (store.bsab_subscription && store.bsab_subscription.items) || [];
  let remaining = null;
  subs.forEach(s => { if (s.monthly && typeof s.monthly.remaining === "number") remaining = (remaining == null) ? s.monthly.remaining : Math.max(remaining, s.monthly.remaining); });
  const leftTxt = remaining != null ? L.left.replace("{n}", remaining) : "";

  let title;
  if (next) title = `${next.className || "Lesson"} — ${nextWhen(next, L)}${leftTxt ? "  ·  " + leftTxt : ""}`;
  else title = `${L.none}${leftTxt ? "  ·  " + leftTxt : ""}`;
  try { chrome.action.setTitle({ title }); } catch (e) {}
}

// ---------------------------------------------------------------------------
// Low-level API
// ---------------------------------------------------------------------------
async function api(body) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body)
  });
  const text = await res.text();
  try { return JSON.parse(text); }
  catch (e) { return { _raw: text, _status: res.status, success: false }; }
}

// Get every class for a given date (YYYY-MM-DD). Read-only, no session needed.
async function fetchClassesForDate(cfg, date) {
  const r = await api({
    getUrl: cfg.getUrl,
    action: "getClassesData",
    start_date: date,
    end_date: date,
    sessionRequire: false,
    eventIds: []
  });
  const classes = (r && r.data && Array.isArray(r.data.classes)) ? r.data.classes : [];
  return classes;
}

// Purchase options for a class -> { classStudioActId, clientActivityId } (needs session)
async function getPurchaseOptions(cfg, classId) {
  const r = await api({
    sessionRequire: false,
    action: "getPurchaseOptions",
    classStudioDateId: Number(classId),
    companyNum: Number(cfg.companyNum),
    withOutUserMemberShip: false,
    orderType: 1
  });
  const d = (r && r.data) || {};
  const active = (((d.membershipsData || {}).userSubscriptions || {}).active) || [];
  return {
    ok: !!(r && r.success),
    classStudioActId: d.classStudioActId || null,
    clientActivityId: active.length ? active[0].id : null,
    membershipName: active.length ? active[0].name : null,
    price: (d.membershipsData || {}).price,
    needSubscription: (d.membershipsData || {}).needSubscription,
    raw: r
  };
}

// Register (book). Needs session.
async function registerToClass(cfg, classStudioActId, clientActivityId) {
  const r = await api({
    action: "registerToClassWithClientActivity",
    companyNum: String(cfg.companyNum),
    classStudioActId: Number(classStudioActId),
    clientActivityId: Number(clientActivityId)
  });
  const ok = !!(r && (r.success || (r.data && r.data.success)));
  const msg = (r && r.data && r.data.text) || (r && r.message) || "";
  return { ok, msg, raw: r };
}

// Cancel a booking. Needs session.
async function cancelBooking(cfg, classStudioActId) {
  const r = await api({
    action: "cancelBookingToClass",
    companyNum: Number(cfg.companyNum),
    classStudioActId: Number(classStudioActId),
    actStatus: 1
  });
  const ok = !!(r && r.success);
  const msg = (r && r.data && r.data.message) || "";
  return { ok, msg, raw: r };
}

// Active subscriptions + monthly balance (needs session). clientId from page sync.
async function getClientActivities(cfg, clientId) {
  const r = await api({
    action: "getClientActivitiesForHomePage",
    companyNum: Number(cfg.companyNum),
    clientId: Number(clientId),
    getAllSubscriptions: true
  });
  const data = (r && r.data) || [];
  return data.map(s => ({
    id: s.id, itemId: s.itemId, name: s.name, shortName: s.shortName,
    startDate: s.startDate, endDate: s.endDate,
    isExpired: s.isExpired, isFrozen: s.isFrozen,
    renewText: s.hokRenewDateText, renewDate: s.hokRenewDate,
    monthly: (s.limits && s.limits.monthly) ? {
      max: s.limits.monthly.max, use: s.limits.monthly.use,
      remaining: s.limits.monthly.remaining, text: s.limits.monthly.text
    } : null,
    daily: (s.limits && s.limits.daily) ? { max: s.limits.daily.max, text: s.limits.daily.text } : null
  }));
}

// Daily lesson allowance from the user's subscription(s) — varies by plan
// (some allow 2/day). Defaults to 1 if we haven't synced a subscription yet.
async function getDailyLimit() {
  const cfg = await getConfig();
  if (cfg.dailyLimitOverride && Number(cfg.dailyLimitOverride) > 0) return Number(cfg.dailyLimitOverride);
  const { bsab_subscription } = await chrome.storage.local.get("bsab_subscription");
  const items = (bsab_subscription && bsab_subscription.items) || [];
  let max = 0;
  items.forEach(s => { const d = s.daily && s.daily.max; if (typeof d === "number") max = Math.max(max, d); });
  return max || 1;
}

// Subscription is synced by the content script (in-page, authenticated).
// A background fetch can't authenticate (SameSite=Lax), so we never overwrite
// the synced data here.
async function refreshSubscription() { return null; }

// ---------------------------------------------------------------------------
// Matching & time logic
// ---------------------------------------------------------------------------
function pad(n) { return String(n).padStart(2, "0"); }
function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

// Next occurrence date for a target: the soonest upcoming date matching the
// weekday that hasn't already been booked or skipped. Returns null when a
// 'once' rule is finished or nothing upcoming.
function resolveTargetDate(target) {
  if (target.mode === "date") return target.date;
  const skip = new Set(target.skipDates || []);
  const booked = new Set(target.bookedDates || []);
  const today = new Date();
  for (let i = 0; i < 6 * 7 + 1; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    if (d.getDay() === Number(target.weekday)) {
      const ds = ymd(d);
      if (skip.has(ds) || booked.has(ds)) continue;
      return ds;
    }
  }
  return null;
}

// Find the class object that matches a target on a given date.
function matchClass(classes, target) {
  const wantTime = target.time; // "HH:MM"
  return classes.find(c => {
    const startHM = (c.startTime || "").slice(0, 5);
    if (startHM !== wantTime) return false;
    if (target.classFilter && !(c.className || "").toLowerCase().includes(target.classFilter.toLowerCase())) return false;
    if (target.teacherFilter && !(c.guideName || "").includes(target.teacherFilter)) return false;
    return true;
  }) || null;
}

// A rule found no class. The studio moves classes between hours (Oct 2026:
// Sunday STRENGTH 07:00 -> 08:00, FUNCTIONAL 08:00 -> 07:00), and nothing in
// the data links the old slot to the new one — the rule just goes quiet. So
// look for the SAME CLASS TYPE on the same day at another hour and report the
// candidates, nearest first. classNameType is what makes this safe: it holds
// through renames as well as moves.
//
// Suggestion only. Moving a rule books a different hour of the day, which is
// the user's call, never ours.
function findMovedClass(classes, target) {
  const want = String(target.time || "").slice(0, 5);
  const filter = String(target.classFilter || "").trim();
  if (!filter) return [];          // no class filter: nothing to match on
  // At a studio we know, match on the type id, so a rule still carrying a
  // former class name resolves. Anywhere else there is no curated table,
  // so fall back to the name the rule was saved with — which is how the
  // user wrote it and how that studio spells it.
  const type = ClassTypes.byName(filter);
  const same = type
    ? (c => { const ct = ClassTypes.of(c); return !!ct && ct.id === type.id; })
    : (c => String(c.className || "").trim().toLowerCase() === filter.toLowerCase());
  const mins = t => { const [h, m] = String(t || "0:0").split(":").map(Number); return h * 60 + m; };
  return classes
    .filter(same)
    .map(c => ({
      time: (c.startTime || "").slice(0, 5),
      teacher: c.guideName || null,
      className: (c.className || "").trim(),
      delta: Math.abs(mins((c.startTime || "").slice(0, 5)) - mins(want))
    }))
    .filter(c => c.time && c.time !== want)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 4);
}

// Registration-open timestamp (ms). openOrderTime is in hours, per CLASS.
// Computed in the STUDIO's timezone so it stays correct when the device travels.
//
// 72 is only a fallback for a class that carries no value — it is this
// project's home studio's number, not a rule. `|| 72` used to swallow a real
// 0 (a studio with no advance window) and push registration three days out,
// so the test is explicitly "is there a usable number" rather than "is it
// truthy".
function openTimeMs(cls, date) {
  const raw = (cls && cls.openOrderTime != null && cls.openOrderTime !== "") ? Number(cls.openOrderTime) : NaN;
  const hours = (Number.isFinite(raw) && raw >= 0) ? raw : 72;
  return studioTimeMs(date, cls.startTime || "00:00:00") - hours * 3600 * 1000;
}

// ---------------------------------------------------------------------------
// Core: enrich one target with live data, return its computed status.
// ---------------------------------------------------------------------------
// Soonest booked occurrence whose START time is still in the future.
function upcomingBookedDate(target) {
  const now = Date.now();
  let best = null;
  (target.bookedDates || []).forEach(ds => {
    const ts = studioTimeMs(ds, (target.time || "00:00") + ":00");
    if (ts > now && (best === null || ts < best.ts)) best = { ds, ts };
  });
  return best;
}
function daysAhead(ds) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(ds + "T00:00:00") - t) / 864e5);
}

async function enrichTarget(cfg, target) {
  const info = {
    recurrence: target.recurrence || "weekly",
    lastBookedDate: target.lastBookedDate || null,
    lastChecked: Date.now()
  };

  // 1) If a booked occurrence is still upcoming, that's the slot's real state.
  const ub = upcomingBookedDate(target);
  if (ub) {
    info.status = "booked";
    info.resolvedDate = ub.ds;
    info.bookedFor = ub.ds;
    info.className = target.classFilter || null;
    await updateTarget(target.id, { info });
    return info;
  }

  // 2) Otherwise look at the next occurrence to book.
  const date = resolveTargetDate(target);
  info.resolvedDate = date;
  if (!date) {
    info.status = (target.recurrence === "once" && (target.bookedDates || []).length) ? "done" : "none";
    await updateTarget(target.id, { info });
    return info;
  }

  const classes = await fetchClassesForDate(cfg, date);
  const cls = matchClass(classes, target);
  info.found = !!cls;
  if (cls) {
    info.className = cls.className;
    info.teacher = cls.guideName;
    info.registered = cls.clientRegister;
    info.capacity = cls.maxClient;
    info.classId = cls.id;
    info.openAt = openTimeMs(cls, date);
    info.startAt = studioTimeMs(date, cls.startTime || "00:00:00");
  }

  let status;
  if (cls) {
    const now = Date.now();
    const full = info.registered >= info.capacity;
    if (info.startAt && now > info.startAt) status = "passed";
    else if (now < info.openAt) status = "waiting";        // before this class's window
    else if (full) status = "full";                         // open but no spots
    else status = "open";                                   // bookable now
  } else if (daysAhead(date) > 6) {
    // Next occurrence is beyond the studio's ~7-day publish horizon: it's a valid
    // recurring slot, the week just isn't published yet. Not an error.
    status = "waiting";
    info.notPublished = true;
  } else {
    status = "not-found";                                   // genuinely missing this week
    const moved = findMovedClass(classes, target);
    if (moved.length) info.movedTo = moved;
  }
  if (status !== "not-found") info.movedTo = null;
  info.status = status;

  // Tell the user once per destination. The popup shows it whenever the rule
  // is on screen; this is for the weeks nobody opens it.
  const patch = { info };
  const top = info.movedTo && info.movedTo[0];
  if (top && target.movedNotifiedFor !== top.time) {
    patch.movedNotifiedFor = top.time;
    const L = TOOLTIP_I18N[cfg.lang] || TOOLTIP_I18N.en;
    const fill = (str, v) => String(str).replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m);
    notify(fill(L.movedTitle, { cls: target.classFilter || top.className }),
      fill(L.movedBody, { from: target.time, to: top.time, day: date }));
  } else if (!top && target.movedNotifiedFor) {
    patch.movedNotifiedFor = null;      // rule matches again, or the class is gone
  }
  await updateTarget(target.id, patch);
  return info;
}

// ---------------------------------------------------------------------------
// Studio registration window
//
// `openOrderTime` is per CLASS, not per studio — a box can gate its 06:00 WOD
// differently from a weekend class — and `openTimeMs` has always used the
// per-class value. What was missing is a way to TELL the user their number:
// every user-facing string said "72h", which is this project's home studio,
// not theirs. This summarises what was actually fetched so the UI can state
// the user's own window, and say so plainly when classes disagree.
//
// Note `!= null` rather than `||`: openOrderTime 0 is a real answer (open
// immediately), and `|| 72` silently turned it into three days.
// ---------------------------------------------------------------------------
const WINDOW_KEY = "bsab_studio_window";   // { hours, mixed, min, max, samples, checkedAt }

function studioWindowFrom(classes) {
  const tally = new Map();
  (classes || []).forEach(c => {
    if (!c || c.openOrderTime == null || c.openOrderTime === "") return;
    const h = Number(c.openOrderTime);
    if (!Number.isFinite(h) || h < 0) return;
    tally.set(h, (tally.get(h) || 0) + 1);
  });
  if (!tally.size) return null;
  const values = [...tally.keys()].sort((a, b) => a - b);
  // Most common wins; ties go to the smaller window, so a mixed studio is
  // never described as more generous than it is.
  let hours = values[0], best = -1;
  values.forEach(h => { const n = tally.get(h); if (n > best) { best = n; hours = h; } });
  return {
    hours, mixed: values.length > 1,
    min: values[0], max: values[values.length - 1],
    samples: values.reduce((a, h) => a + tally.get(h), 0),
    checkedAt: Date.now()
  };
}

// Never overwrite a known answer with nothing: a failed fetch must not make
// the UI forget the studio's window.
async function recordStudioWindow(classes) {
  const w = studioWindowFrom(classes);
  if (!w) return;
  try { await chrome.storage.local.set({ [WINDOW_KEY]: w }); } catch (e) {}
}

async function fetchClassesRange(cfg, fromOffset, toOffset) {
  const t = new Date();
  const s = ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() + fromOffset));
  const e = ymd(new Date(t.getFullYear(), t.getMonth(), t.getDate() + toOffset));
  const r = await api({ getUrl: cfg.getUrl, action: "getClassesData", start_date: s, end_date: e, sessionRequire: false, eventIds: [] });
  return (r && r.data && r.data.classes) || [];
}

// Build the recurring weekly slot grid. The API returns a rolling, capped set,
// so a single forward window can miss a whole weekday (e.g. today's classes have
// passed and next week's aren't published yet). We therefore union a forward AND
// a backward window, and cache the pattern (pruning slots unseen for 21 days) so
// the grid stays complete and stable across refreshes.
// What the studio did to the weekly grid between two refreshes.
//
// Why diff the schedule rather than read the studio's announcements: the
// October rename — every class renamed, which broke booking rules, plan
// capture, day plans and health logging — was never announced. Their email
// described a class being ADDED. Structured data catches what nobody says.
//
// Keyed by weekday + time + class TYPE over a 14-day fetch window, so a
// weekly class appears about twice per refresh. That is deliberate: one
// cancelled instance (a holiday) leaves the other, so the key survives and
// no change is reported. A real removal clears both and shows up within a
// week or two — slower, but it does not cry wolf.
function diffSchedule(prev, now) {
  const changes = [];
  if (!prev || !Object.keys(prev).length) return changes;   // first run: nothing to compare
  const gone = [], fresh = [];
  Object.keys(prev).forEach(k => { if (!now[k]) gone.push(prev[k]); });
  Object.keys(now).forEach(k => { if (!prev[k]) fresh.push(now[k]); });

  // Same class type, same weekday, different hour = a move, not a pair of
  // unrelated events. Pair them up before reporting either side alone.
  const used = new Set();
  gone.forEach(g => {
    const i = fresh.findIndex((f, idx) =>
      !used.has(idx) && f.typeId && f.typeId === g.typeId && f.weekday === g.weekday);
    if (i >= 0) {
      used.add(i);
      const hit = fresh[i];
      changes.push({ kind: "moved", weekday: g.weekday, from: g.time, to: hit.time,
                     className: hit.className, teacher: hit.teacher });
    } else {
      changes.push({ kind: "removed", weekday: g.weekday, from: g.time, className: g.className });
    }
  });
  fresh.forEach((f, i) => { if (!used.has(i)) changes.push({ kind: "added", weekday: f.weekday, to: f.time,
                                                             className: f.className, teacher: f.teacher }); });

  // Slots that stayed put but changed underneath.
  Object.keys(now).forEach(k => {
    const a = prev[k], b = now[k];
    if (!a) return;
    if (a.className !== b.className)
      changes.push({ kind: "renamed", weekday: b.weekday, to: b.time, from: a.className, className: b.className });
    else if (a.teacher && b.teacher && a.teacher !== b.teacher)
      changes.push({ kind: "teacher", weekday: b.weekday, to: b.time, className: b.className,
                     from: a.teacher, teacher: b.teacher });
  });
  return changes;
}

// Which of those changes are any of this member's business. A studio
// reshuffling classes you never go to is noise you would have to dismiss by
// hand, so only changes that touch a lesson you're booked into, or one your
// rules will book, are notified or shown. The full log is still stored.
//
// "Yours" = every enabled weekly rule (skipped dates don't matter: the rule
// still books that slot every other week), every enabled one-date rule from
// today on, and every booked lesson from today on (booked outside the
// extension too). A slot is weekday + start time in the studio's timezone.
async function myLessonSlots() {
  const [targets, store] = await Promise.all([getTargets(), chrome.storage.local.get("bsab_registrations")]);
  const today = studioParts(Date.now()).date;
  const wdOf = ds => new Date(ds + "T12:00:00").getDay();
  const slots = [];
  targets.forEach(t => {
    if (t.enabled === false || !t.time) return;
    if (t.mode === "date") {
      if (t.date && t.date >= today) slots.push({ weekday: wdOf(t.date), time: t.time, name: t.classFilter || "" });
      return;
    }
    // A weekly "only once" rule that already booked its lesson is finished;
    // the booked lesson itself is covered by the registrations below.
    if (t.recurrence === "once" && (t.bookedDates || []).length) return;
    slots.push({ weekday: Number(t.weekday), time: t.time, name: t.classFilter || "" });
  });
  const regs = (store.bsab_registrations && store.bsab_registrations.items) || [];
  regs.forEach(r => {
    if (!r.startAt) return;
    const p = studioParts(r.startAt);
    if (p.date < today) return;
    slots.push({ weekday: wdOf(p.date), time: p.time, name: r.className || "" });
  });
  return slots;
}

function changeIsMine(c, slots) {
  const norm = x => String(x || "").trim().toLowerCase();
  const at = (time, needName) => slots.some(s => {
    if (s.weekday !== Number(c.weekday) || s.time !== time) return false;
    if (!needName || !s.name) return true;           // "any class at this hour" rule
    return norm(s.name) === norm(c.className);
  });
  if (c.kind === "removed") return at(c.from, false);
  // A class added at your hour only matters if it is your class (or your
  // rule takes whatever runs then). A class moved INTO your hour, likewise.
  if (c.kind === "added")   return at(c.to, true);
  if (c.kind === "moved")   return at(c.from, false) || at(c.to, true);
  return at(c.to, false);                             // renamed, teacher
}

async function filterMyChanges(changes) {
  if (!changes.length) return changes;
  const slots = await myLessonSlots();
  return changes.filter(c => changeIsMine(c, slots));
}

// One notification per batch. A whole week being reshuffled should not mean
// fifteen notifications, so past a handful it just says how many.
function notifyScheduleChanges(cfg, changes) {
  const L = TOOLTIP_I18N[cfg.lang] || TOOLTIP_I18N.en;
  const wd = n => (L.wd || TOOLTIP_I18N.en.wd)[n] || "";
  const line = c => {
    if (c.kind === "moved")   return `${wd(c.weekday)} ${c.className}: ${c.from} \u2192 ${c.to}`;
    if (c.kind === "added")   return `${wd(c.weekday)} ${c.to} ${c.className} +`;
    if (c.kind === "removed") return `${wd(c.weekday)} ${c.from} ${c.className} \u2212`;
    if (c.kind === "renamed") return `${c.from} \u2192 ${c.className}`;
    return `${wd(c.weekday)} ${c.to} ${c.className}: ${c.from} \u2192 ${c.teacher}`;
  };
  const body = changes.length <= 4
    ? changes.map(line).join("\n")
    : changes.slice(0, 3).map(line).join("\n") + "\n" + String(L.schedMore || "+{n} more").replace("{n}", changes.length - 3);
  notify(L.schedTitle || "The studio changed the timetable", body);
}

const SCHED_SNAP_KEY = "bsab_schedule_snap";     // last complete refresh, for the diff
const SCHED_CHANGES_KEY = "bsab_schedule_changes";
const SCHED_CHANGES_KEEP = 40;
const SCHED_CHANGES_DAYS = 21;

async function getSchedule(cfg) {
  const now = Date.now();
  let classes = [], complete = true;
  try { classes = classes.concat(await fetchClassesRange(cfg, 0, 6)); } catch (e) { complete = false; }
  try { classes = classes.concat(await fetchClassesRange(cfg, -7, -1)); } catch (e) { complete = false; }
  await recordStudioWindow(classes);

  const store = await chrome.storage.local.get(["bsab_schedule", SCHED_SNAP_KEY, SCHED_CHANGES_KEY]);
  const cache = store.bsab_schedule || {};
  // This refresh's view of the grid, on its own — the cache is a 21-day
  // union and can't tell you what disappeared.
  const snap = {};
  classes.forEach(c => {
    const wd = new Date((c.startDate || "") + "T00:00:00").getDay();
    const time = (c.startTime || "").slice(0, 5);
    if (!time || isNaN(wd)) return;
    // Keyed by class TYPE, not name: a class the studio renames keeps one
    // entry and the grid shows it once, under whatever it is called now.
    // Classes with no type id (one-off events) still key by name.
    const t = ClassTypes.of(c);
    const key = wd + "|" + time + "|" + (t ? "#" + t.id : c.className);
    const entry = { weekday: wd, time, className: t ? t.name : c.className, teacher: c.guideName || null };
    cache[key] = Object.assign({}, entry, { lastSeen: now });
    snap[key] = Object.assign({}, entry, { typeId: t ? t.id : null });
  });
  const TTL = 21 * 864e5;
  Object.keys(cache).forEach(k => { if (!cache[k].lastSeen || now - cache[k].lastSeen > TTL) delete cache[k]; });

  // Only diff a refresh that saw the whole window. A half-failed fetch would
  // read as the studio deleting half the timetable.
  const out = { bsab_schedule: cache };
  if (complete && Object.keys(snap).length) {
    const prevSnap = store[SCHED_SNAP_KEY] || null;
    const changes = diffSchedule(prevSnap, snap);
    if (changes.length) {
      const log = (store[SCHED_CHANGES_KEY] || [])
        .filter(c => now - (c.at || 0) < SCHED_CHANGES_DAYS * 864e5)
        .concat(changes.map(c => Object.assign({ at: now, seen: false }, c)))
        .slice(-SCHED_CHANGES_KEEP);
      out[SCHED_CHANGES_KEY] = log;
      const mine = await filterMyChanges(changes);
      if (mine.length) notifyScheduleChanges(cfg, mine);
    }
    out[SCHED_SNAP_KEY] = snap;
  }
  await chrome.storage.local.set(out);

  const slots = Object.values(cache).map(s => ({ weekday: s.weekday, time: s.time, className: s.className, teacher: s.teacher }));
  slots.sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time));
  return slots;
}

// Project each weekly rule's occurrences for the current subscription period
// AND a preview window into the next period (same length as the current
// one), with a status per occurrence, applying the shared monthly + daily
// caps chronologically across ALL rules. Returns { periodStart, periodEnd,
// nextPeriodStart, nextPeriodEnd, monthlyMax, monthlyRemaining, dailyMax,
// leftover, byRule: { ruleId: [ {date,time,status,period,...} ] } }.
// `leftover` is how many monthly credits are left AFTER every projected
// occurrence has been assigned a status — i.e. monthly credits that no
// recurring rule will consume before the period closes (0 if none, or if
// there's no subscription synced yet).
//
// NOTE: the real auto-book engine (resolveTargetDate/pollAll below) never
// checks subscription boundaries at all — it books any weekly occurrence up
// to ~6 weeks out the moment registration opens. This projection used to
// stop hard at periodEnd, which made the "My weekly slots" calendar hide
// next-period occurrences (e.g. a Saturday slot that falls on the 1st of
// next month) even though they WILL still be auto-booked. We now project
// one extra period so the UI reflects that reality. Next-period occurrences
// can't use a confirmed monthly balance (the renewal hasn't synced yet), so
// we assume it renews at the same monthlyMax and track it with a separate
// counter, flagged via `period: "next"` so the UI can render it as an
// unconfirmed preview rather than a locked-in booking.
async function computePlan(cfg) {
  const targets = (await getTargets()).filter(t => t.enabled !== false && t.mode === "weekly");
  const store = await chrome.storage.local.get(["bsab_subscription", "bsab_registrations"]);
  const subs = (store.bsab_subscription && store.bsab_subscription.items) || [];
  const regs = (store.bsab_registrations && store.bsab_registrations.items) || [];

  let monthlyMax = null, monthlyRemaining = null, periodEnd = null, periodStart = null;
  subs.forEach(s => {
    if (s.monthly && (monthlyMax == null || s.monthly.max > monthlyMax)) { monthlyMax = s.monthly.max; monthlyRemaining = s.monthly.remaining; periodStart = s.startDate || periodStart; }
    if (s.endDate && (!periodEnd || s.endDate > periodEnd)) periodEnd = s.endDate;
  });
  // Bonus / single-entry products (items without a monthly quota — the "+N" in
  // the popup badge) each add one bookable entry to the current period. The
  // server decides which product a booking actually consumes; for the
  // projection only the total capacity matters.
  const bonusEntries = subs.filter(s => !s.monthly && !s.isFrozen).length;
  const dailyMax = await getDailyLimit();

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const end = periodEnd ? new Date(periodEnd + "T23:59:59") : new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59);
  const start = periodStart ? new Date(periodStart + "T00:00:00") : new Date(today.getFullYear(), today.getMonth(), 1);

  // One extra cycle, the same length (in whole days) as the current period,
  // so next-period occurrences (e.g. next month's recurring slots) show up
  // as a preview instead of silently disappearing off the end of the grid.
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const periodLenDays = Math.round((endDay - startDay) / 864e5) + 1;
  const nextStart = new Date(end); nextStart.setDate(nextStart.getDate() + 1); nextStart.setHours(0, 0, 0, 0);
  const nextEnd = new Date(nextStart); nextEnd.setDate(nextEnd.getDate() + periodLenDays - 1); nextEnd.setHours(23, 59, 59, 999);

  const regFor = (ds, time) => regs.find(r => {
    if (!r.startAt) return false;
    const p = studioParts(r.startAt);   // compare in the studio's timezone, not the device's
    return p.date === ds && p.time === time;
  });

  const occ = [];
  targets.forEach(t => {
    for (let d = new Date(today); d <= nextEnd; d.setDate(d.getDate() + 1)) {
      if (d.getDay() !== Number(t.weekday)) continue;
      const ds = ymd(d);
      occ.push({
        ruleId: t.id, className: t.classFilter || "", date: ds, time: t.time,
        booked: (t.bookedDates || []).includes(ds), skipped: (t.skipDates || []).includes(ds),
        period: d <= end ? "current" : "next"
      });
    }
  });
  // One-time date rules (e.g. added by clicking a day in the calendar) also
  // consume balance and belong on the grid — include any within the window.
  const dateTargets = (await getTargets()).filter(t => t.enabled !== false && t.mode === "date" && t.date);
  dateTargets.forEach(t => {
    const dd = new Date(t.date + "T00:00:00");
    if (isNaN(dd) || dd < today || dd > nextEnd) return;
    occ.push({
      ruleId: t.id, className: t.classFilter || "", date: t.date, time: t.time,
      booked: (t.bookedDates || []).includes(t.date), skipped: (t.skipDates || []).includes(t.date),
      period: dd <= end ? "current" : "next"
    });
  });
  occ.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  let remaining;
  if (monthlyRemaining != null) remaining = monthlyRemaining + bonusEntries;  // plan balance + bonus entries
  else if (subs.length) remaining = bonusEntries;                             // only bonus/single-entry products
  else remaining = Infinity;                                                  // nothing synced yet — don't guess
  let nextRemaining = (monthlyMax == null) ? Infinity : monthlyMax; // best-guess renewal amount, unconfirmed until next period syncs
  const dayCount = {};
  occ.forEach(o => {
    // A skipped date booked again by hand is a booked lesson.
    if (o.skipped && !regFor(o.date, o.time)) { o.status = "skipped"; return; }
    // Registered counts as booked even if the rule hasn't recorded the date yet (booked by
    // hand or from another device): otherwise the lesson takes a second credit in the projection.
    if (o.booked || regFor(o.date, o.time)) {
      o.status = "booked";
      const r = regFor(o.date, o.time);
      if (r) { o.cancelActId = r.bookingActId; o.classId = r.classId; }
      dayCount[o.date] = (dayCount[o.date] || 0) + 1;
      return;
    }
    if ((dayCount[o.date] || 0) >= dailyMax) { o.status = "daily"; return; }  // day already allocated
    if (o.period === "current") {
      if (remaining <= 0) { o.status = "limit"; return; }                    // monthly cap reached
      o.status = "scheduled"; remaining--; dayCount[o.date] = (dayCount[o.date] || 0) + 1;
    } else {
      // Next period: no confirmed balance yet. Project it optimistically
      // (matching the real booking engine, which doesn't gate on this
      // either) but still respect the assumed renewal amount so the
      // preview doesn't over-promise indefinitely.
      if (nextRemaining <= 0) { o.status = "limit"; return; }
      o.status = "scheduled"; nextRemaining--; dayCount[o.date] = (dayCount[o.date] || 0) + 1;
    }
  });

  const byRule = {};
  occ.forEach(o => { (byRule[o.ruleId] = byRule[o.ruleId] || []).push(o); });
  const leftover = (remaining === Infinity) ? 0 : Math.max(0, remaining);
  return {
    periodStart: ymd(start), periodEnd: ymd(end),
    nextPeriodStart: ymd(nextStart), nextPeriodEnd: ymd(nextEnd),
    monthlyMax, monthlyRemaining, bonusEntries, dailyMax, leftover, byRule
  };
}

// ---------------------------------------------------------------------------
// Class history (past events) — powers the History dashboard.
// ClassHistory.php is a plain server-rendered page (not a JSON API), so we
// fetch+parse its HTML from INSIDE a boostapp tab (needed for the
// SameSite=Lax session cookie), one GET per month via
// ClassHistory.php?NextMonth=YYYY-MM&GetDay=YYYY-MM-01&GetUrl=<token>.
// Past months never change once the month is over, so they're cached forever
// in chrome.storage.local; only the current month is re-fetched each time.
// ---------------------------------------------------------------------------
function monthKey(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }

let HISTORY_INFLIGHT = null;
async function getHistoryStore() {
  const { bsab_history } = await chrome.storage.local.get("bsab_history");
  return bsab_history || { months: {}, backfillComplete: false, clientId: null };
}
async function setHistoryStore(store) {
  await chrome.storage.local.set({ bsab_history: store });
}

function historyDateToISO(dateStr) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateStr || "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

// Classifies the studio's free-text status label. Order matters: "late
// cancellation" also contains the generic "cancel" substring.
function classifyHistoryStatus(raw) {
  const s = String(raw || "");
  // Order matters: "לא הגיע" (no-show) contains "הגיע" (attended) as a
  // substring, and "ביטול מאוחר" (late cancel) contains "ביטול" (cancelled) —
  // check the more specific patterns first.
  if (/ביטול מאוחר|late.?cancel/i.test(s)) return "lateCancel";
  if (/לא הגיע|no.?show/i.test(s)) return "noShow";
  if (/הגיע|מומש|attended/i.test(s)) return "attended";
  if (/ביטול|cancel/i.test(s)) return "cancelled";
  return "other";
}

function normalizeHistoryRow(month, raw) {
  const date = historyDateToISO(raw.dateStr);
  if (!date) return null;
  return {
    date, weekday: new Date(date + "T00:00:00").getDay(), time: raw.time || "",
    className: raw.className || "(unnamed)", teacher: raw.teacher || "",
    studio: raw.studio || "", status: classifyHistoryStatus(raw.statusRaw),
    statusRaw: raw.statusRaw || "", month
  };
}

// Walk backward from `startYm`, one month per request, stopping after three
// consecutive empty months (a reasonable signal we've gone past the account's
// join date) or after `maxMonths` as a hard safety cap. Runs entirely inside
// the tab so all requests carry the session cookie. Requires at least 2
// months to have been checked before the empty-streak can end the walk, so a
// current month that's naturally sparse (just started) can't trigger a false
// stop on its own.
//
// Also captures #clientHeaderId's data-id from whichever page it can find it
// on — confirmed live that this header (and therefore the signed-in client
// id) renders on ClassHistory.php too, not just Home.php — so the caller can
// tell whether this cache still belongs to whoever is currently signed in.
//
// IMPORTANT: confirmed live that an UNAUTHENTICATED request to ClassHistory.php
// doesn't 401/403 — it silently 200s after redirecting to indexnew.php (the
// landing page), which naturally has zero ".content-boxed" rows and no
// #clientHeaderId. That's indistinguishable from "this month really had no
// classes" unless we explicitly check for the redirect, so we do — and treat
// it as a hard failure (stop immediately, report authFailed) rather than
// letting the walk run to completion thinking every month was just empty.
function fetchHistoryBackwardInPage(getUrl, startYm, maxMonths) {
  return (async () => {
    const out = {};
    let clientId = null;
    let [y, m] = startYm.split("-").map(Number);
    // errorStreak is separate from emptyStreak: a genuinely empty month is a
    // *successful* fetch with zero rows and should reset any error count, but
    // it must NOT reset emptyStreak's sibling meaning — repeated thrown
    // errors (timeouts, aborted requests, etc.) are a systemic failure, not
    // "we've walked past the account's join date", and must stop the walk
    // quickly rather than burning through all `maxMonths` one slow timeout
    // at a time (which is what left the page stuck on "Loading…" indefinitely
    // before this fix — each fetch had no timeout at all, so a single hung
    // request blocked the whole sync forever).
    let emptyStreak = 0, errorStreak = 0, months = 0, authFailed = false, networkFailed = false;
    while (months < maxMonths) {
      const ym = `${y}-${String(m).padStart(2, "0")}`;
      try {
        const url = `/ClassHistory.php?NextMonth=${ym}&GetDay=${ym}-01&GetUrl=${getUrl}`;
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 10000);
        let res;
        try {
          res = await fetch(url, { credentials: "include", signal: ctrl.signal });
        } finally {
          clearTimeout(timer);
        }
        if (res.redirected && !/ClassHistory\.php/i.test(res.url)) {
          authFailed = true;
          break; // signed out (or session not carried into this tab) — stop, don't cache this as "empty"
        }
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, "text/html");
        if (!clientId) {
          const header = doc.getElementById("clientHeaderId");
          if (header && header.dataset.id) clientId = header.dataset.id;
        }
        const rows = Array.from(doc.querySelectorAll(".content-boxed")).map(box => {
          const spans = Array.from(box.querySelectorAll("span"));
          const black = spans.filter(s => (s.className || "").includes("color-black")).map(s => s.textContent.trim());
          const grayDark = spans.filter(s => (s.className || "").includes("color-gray-dark")).map(s => s.textContent.trim()).filter(Boolean);
          const classNameSpan = spans.find(s => (s.className || "").includes("btn-light"));
          const plain = spans.filter(s => (s.className || "").trim() === "").map(s => s.textContent.trim()).filter(Boolean);
          return {
            dateStr: black[1] || "", time: black[2] || "",
            className: classNameSpan ? classNameSpan.textContent.trim() : "",
            studio: grayDark[0] || "", teacher: grayDark.length ? grayDark[grayDark.length - 1] : "",
            statusRaw: plain[0] || "", subscriptionRaw: plain[1] || ""
          };
        });
        out[ym] = rows;
        emptyStreak = rows.length ? 0 : emptyStreak + 1;
        errorStreak = 0;
      } catch (e) {
        out[ym] = null; emptyStreak = 0; errorStreak++; // network hiccup — don't treat as the "past join date" boundary
        if (errorStreak >= 3) { networkFailed = true; break; } // but 3 in a row is a systemic failure, not a fluke — stop
      }
      months++;
      if (emptyStreak >= 3 && months >= 2) break;
      m--; if (m < 1) { m = 12; y--; }
    }
    return { months: out, clientId, authFailed, networkFailed };
  })();
}

// Merges a { months, clientId, authFailed } fetch result into a history store
// in place. An auth failure never counts as a successful sync — it must not
// flip backfillComplete, or the extension would permanently believe "0
// classes" for an account it was never actually able to read.
function mergeHistoryResult(store, result) {
  if (!result || result.authFailed) return;
  const monthsMap = result.months;
  if (monthsMap && typeof monthsMap === "object") {
    Object.entries(monthsMap).forEach(([ym, rows]) => {
      if (rows === null) return; // fetch failed — leave cached value (if any) untouched
      store.months[ym] = { rows: rows.map(r => normalizeHistoryRow(ym, r)).filter(Boolean), fetchedAt: Date.now() };
    });
    // A network failure means the walk stopped early because of repeated
    // timeouts/errors, not because it reached the natural "no more history"
    // boundary — so whatever months WERE fetched are still good to cache,
    // but backfill must not be marked complete, or a later Resync would
    // never resume walking further back to fill in the rest.
    if (!result.networkFailed) store.backfillComplete = true;
  }
}

// Classifies a runInBoostTab result into a short reason string for storage /
// UI display, or null on success. Distinguishes "we positively saw a
// sign-out redirect" (authFailed) from "runInBoostTab couldn't even execute"
// (the ok:false shape returned by runInBoostTab's own error paths) — both
// used to collapse into the same silent `null` lastError, which is why a
// total execution failure looked identical to "nothing went wrong yet".
function classifyHistoryResult(result) {
  if (!result) return "no response from BoostApp tab";
  if (result.authFailed) return "auth";
  if (result.ok === false) return result.reason || "unknown failure";
  if (result.networkFailed) return "network";
  return null;
}

// First call does the full backward walk (one in-tab execution, natural
// early-stop); once backfilled, subsequent calls just refresh the current
// month (a single cheap request) — UNLESS the currently signed-in account
// (read from the same page's #clientHeaderId) no longer matches whoever this
// cache was built for, e.g. a different family member signed in, or a fresh
// account on the same browser. In that case the cached months belong to
// someone else, so we discard them and do a full re-walk for the new person
// instead of silently mixing two people's class history or appearing empty
// forever because the cheap 1-month path never repopulates the older months.
async function ensureHistoryFetched(cfg) {
  let store = await getHistoryStore();
  const curYm = monthKey(new Date());

  if (!store.backfillComplete) {
    const full = await runInBoostTab(fetchHistoryBackwardInPage, [cfg.getUrl, curYm, 36]);
    if (full && full.clientId) store.clientId = String(full.clientId);
    mergeHistoryResult(store, full);
    store.lastError = classifyHistoryResult(full);
    await setHistoryStore(store);
    return store;
  }

  const probe = await runInBoostTab(fetchHistoryBackwardInPage, [cfg.getUrl, curYm, 1]);
  const seenClientId = probe && probe.clientId ? String(probe.clientId) : null;

  if (seenClientId && store.clientId && store.clientId !== seenClientId) {
    store = { months: {}, backfillComplete: false, clientId: seenClientId };
    const full = await runInBoostTab(fetchHistoryBackwardInPage, [cfg.getUrl, curYm, 36]);
    mergeHistoryResult(store, full);
    store.lastError = classifyHistoryResult(full);
    await setHistoryStore(store);
    return store;
  }

  if (seenClientId && !store.clientId) store.clientId = seenClientId;
  mergeHistoryResult(store, probe);
  store.lastError = classifyHistoryResult(probe);
  await setHistoryStore(store);
  return store;
}

// ---------------------------------------------------------------------------
// Running authenticated calls IN A BOOSTAPP TAB
// The session cookie is SameSite=Lax, so background fetches aren't authenticated.
// We execute booking/cancel inside a boostapp.co.il tab (reusing an open one, or
// opening a hidden one) where same-site fetches DO carry the cookie.
// ---------------------------------------------------------------------------
function waitForTabComplete(tabId) {
  return new Promise(resolve => {
    let done = false;
    const finish = () => { if (done) return; done = true; chrome.tabs.onUpdated.removeListener(listener); resolve(); };
    const listener = (id, info) => { if (id === tabId && info.status === "complete") finish(); };
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId).then(t => { if (t && t.status === "complete") finish(); }).catch(finish);
    setTimeout(finish, 15000);
  });
}

// Logs to the service worker console (visible via chrome://extensions ->
// "service worker" -> Console) so failures here are diagnosable without
// having to catch a hidden tab that closes itself right after use.
function logRunTab(...args) { try { console.log("[Auto-Book]", ...args); } catch (e) {} }
function errRunTab(...args) { try { console.error("[Auto-Book]", ...args); } catch (e) {} }

// Runs `chrome.scripting.executeScript` in one specific tab, normalizing every
// outcome (thrown error, empty results, or a per-frame injection error) into
// either the injected function's real return value or a { ok:false, reason }
// failure shape — never a bare null/undefined that a caller could mistake for
// "ran fine, found nothing".
async function execInTab(tabId, func, args) {
  const results = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  logRunTab("executeScript results:", JSON.stringify(results));
  if (!results || !results.length) return { ok: false, reason: "executeScript returned no results" };
  if (results[0].result == null && results[0].error) {
    errRunTab("injected script errored:", results[0].error);
    return { ok: false, reason: "injected script error: " + (results[0].error.message || JSON.stringify(results[0].error)) };
  }
  return results[0].result != null ? results[0].result : { ok: false, reason: "injected script returned no result" };
}

// Defense-in-depth: fetchHistoryBackwardInPage already times out each of its
// own fetches, but this wraps the *entire* in-tab execution with an outer
// ceiling so that any other unforeseen hang (a stuck DOMParser call, a
// browser-specific quirk, executeScript itself never settling, etc.) can
// never leave the History page stuck on "Loading…" forever. Rejects with a
// plain Error, which the callers' existing try/catch already treats as a
// tab-execution failure (triggering the fresh-tab retry in runInBoostTab).
function execInTabWithTimeout(tabId, func, args, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`execInTab timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    execInTab(tabId, func, args).then(
      r => { if (!settled) { settled = true; clearTimeout(timer); resolve(r); } },
      e => { if (!settled) { settled = true; clearTimeout(timer); reject(e); } }
    );
  });
}

// ---------------------------------------------------------------------------
// Auth confirmation gate + cooldown (loop breaker)
//
// Problem this solves: after a long signed-out/idle period, the hidden tab's
// "complete" event fires BEFORE the site's own JS has finished restoring the
// session, so the injected action ran unauthenticated, failed with a generic
// reason, and the snipe/poll retry machinery opened another hidden tab —
// forever. The "short ping" was never long enough to confirm sign-in.
//
// Fix: before running any real action in a tab, positively confirm sign-in
// (waiting up to `timeoutMs` for the page to finish restoring the session).
// On failure, record it and refuse to open NEW hidden tabs for a cooldown
// period, until an in-page sync (content script on Home) proves sign-in again.
// ---------------------------------------------------------------------------
const AUTH_FAIL_COOLDOWN_MS = 10 * 60 * 1000;

// Injected into the BoostApp tab. Resolves { loggedIn } — polls until the
// signed-in header renders, or an authenticated probe succeeds, or timeout.
// An unauthenticated request to ClassHistory.php silently 200s after
// redirecting to the landing page (confirmed live), so the redirect is the
// negative signal; keep re-probing because the page's own JS may still be
// in the middle of restoring the session.
function confirmAuthInPage(timeoutMs) {
  return (async () => {
    const deadline = Date.now() + timeoutMs;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    for (;;) {
      const h = document.getElementById("clientHeaderId");
      if (h && h.dataset.id) return { loggedIn: true, how: "header" };
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        let res;
        try { res = await fetch("/ClassHistory.php", { credentials: "include", signal: ctrl.signal }); }
        finally { clearTimeout(t); }
        if (res && res.ok && !(res.redirected && !/ClassHistory\.php/i.test(res.url))) {
          return { loggedIn: true, how: "probe" };
        }
      } catch (e) { /* network hiccup — keep waiting until deadline */ }
      if (Date.now() >= deadline) return { loggedIn: false };
      await sleep(1500);
    }
  })();
}

async function inAuthFailCooldown() {
  const store = await chrome.storage.local.get(["bsab_authfail", "bsab_auth"]);
  if (store.bsab_auth && store.bsab_auth.loggedIn === true) return false; // sign-in re-proven since
  const f = store.bsab_authfail;
  return !!(f && f.at && (Date.now() - f.at) < AUTH_FAIL_COOLDOWN_MS);
}

async function recordAuthFail() {
  const store = await chrome.storage.local.get("bsab_auth");
  const prev = store.bsab_auth || {};
  await chrome.storage.local.set({
    bsab_authfail: { at: Date.now() },
    bsab_auth: { loggedIn: false, checkedAt: Date.now(), reason: "session expired — sign in on BoostApp", lastSync: prev.lastSync || null }
  });
  await updateBadgeAndTitle();
  // Notify only on the true->false transition so a broken session can't spam.
  if (prev.loggedIn === true) {
    notify("⚠️ Signed out of BoostApp", "Your session expired. Auto-booking is paused — open BoostApp and sign in again.");
  }
}

async function clearAuthFail() {
  try { await chrome.storage.local.remove("bsab_authfail"); } catch (e) {}
}

// Confirms sign-in in `tabId`; returns null when signed in, or an
// { ok:false, authFailed:true } result the caller should return as-is.
async function authGate(tabId, waitMs) {
  const gate = await execInTabWithTimeout(tabId, confirmAuthInPage, [waitMs], waitMs + 10000);
  if (gate && gate.loggedIn === false) {
    errRunTab("auth gate: could not confirm sign-in within", waitMs, "ms");
    await recordAuthFail();
    return { ok: false, authFailed: true, reason: "not signed in (session could not be confirmed)" };
  }
  await clearAuthFail();
  return null;
}

// ---------------------------------------------------------------------------
// Studio self-heal
//
// `companyNum` has always healed itself from `#clientHeaderId`'s
// data-companynum. The studio token (`getUrl`) never did — it only ever came
// from DEFAULT_CONFIG or from somebody typing it into Settings. For anyone
// outside the studio this extension was packaged for, that means the schedule
// is fetched for OUR studio while bookings go to THEIR account: the "it shows
// me a club I left years ago, and I can't switch" report.
//
// The catch found while probing the site: BoostApp echoes whatever `GetUrl` it
// is handed straight back into the page's own links (`/lessons.php` with no
// token renders its nav as `/Home.php?GetUrl=`). So a token read off a page we
// navigated is just our own value coming back, and adopting it would lock the
// wrong studio in permanently. Only a token that differs from the one we
// navigated with can have come from BoostApp's own routing.
//
// NAV_KEY remembers, per tab, the token this extension put in that tab's URL
// ("" for a studio-agnostic URL like indexnew.php, where nothing can echo).
//
// It lives in chrome.storage.session, NOT in a module-level Map: an MV3 service
// worker unloads when idle, and a worker that restarted between navigating a
// hidden tab and that tab's sync arriving would have no record of the token it
// sent. The echo guard would not fire, the echoed token would be adopted, and
// `studioConfirmed` would flip to true without a real studio ever having been
// seen — permanently closing the indexnew.php escape hatch for exactly the
// users (wrong token, cannot switch) this whole fix exists for.
// ---------------------------------------------------------------------------
const NAV_KEY = "bsab_navtokens";        // { "<tabId>": "<token we navigated with>" }
const navFallback = new Map();           // used only if storage.session is unavailable
function hasSession() { try { return !!(chrome.storage && chrome.storage.session); } catch (e) { return false; } }

async function markNav(tabId, token) {
  if (tabId == null) return;
  const tok = String(token || "");
  if (!hasSession()) { navFallback.set(String(tabId), tok); return; }
  try {
    const o = await chrome.storage.session.get(NAV_KEY);
    let m = o[NAV_KEY] || {};
    // Tabs are normally forgotten on close; cap anyway so a missed onRemoved
    // can't grow this without bound.
    if (Object.keys(m).length > 50) m = {};
    m[String(tabId)] = tok;
    await chrome.storage.session.set({ [NAV_KEY]: m });
  } catch (e) { navFallback.set(String(tabId), tok); }
}

// undefined = we have no record of navigating this tab (so the user did).
async function navTokenFor(tabId) {
  if (tabId == null) return undefined;
  const k = String(tabId);
  if (!hasSession()) return navFallback.get(k);
  try {
    const m = (await chrome.storage.session.get(NAV_KEY))[NAV_KEY] || {};
    if (Object.prototype.hasOwnProperty.call(m, k)) return m[k];
  } catch (e) {}
  return navFallback.get(k);
}

async function forgetNav(tabId) {
  const k = String(tabId);
  navFallback.delete(k);
  if (!hasSession()) return;
  try {
    const m = (await chrome.storage.session.get(NAV_KEY))[NAV_KEY] || {};
    if (Object.prototype.hasOwnProperty.call(m, k)) { delete m[k]; await chrome.storage.session.set({ [NAV_KEY]: m }); }
  } catch (e) {}
}
try { chrome.tabs.onRemoved.addListener(id => { forgetNav(id); }); } catch (e) {}

// Adopt the studio token from a page sync, when it can be trusted.
async function adoptStudio(p, tabId) {
  if (!p || !p.loggedIn) return;                       // signed-out pages prove nothing
  const echoed = await navTokenFor(tabId);
  // location.search is the strong source. Links are a fallback for the case
  // where BoostApp routes the user to their studio without putting the token
  // in the URL — safe only when we did not supply a token for it to echo.
  let tok = String(p.pageGetUrl || "").trim();
  if (!tok && !echoed) tok = String(p.linkGetUrl || "").trim();
  if (!/^[A-Za-z0-9]{6,32}$/.test(tok)) return;
  if (echoed === tok) return;                          // our own value, echoed back

  const cfg = await getConfig();
  if (cfg.getUrl === tok) {
    if (!cfg.studioConfirmed) await setConfig({ studioConfirmed: true });
    return;
  }
  await setConfig({ getUrl: tok, studioConfirmed: true });
  // Every cache below is scoped to one studio — the slot grid is keyed by class
  // type, registrations and subscription come from that studio's Home page — and
  // carrying any of it across a studio change is precisely what makes a switch
  // look like it never took. All three rebuild on the next refresh.
  // (bsab_history guards itself on clientId.)
  //
  // bsab_lesson_parts is deliberately NOT cleared. It is studio-scoped too, but
  // it is the one cache that cannot be rebuilt: the studio overwrites each
  // class's description daily, so a captured plan is unrecoverable once dropped.
  // Its keys are "<date> <time> <className>", so another studio's entries sit
  // alongside rather than collide. Keeping stale rows is cheap; losing real ones
  // is permanent.
  try {
    await chrome.storage.local.remove(["bsab_schedule", "bsab_registrations", "bsab_subscription", WINDOW_KEY]);
  } catch (e) {}
  logRunTab("studio changed -> GetUrl", tok, "— studio-scoped caches cleared");
}

async function runInBoostTab(func, args) {
  const cfg = await getConfig();
  let tab;
  try {
    const tabs = await chrome.tabs.query({ url: "https://app.boostapp.co.il/*" });
    // A reused tab must be a live, non-discarded document at the right host.
    // Brave/Chrome can discard inactive background tabs to save memory —
    // tabs.query still reports the discarded tab's last-known URL, but its
    // content isn't actually injectable, which surfaces as a misleading
    // "manifest must request permission" error rather than anything about
    // discarding. Skip those and treat it as if no tab were found.
    tab = tabs.find(t => t && !t.discarded && t.url && /^https:\/\/app\.boostapp\.co\.il\//.test(t.url));
  } catch (e) {
    errRunTab("tabs.query failed:", e);
    return { ok: false, reason: "tabs.query failed: " + e };
  }
  let created = false;
  if (!tab) {
    // Loop breaker: a recent, unresolved auth failure means opening yet
    // another hidden tab would just fail the same way — don't. (Only gates
    // NEW hidden tabs; an existing user tab is still checked below, since
    // the user may have signed back in there.)
    if (await inAuthFailCooldown()) {
      logRunTab("skipping hidden tab: auth-fail cooldown active, waiting for sign-in");
      return { ok: false, authFailed: true, reason: "signed out — waiting for you to sign in to BoostApp" };
    }
    try {
      tab = await chrome.tabs.create({ url: `https://app.boostapp.co.il/lessons.php?GetUrl=${cfg.getUrl}`, active: false });
      await markNav(tab && tab.id, cfg.getUrl);   // ours — anything it reports back is an echo
      created = true;
      logRunTab("created hidden tab", tab && tab.id);
      await waitForTabComplete(tab.id);
    } catch (e) {
      errRunTab("tabs.create failed:", e);
      return { ok: false, reason: "tabs.create failed: " + e };
    }
  } else {
    logRunTab("reusing existing BoostApp tab", tab.id, tab.url);
  }
  if (!tab || !tab.id) {
    errRunTab("no valid tab to run in", tab);
    return { ok: false, reason: "no valid BoostApp tab" };
  }
  try {
    // Positively confirm sign-in BEFORE running the real action, giving a
    // freshly created tab enough time for the site's own JS to restore an
    // idle session (the old fixed "ping" closed the tab before that could
    // happen). A reused user tab gets a short check — it's already loaded.
    const denied = await authGate(tab.id, created ? 25000 : 5000);
    if (denied) return denied;
    // 2-minute outer backstop — see execInTabWithTimeout's comment. The
    // realistic worst case (per-fetch 10s timeout x up to 3 consecutive
    // failures before fetchHistoryBackwardInPage gives up) is well under
    // this; it exists purely so an unforeseen hang can never block forever.
    return await execInTabWithTimeout(tab.id, func, args, 120000);
  } catch (e) {
    errRunTab("executeScript threw:", e);
    // The tab may have been discarded, closed, or navigated away between the
    // query above and this injection — fall back to one fresh, disposable
    // tab rather than surfacing a failure that a simple retry could resolve.
    if (!created) {
      logRunTab("retrying in a fresh tab after failure on the reused one");
      let freshTab;
      try {
        freshTab = await chrome.tabs.create({ url: `https://app.boostapp.co.il/lessons.php?GetUrl=${cfg.getUrl}`, active: false });
        await markNav(freshTab && freshTab.id, cfg.getUrl);
        await waitForTabComplete(freshTab.id);
        const deniedFresh = await authGate(freshTab.id, 25000);
        if (deniedFresh) return deniedFresh;
        return await execInTabWithTimeout(freshTab.id, func, args, 120000);
      } catch (e2) {
        errRunTab("retry with a fresh tab also failed:", e2);
        return { ok: false, reason: "could not run in BoostApp tab (after retry): " + e2 };
      } finally {
        if (freshTab) { try { await chrome.tabs.remove(freshTab.id); } catch (e3) {} }
      }
    }
    return { ok: false, reason: "could not run in BoostApp tab: " + e };
  } finally {
    if (created) { try { await chrome.tabs.remove(tab.id); } catch (e) {} }
  }
}

// Refresh subscription + upcoming registrations by briefly loading the Home
// page in a hidden tab — the content script there re-syncs both into storage.
async function syncHome() {
  const cfg = await getConfig();
  let tab;
  try {
    tab = await chrome.tabs.create({ url: `https://app.boostapp.co.il/Home.php?GetUrl=${cfg.getUrl}`, active: false });
    await markNav(tab && tab.id, cfg.getUrl);
  } catch (e) { return false; }
  await new Promise(resolve => {
    let done = false;
    const finish = () => { if (done) return; done = true; chrome.runtime.onMessage.removeListener(listener); resolve(); };
    // Wait for a sync that actually carried the events widget (eventsReady),
    // so the hidden/throttled tab has time to render before we close it.
    // Ceiling must exceed the content script's own ~30s give-up so the tab
    // isn't closed while the page is still restoring an idle session.
    const listener = (m) => { if (m && m.cmd === "syncFromPage" && m.payload && m.payload.eventsReady) finish(); };
    chrome.runtime.onMessage.addListener(listener);
    setTimeout(finish, 33000);
  });
  try { await chrome.tabs.remove(tab.id); } catch (e) {}
  return true;
}

// These two run INSIDE the page (serialized into the tab), so they authenticate.
function bookInPage(companyNum, classId) {
  return (async () => {
    const URL = "/controllerAction/OrderClasses.php";
    const post = (b) => fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(b) }).then(r => r.json());
    const po = await post({ sessionRequire: false, action: "getPurchaseOptions", classStudioDateId: Number(classId), companyNum: Number(companyNum), withOutUserMemberShip: false, orderType: 1 });
    const d = (po && po.data) || {};
    const active = (((d.membershipsData || {}).userSubscriptions || {}).active) || [];
    if (!po || !po.success || !d.classStudioActId) return { ok: false, reason: (po && po.message) ? po.message : "registration not open / not signed in" };
    if (!active.length) return { ok: false, reason: "no active membership" };
    const reg = await post({ action: "registerToClassWithClientActivity", companyNum: String(companyNum), classStudioActId: Number(d.classStudioActId), clientActivityId: Number(active[0].id) });
    const ok = !!(reg && (reg.success || (reg.data && reg.data.success)));
    // A "success" is not always a seat. When the counter shows a free spot but
    // BoostApp is holding it for people already on the waiting list (someone
    // cancelled), or the last spot goes between our check and this call, the
    // same request can put us at the end of the waiting list instead. The
    // reply's exact shape for that case was never captured, so look for the
    // waiting-list wording and status names the app bundle uses, in the
    // reply's text fields and in any truthy "wait"-named flag.
    const data = (reg && reg.data) || {};
    const texts = [data.text, data.message, data.title, data.status, reg && reg.message, reg && reg.status]
      .filter(v => typeof v === "string").join(" ");
    const flag = Object.keys(data).some(k => /wait/i.test(k) && data[k] === true);
    const waitlisted = ok && (flag || /המתנה|waiting|wait ?list|BOOKED_AS_WAITING/i.test(texts));
    return { ok, waitlisted, msg: data.text || data.message || "", classStudioActId: d.classStudioActId };
  })();
}

function cancelInPage(companyNum, classStudioActId) {
  return (async () => {
    const URL = "/controllerAction/OrderClasses.php";
    const post = (b) => fetch(URL, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(b) }).then(r => r.json());
    const r = await post({ action: "cancelBookingToClass", companyNum: Number(companyNum), classStudioActId: Number(classStudioActId), actStatus: 1 });
    return { ok: !!(r && r.success), msg: (r && r.data && r.data.message) || "" };
  })();
}

// ---------------------------------------------------------------------------
// Lessons that were booked and then cancelled (25 Dec 2026).
// A rule remembers the dates it booked (bookedDates), and the screens show such
// a date as Booked even without a BoostApp registration, so a fresh booking
// shows at once. A cancelled lesson has to leave that memory, or it stays
// Booked until its day passes and can't be booked again.
// ---------------------------------------------------------------------------
/** The booking of target `t` on `ds` is over. Returns the updated target, or
 *  null when it was a one-date rule, which has nothing left to do. A weekly rule
 *  skips the date: the member gave it up, so Auto-book must not take it again. */
function releaseBooking(t, ds) {
  if (t.mode === "date") return null;
  const out = Object.assign({}, t, {
    bookedDates: (t.bookedDates || []).filter(d => d !== ds),
    skipDates: [...new Set((t.skipDates || []).concat(ds))]
  });
  if (t.lastBookedDate === ds) { out.lastBookedDate = null; out.lastBookedActId = null; }
  if (t.lastResult && t.lastResult.date === ds) out.lastResult = { date: ds, kind: "cancelled", msg: "", at: Date.now() };
  if (t.info && t.info.resolvedDate === ds) out.info = null;   // worked out again on the next check
  return out;
}

// Cancelled from Auto-Book: BoostApp said yes, so don't wait for the Home page.
async function bookingCancelled(actId) {
  const { bsab_registrations: regs } = await chrome.storage.local.get("bsab_registrations");
  const items = (regs && regs.items) || [];
  const reg = items.find(r => r.bookingActId != null && String(r.bookingActId) === String(actId));
  if (!reg) return;
  const left = items.filter(r => r !== reg);
  await chrome.storage.local.set({ bsab_registrations: Object.assign({}, regs, { items: left, empty: !left.length }) });
  if (!reg.startAt) return;
  const p = studioParts(reg.startAt), wd = new Date(p.date + "T12:00:00Z").getUTCDay();
  const name = String(reg.className || "").toLowerCase();
  const targets = await getTargets();
  const next = targets.map(t => {
    if (t.time !== p.time) return t;
    if ((t.bookedDates || []).includes(p.date)) return releaseBooking(t, p.date);
    // Booked by hand in a weekly slot: Auto-book would take the free spot right back.
    const mine = t.mode === "date" ? t.date === p.date : Number(t.weekday) === wd;
    return mine && name.includes(String(t.classFilter || "").toLowerCase()) ? releaseBooking(t, p.date) : t;
  });
  if (next.some((t, i) => t !== targets[i])) await setTargets(next.filter(Boolean));
}

// The other way round: BoostApp lists a booking the rule doesn't know (booked by
// hand, by the studio, or after a "limit" / waiting-list reply had skipped the date).
// The rule has to remember it: once the lesson starts, Home drops it, and a date still
// in skipDates showed the lesson the member was in as Skipped (1 Jan 2027).
async function rememberListedBookings(items) {
  const regs = (items || []).filter(r => r.startAt).map(r => Object.assign({ r }, studioParts(r.startAt)));
  const targets = await getTargets();
  const next = targets.map(t => {
    if (!t.time || (t.mode !== "date" && t.recurrence === "once")) return t;   // "only once" has its own path: attemptBook
    const want = String(t.classFilter || "").toLowerCase(), lr = t.lastResult || {};
    const add = regs.filter(x => x.time === t.time &&
      (t.mode === "date" ? x.date === t.date : new Date(x.date + "T12:00:00Z").getUTCDay() === Number(t.weekday)) &&
      String(x.r.className || "").toLowerCase().includes(want) &&
      !((t.bookedDates || []).includes(x.date) && !(t.skipDates || []).includes(x.date)) &&
      // Queued by Auto-Book and the row still reads like a queue: not a seat yet.
      !(lr.date === x.date && lr.kind === "waitlisted" && /המתנה|ממתין|waiting|wait ?list/i.test(`${x.r.text || ""} ${x.r.cancellation || ""}`))
    ).map(x => x.date);
    if (!add.length) return t;
    console.log("[Auto-Book] booking found on Home, remembered:", add.join(" "), t.time, t.classFilter || "", (t.skipDates || []).some(d => add.includes(d)) ? "(was skipped: " + (lr.kind || "-") + ")" : "");
    return Object.assign({}, t, {
      bookedDates: [...new Set((t.bookedDates || []).concat(add))],
      skipDates: (t.skipDates || []).filter(d => !add.includes(d))
    });
  });
  if (next.some((t, i) => t !== targets[i])) await setTargets(next);
}

// Cancelled elsewhere (BoostApp's own app, the studio, another device): a booked
// lesson still ahead that BoostApp's Home no longer lists. Only on a list that is
// sure to be complete, and never for a booking made while that page was loading.
const BOOKING_SETTLE_MS = 2 * 60e3;
// Home also stops listing a lesson around its start. Too close to call it a
// cancellation: the lesson keeps Booked, and History tells what happened after.
const START_GRACE_MS = 60 * 60e3;
async function dropCancelledBookings(p) {
  const ev = p.events;
  if (!p.loggedIn || !p.eventsReady || !ev || !ev.sure) return;
  const items = ev.items || [];
  if (items.some(r => !r.startAt)) return;
  const listed = new Set(items.map(r => { const s = studioParts(r.startAt); return s.date + " " + s.time; }));
  const at = p.syncedAt || Date.now();
  const targets = await getTargets();
  const next = targets.map(t => {
    let out = t;
    (t.bookedDates || []).forEach(ds => {
      if (!out || !t.time || studioTimeMs(ds, t.time + ":00") - START_GRACE_MS <= at || listed.has(ds + " " + t.time)) return;
      const lr = t.lastResult;
      if (lr && lr.date === ds && lr.at > at - BOOKING_SETTLE_MS) return;
      console.log("[Auto-Book] booking no longer on Home, released:", ds, t.time, t.classFilter || "");
      out = releaseBooking(out, ds);
    });
    return out;
  });
  if (next.some((t, i) => t !== targets[i])) await setTargets(next.filter(Boolean));
}

// ---------------------------------------------------------------------------
// Booking attempt for one target (executes in a BoostApp tab).
// ---------------------------------------------------------------------------
function classifyFail(reason) {
  const r = String(reason || "");
  if (/כבר משובץ|already (assigned|register)/i.test(r)) return "already";
  if (/מגבל|limit/i.test(r)) return "limit";
  if (/OpenOrder|open to order|cant order now/i.test(r)) return "notopen";
  return "other";
}

async function attemptBook(cfg, target, info) {
  if (!info.classId) return { ok: false, msg: "class not found" };
  if ((target.bookedDates || []).includes(info.resolvedDate)) return { ok: false, kind: "already", msg: "already booked this date" };

  const res = await runInBoostTab(bookInPage, [cfg.companyNum, info.classId]);
  if (!res) return { ok: false, msg: "could not run booking" };
  const now = Date.now();

  if (res.authFailed) {
    // Signed out — a retry can only succeed after the user signs in again,
    // so report a distinct kind that STOPS the retry loops (snipe/poll)
    // instead of being classified as a transient "keep watching" failure.
    await updateTarget(target.id, { lastResult: { date: info.resolvedDate, kind: "auth", msg: "signed out of BoostApp", at: now } });
    return { ok: false, kind: "auth", msg: "Signed out of BoostApp — sign in again to resume auto-booking" };
  }

  if (res.ok && res.waitlisted) {
    // On the waiting list, not booked. Don't record the date as booked (the
    // popup would say "✅ booked") — skip it instead, so we stop retrying a
    // date BoostApp already has us queued for, and say plainly what happened.
    await updateTarget(target.id, {
      skipDates: (target.skipDates || []).concat(info.resolvedDate),
      lastResult: { date: info.resolvedDate, kind: "waitlisted", msg: res.msg || "", at: now }
    });
    const L = TOOLTIP_I18N[cfg.lang] || TOOLTIP_I18N.en;
    notify(L.waitTitle, `${info.className} · ${target.time} · ${info.resolvedDate}\n${L.waitBody}${res.msg ? "\n" + res.msg : ""}`);
    try { await syncHome(); } catch (e) {}
    return { ok: false, kind: "waitlisted", msg: L.waitTitle };
  }

  if (res.ok) {
    const bookedDates = (target.bookedDates || []).concat(info.resolvedDate);
    const patch = {
      bookedDates, lastBookedDate: info.resolvedDate, lastBookedActId: res.classStudioActId,
      lastResult: { date: info.resolvedDate, kind: "booked", msg: res.msg || "", at: now }
    };
    if (target.recurrence === "once") patch.enabled = false;   // 'once' rule complete
    await updateTarget(target.id, patch);
    // Seasonal themes (signed 15 Dec 2026): the theme's greeting under the booking.
    let greet = "";
    try { if (typeof AbSeasons !== "undefined") greet = AbSeasons.bookingGreeting(cfg); } catch (e) {}
    notify("✅ Booked!", `${info.className} · ${target.time} · ${info.resolvedDate}${greet ? "\n" + greet : ""}\n${res.msg || ""}`);
    try { await syncHome(); } catch (e) {}
    try { await gcalSync(); } catch (e) {}   // drop the placeholder now, while the booking job is still awake
    return { ok: true, kind: "booked", msg: res.msg };
  }

  const reason = res.reason || res.msg || "booking failed";
  const kind = classifyFail(reason);

  if (kind === "already") {
    // Already registered (e.g. booked directly on the site) — treat this
    // occurrence as handled so we stop retrying and advance to next week.
    const patch = {
      bookedDates: (target.bookedDates || []).concat(info.resolvedDate),
      lastResult: { date: info.resolvedDate, kind: "already", msg: "Already registered for this class", at: now }
    };
    if (target.recurrence === "once") patch.enabled = false;
    await updateTarget(target.id, patch);
    return { ok: false, kind, msg: "You're already registered for this class" };
  }
  if (kind === "limit") {
    // Daily/subscription limit — skip this occurrence so we don't hammer it.
    await updateTarget(target.id, {
      skipDates: (target.skipDates || []).concat(info.resolvedDate),
      lastResult: { date: info.resolvedDate, kind: "limit", msg: reason, at: now }
    });
    return { ok: false, kind, msg: "Subscription limit reached (often: you already have a lesson that day)" };
  }
  // notopen / other: keep watching; just record what happened.
  await updateTarget(target.id, { lastResult: { date: info.resolvedDate, kind, msg: reason, at: now } });
  return { ok: false, kind, msg: reason };
}

// ---------------------------------------------------------------------------
// Tight "snipe" loop — bounded fast retry around the open moment.
// Service worker stays alive while async fetches are in flight.
// ---------------------------------------------------------------------------
async function snipe(targetId) {
  const cfg = await getConfig();
  // Don't fire blind if signed out — warn and bail.
  if (!(await hasSessionCookie())) {
    await verifyAuth(cfg);
    notify("⚠️ Snipe skipped — signed out", "Registration was about to open but you're not signed in to BoostApp.");
    return;
  }
  const deadline = Date.now() + 90 * 1000; // try for up to 90s
  while (Date.now() < deadline) {
    const targets = await getTargets();
    const target = targets.find(t => t.id === targetId);
    if (!target || !target.enabled) return;
    const info = await enrichTarget(cfg, target);
    if (info.status === "open") {
      const r = await attemptBook(cfg, target, info);
      if (r.ok) return;
      if (r.kind === "auth") return; // signed out — retrying can't help; stop the loop
    } else if (info.status === "full") {
      // No spots at the open moment. Stop sniping; periodic poll keeps watching.
      if (info.resolvedDate) await gcalMarkOutcome(info.resolvedDate, target.time, "full");
      notify("⚠️ Class full at open", `${info.className} · ${target.time} is full (${info.registered}/${info.capacity}).`);
      return;
    } else if (["passed", "not-found", "done", "none"].includes(info.status)) {
      return;
    }
    await sleep(1500);
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ---------------------------------------------------------------------------
// Periodic poll — enrich all targets, auto-book any that are open, and
// schedule precise snipe alarms for targets whose open moment is near.
// ---------------------------------------------------------------------------
async function pollAll() {
  const cfg = await getConfig();
  const targets = await getTargets();

  // Periodic sign-in verification.
  const auth = await verifyAuth(cfg);

  for (const target of targets) {
    if (!target.enabled) continue;
    let info;
    try { info = await enrichTarget(cfg, target); }
    catch (e) { continue; }

    if (!info.found) continue;

    if (info.status === "full" && info.resolvedDate && info.openAt && Date.now() >= info.openAt) {
      await gcalMarkOutcome(info.resolvedDate, target.time, "full");
    }

    // schedule a precise one-shot alarm just before the open moment
    if (info.status === "waiting" && info.openAt) {
      const lead = (cfg.snipeWindowMin || 5) * 60 * 1000;
      if (info.openAt - Date.now() <= lead) {
        chrome.alarms.create(`snipe:${target.id}`, { when: info.openAt - 3000 });
      }
    }

    // if it's already open right now and auto-book is on, grab it immediately
    if (cfg.autoBook && auth.loggedIn && info.status === "open") {
      try { await attemptBook(cfg, target, info); } catch (e) {}
    }
  }
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
function notify(title, message) {
  try {
    chrome.notifications.create({
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title,
      message: message || ""
    });
  } catch (e) { /* notifications optional */ }
}

// ---------------------------------------------------------------------------
// Alarms wiring
// ---------------------------------------------------------------------------
async function ensurePollAlarm() {
  const cfg = await getConfig();
  chrome.alarms.create("poll", { periodInMinutes: Math.max(1, Number(cfg.pollMinutes) || 1) });
  if (GITHUB_REPO) chrome.alarms.create(UPDATE_CHECK_ALARM, { periodInMinutes: 24 * 60, delayInMinutes: 1 });
  // Fitbit lesson sync backstop: every 6h catches anything the per-lesson
  // alarms missed (attendance marked very late, browser closed at T+65, …).
  chrome.alarms.create("fitbitSync", { periodInMinutes: 6 * 60, delayInMinutes: 5 });
  chrome.alarms.create(GCAL_ALARM, { periodInMinutes: 60, delayInMinutes: 3 });   // calendar placeholders
  // Primary path: one-shot alarms ~5min after each booked lesson ends.
  scheduleFitbitLessonAlarms();
  // Lesson plan capture (plans.js): 3-hourly backstop + per-lesson alarms.
  chrome.alarms.create("planCapture", { periodInMinutes: 3 * 60, delayInMinutes: 2 });
  schedulePlanAlarms();
  scheduleMorningPlanAlarm();
}

// One-shot syncs right after each booked lesson ends, so workouts appear in
// Fitbit ~5 minutes after class instead of waiting for the 6h backstop alarm.
// Reads the registrations cache (kept fresh by the Home/content-script sync),
// which includes lessons booked outside the extension too. Two alarms per
// lesson: end+5min, plus a retry at end+50min in case the studio marks
// attendance late — the lesson-key dedup makes the retry a no-op when the
// first attempt already logged it.
const FITBIT_LESSON_ALARM_PREFIX = "fitbitLesson:";
async function scheduleFitbitLessonAlarms() {
  try {
    const st = await getFitbitState();
    const all = await chrome.alarms.getAll();
    const existing = new Set(all.filter(a => a.name.startsWith(FITBIT_LESSON_ALARM_PREFIX)).map(a => a.name));
    if (!fitbitConnected(st) || st.autoSync === false) {
      for (const name of existing) chrome.alarms.clear(name);
      return;
    }
    const { bsab_registrations } = await chrome.storage.local.get("bsab_registrations");
    const items = (bsab_registrations && bsab_registrations.items) || [];
    const durMs = Math.max(5, Number(st.durationMin) || 60) * 60 * 1000;
    const now = Date.now();
    items.forEach(r => {
      if (!r.startAt) return;
      const endMs = r.startAt + durMs;
      [endMs + 5 * 60 * 1000, endMs + 50 * 60 * 1000].forEach((when, i) => {
        const name = FITBIT_LESSON_ALARM_PREFIX + r.startAt + ":" + i;
        if (when > now && !existing.has(name)) chrome.alarms.create(name, { when });
      });
    });
  } catch (e) { errRunTab("scheduleFitbitLessonAlarms failed:", e); }
}

// Refreshes history (via the auth-gated hidden-tab path — no-ops quietly if
// signed out) and pushes any new attended lessons to Fitbit. Used by the
// periodic alarm and fire-and-forget after user-driven history refreshes.
async function fitbitAutoSync(freshStore) {
  try {
    const st = await getFitbitState();
    if (!fitbitConnected(st) || st.autoSync === false) return;
    let store = freshStore;
    if (!store) {
      const cfg = await getConfig();
      try { store = await ensureHistoryFetched(cfg); } catch (e) { store = await getHistoryStore(); }
    }
    await fitbitSyncLessons(store);
  } catch (e) {
    errRunTab("fitbitAutoSync failed:", e);
  }
}

// On load: default to NOT connected until validated (badge shows "!").
async function initOnLoad() {
  await migrateSchema();
  await chrome.storage.local.set({ bsab_auth: { loggedIn: false, checkedAt: Date.now(), reason: "Open BoostApp Home to validate connection" } });
  await updateBadgeAndTitle();
  await ensurePollAlarm();
}
chrome.runtime.onInstalled.addListener((details) => {
  initOnLoad();
  if (details && details.reason === "update") {
    const v = chrome.runtime.getManifest().version;
    notify("Auto-Book updated", `Now running v${v}. See the changelog for what's new.`);
  }
});
chrome.runtime.onStartup.addListener(initOnLoad);

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "poll") {
    await pollAll();
  } else if (alarm.name === UPDATE_CHECK_ALARM) {
    await checkForUpdate();
  } else if (alarm.name === "fitbitSync") {
    await fitbitAutoSync();
    await scheduleFitbitLessonAlarms();
  } else if (alarm.name.startsWith(FITBIT_LESSON_ALARM_PREFIX)) {
    await fitbitAutoSync();
  } else if (alarm.name === "planCapture" || alarm.name === "planMorning" || alarm.name.startsWith(LP_ALARM_PREFIX)) {
    await planCaptureTick();
    await dayPlanTick();   // day plans + look-ahead log (next 7 days)
    await schedulePlanAlarms();
  } else if (alarm.name.startsWith("snipe:")) {
    await snipe(alarm.name.slice("snipe:".length));
  } else if (alarm.name === GCAL_ALARM || alarm.name === GCAL_SOON_ALARM) {
    await gcalSync();
  }
});

// ---------------------------------------------------------------------------
// Messaging (popup <-> background)
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Invite a friend (signed 7 Dec 2026). Format and message text: invite.js.
//
// Sending: inviteMake turns lessons the popup/app picked into a link + text.
// Receiving: a tab that opens an invite link is swapped for invite.html (the
// extension already holds "tabs", so no new permission); the app hands the
// link to its Invite screen. inviteCheck says, per lesson, what THIS member's
// Auto-Book would do; inviteAdd adds the ones they tick, as ordinary slots.
// Nothing is booked without that tap, and the link never changes the studio.
// ---------------------------------------------------------------------------
const STUDIO_NAMES = { "256826": "Training Harmony" };   // studios we know by name
function wdOfDate(ds) { return new Date(ds + "T12:00:00Z").getUTCDay(); }
async function typeIdFor(className, weekday, time) {
  const t = ClassTypes.of(className);
  if (t && !t.generic) return t.id;
  const o = await chrome.storage.local.get(SCHED_SNAP_KEY);
  const snap = o[SCHED_SNAP_KEY] || {};
  const k = Object.keys(snap).find(k => { const e = snap[k]; return e && e.weekday === weekday && e.time === time && String(e.className).toLowerCase() === String(className).toLowerCase(); });
  return k ? (snap[k].typeId || null) : null;
}
// msg: { lessons:[{date,time,className,classId}], weekly:[{weekday,time,className}], name, lang }
async function inviteMake(msg) {
  const cfg = await getConfig();
  const lessons = (msg.lessons || []).slice(0, 40), weekly = (msg.weekly || []).slice(0, 14);
  const l = [], w = [];
  for (const x of lessons) l.push([x.date, String(x.time).slice(0, 5), await typeIdFor(x.className, wdOfDate(x.date), String(x.time).slice(0, 5)), String(x.className || "").slice(0, 80), x.classId ? Number(x.classId) : null]);
  for (const x of weekly) w.push([Number(x.weekday), String(x.time).slice(0, 5), await typeIdFor(x.className, Number(x.weekday), String(x.time).slice(0, 5)), String(x.className || "").slice(0, 80)]);
  l.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
  w.sort((a, b) => (a[0] - b[0]) || a[1].localeCompare(b[1]));
  const lang = Invite.LANGS.includes(msg.lang) ? msg.lang : (Invite.LANGS.includes(cfg.lang) ? cfg.lang : "en");
  const p = { v: 1, s: { c: String(cfg.companyNum), g: String(cfg.getUrl || ""), n: STUDIO_NAMES[String(cfg.companyNum)] || "" },
              l, w, f: String(msg.name || "").trim().slice(0, 40), h: lang, x: Invite.expires(l) };
  if (!l.length && !w.length) return { ok: false, error: "empty" };
  const url = Invite.encode(p);
  const sex = bodySex(await getBody());
  return { ok: true, url, text: Invite.text(Invite.clean(p), url, { lang, sex }), lang, sex };
}
// What can be shared: your lessons for the next 31 days (booked, and what your
// slots will book) plus your weekly slots.
async function inviteCandidates() {
  const targets = await getTargets();
  const { bsab_registrations } = await chrome.storage.local.get("bsab_registrations");
  const regs = (bsab_registrations && bsab_registrations.items) || [];
  const now = Date.now(), today = studioParts(now).date;
  const addD = (ds, n) => { const d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const last = addD(today, 30);
  const seen = new Map();
  const put = (x) => { const k = x.date + " " + x.time; if (!seen.has(k) || x.booked) seen.set(k, x); };
  regs.forEach(r => { if (!r.startAt || r.startAt <= now) return; const p = studioParts(r.startAt); if (p.date > last) return;
    put({ date: p.date, time: p.time, className: r.className || r.text || "", classId: r.classId || null, booked: true }); });
  targets.filter(t => t.enabled !== false).forEach(t => {
    const name = t.classFilter || (t.info && t.info.className) || "";
    if (!name) return;
    if (t.mode === "date") { if (t.date >= today && t.date <= last && studioTimeMs(t.date, t.time) > now) put({ date: t.date, time: t.time, className: name, classId: (t.info && t.info.resolvedDate === t.date && t.info.classId) || null }); return; }
    if (t.mode !== "weekly") return;
    if (t.recurrence === "once") { const d = t.info && t.info.resolvedDate; if (d && !(t.bookedDates || []).length && d <= last && studioTimeMs(d, t.time) > now) put({ date: d, time: t.time, className: name, classId: t.info.classId || null }); return; }
    for (let i = 0; i <= 30; i++) {
      const d = addD(today, i);
      if (wdOfDate(d) !== Number(t.weekday) || (t.skipDates || []).includes(d) || studioTimeMs(d, t.time) <= now) continue;
      put({ date: d, time: t.time, className: name, classId: (t.info && t.info.resolvedDate === d && t.info.classId) || null });
    }
  });
  const lessons = [...seen.values()].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const weekly = targets.filter(t => t.enabled !== false && t.mode === "weekly" && t.recurrence !== "once" && (t.classFilter || (t.info && t.info.className)))
    .map(t => ({ weekday: Number(t.weekday), time: t.time, className: t.classFilter || t.info.className }))
    .sort((a, b) => (a.weekday - b.weekday) || a.time.localeCompare(b.time));
  return { ok: true, today, lessons, weekly };
}
// The sender's first name, for the share sheet's name field.
async function inviteDefaults() {
  const { bsab_client } = await chrome.storage.local.get("bsab_client");
  const first = String((bsab_client && bsab_client.name) || "").trim().split(/\s+/)[0] || "";
  const cfg = await getConfig();
  return { ok: true, name: first.slice(0, 40), lang: cfg.lang || "en", sex: bodySex(await getBody()), studio: STUDIO_NAMES[String(cfg.companyNum)] || "" };
}
// What would happen to each lesson for THIS member.
// status: open | full | wait | mine | past | gone | moved ; weekly rows: slot | mine
async function inviteCheck(link) {
  const d = Invite.decode(link);
  if (!d.ok) return { ok: false, why: d.why };
  const p = d.p, cfg = await getConfig();
  const auth = (await chrome.storage.local.get("bsab_auth")).bsab_auth || {};
  const sameStudio = String(cfg.companyNum) === p.s.c;
  const out = { ok: true, p, sameStudio, studioConfirmed: !!cfg.studioConfirmed, signedIn: auth.loggedIn !== false,
                myStudio: STUDIO_NAMES[String(cfg.companyNum)] || "", lessons: [], weekly: [] };
  if (!sameStudio) return out;
  const targets = await getTargets();
  const { bsab_registrations } = await chrome.storage.local.get("bsab_registrations");
  const regs = ((bsab_registrations && bsab_registrations.items) || []).filter(r => r.startAt).map(r => Object.assign({ _p: studioParts(r.startAt) }, r));
  const now = Date.now();
  const byDate = {};
  for (const [date, time, type, name, id] of p.l) {
    const row = { date, time, typeId: type, className: name, classId: id, status: "wait" };
    const startAt = studioTimeMs(date, time);
    const norm = (x) => String(x || "").trim().toLowerCase();
    const mine = regs.some(r => r._p.date === date && r._p.time === time) ||
      targets.some(t => t.enabled && ((t.mode === "date" && t.date === date && t.time === time) ||
        (t.mode === "weekly" && t.recurrence !== "once" && Number(t.weekday) === wdOfDate(date) && t.time === time && !(t.skipDates || []).includes(date))));
    if (startAt <= now) row.status = "past";
    else if (mine) row.status = "mine";
    else {
      try {
        if (!byDate[date]) byDate[date] = await fetchClassesForDate(cfg, date);
        const cls = byDate[date];
        const tOf = (c) => { const t = ClassTypes.of(c); return t ? t.id : null; };
        let c = (id && cls.find(c => Number(c.id) === id)) ||
                cls.find(c => (c.startTime || "").slice(0, 5) === time && type != null && tOf(c) === type) ||
                cls.find(c => (c.startTime || "").slice(0, 5) === time && norm(c.className) === norm(name));
        if (c && (c.startTime || "").slice(0, 5) !== time) { row.status = "moved"; row.movedTo = (c.startTime || "").slice(0, 5); }
        if (!c) {
          const m = type != null && cls.find(x => tOf(x) === type);
          if (m) { row.status = "moved"; row.movedTo = (m.startTime || "").slice(0, 5); c = m; }
        }
        if (!c) row.status = cls.length ? "gone" : "wait";        // a day not published yet reads as "wait"
        else {
          row.teacher = c.guideName || null; row.registered = c.clientRegister; row.capacity = c.maxClient;
          row.openAt = openTimeMs(c, date); row.className = c.className || name;
          if (row.status !== "moved") row.status = now < row.openAt ? "wait" : (c.clientRegister >= c.maxClient ? "full" : "open");
        }
      } catch (e) { row.status = "wait"; }
    }
    out.lessons.push(row);
  }
  for (const [wd, time, type, name] of p.w) {
    const mine = targets.some(t => t.mode === "weekly" && t.recurrence !== "once" && Number(t.weekday) === wd && t.time === time);
    out.weekly.push({ weekday: wd, time, typeId: type, className: name, status: mine ? "mine" : "slot" });
  }
  return out;
}
// msg: { link, lessons:[indexes into p.l], weekly:[indexes into p.w], everyWeek:bool }
// everyWeek: weekly rows become weekly slots; otherwise each becomes its next date.
async function inviteAdd(msg) {
  const chk = await inviteCheck(msg.link);
  if (!chk.ok) return { ok: false, why: chk.why };
  if (!chk.sameStudio) return { ok: false, why: "studio" };
  const friend = chk.p.f || "";
  const res = [];
  for (const i of (msg.lessons || [])) {
    const r = chk.lessons[i]; if (!r || r.status === "past" || r.status === "mine" || r.status === "gone") continue;
    const time = r.status === "moved" && r.movedTo ? r.movedTo : r.time;
    const a = await addSlotCore({ date: r.date, time, className: r.className }, { friend });
    res.push({ date: r.date, time, className: r.className, added: a.added });
  }
  for (const i of (msg.weekly || [])) {
    const r = chk.weekly[i]; if (!r || r.status === "mine") continue;
    let a;
    if (msg.everyWeek !== false) a = await addSlotCore({ weekday: r.weekday, time: r.time, className: r.className }, { friend });
    else {
      // The next time this class runs (today counts if it hasn't started).
      let ds = studioParts(Date.now()).date;
      for (let k = 0; k < 8; k++) { const d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + (k ? 1 : 0)); ds = d.toISOString().slice(0, 10); if (wdOfDate(ds) === r.weekday && studioTimeMs(ds, r.time) > Date.now()) break; }
      a = await addSlotCore({ date: ds, time: r.time, className: r.className }, { friend });
    }
    res.push({ weekday: r.weekday, time: r.time, className: r.className, added: a.added });
  }
  return { ok: true, results: res, added: res.filter(x => x.added && x.added.kind !== "already").length };
}
// The invite link opened in a tab: show it in Auto-Book's own Invite page.
if (chrome.tabs && chrome.tabs.onUpdated) {
  chrome.tabs.onUpdated.addListener((tabId, info) => {
    const u = info && info.url;
    if (!u || !Invite.isInviteUrl(u)) return;
    const hash = u.slice(u.indexOf("#"));
    chrome.tabs.update(tabId, { url: chrome.runtime.getURL("invite.html") + hash }).catch(() => {});
  });
}

// Add a weekly or one-time slot (the popup's + Add, the app's Add lesson, and
// an accepted invite). `extra.friend` tags it as a lesson with a friend.
async function addSlotCore(s, extra) {
  const cfg = await getConfig();
  const targets = await getTargets();
  // A slot carrying a `date` is a one-time booking for that specific day;
  // otherwise it's a recurring weekly rule.
  const isDate = !!s.date;
  const wdForDate = isDate ? new Date(s.date + "T00:00:00").getDay() : Number(s.weekday);
  const exists = isDate
    ? targets.some(t => t.mode === "date" && t.date === s.date && t.time === s.time && (t.classFilter || "") === (s.className || ""))
    : targets.some(t => t.mode === "weekly" && Number(t.weekday) === Number(s.weekday) && t.time === s.time && (t.classFilter || "") === (s.className || ""));
  // Heads-up only if adding this slot would exceed the plan's daily allowance
  // (some subscriptions permit 2/day). We still ALLOW it — just warn.
  const dailyLimit = await getDailyLimit();
  const sameDayCount = targets.filter(t => {
    if (t.time === s.time) return false;
    if (t.mode === "weekly") return Number(t.weekday) === wdForDate;
    if (t.mode === "date") return isDate && t.date === s.date;
    return false;
  }).length;
  const sameDayWarning = sameDayCount >= dailyLimit;
  let added = null;
  if (!exists) {
    const id = "t_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    targets.push(isDate ? {
      id, mode: "date", date: s.date, time: s.time,
      classFilter: s.className || "", teacherFilter: "",
      recurrence: "once", enabled: true, bookedDates: [], skipDates: [], info: null,
      ...(extra && extra.friend != null ? { friend: extra.friend } : {})
    } : {
      id, mode: "weekly", weekday: Number(s.weekday), time: s.time,
      classFilter: s.className || "", teacherFilter: "",
      recurrence: "weekly", enabled: true, bookedDates: [], skipDates: [], info: null,
      ...(extra && extra.friend != null ? { friend: extra.friend } : {})
    });
    await setTargets(targets);
    // Enrich immediately so "My slots" shows details at once (no 60s wait),
    // and auto-book on the spot if the window is already open.
    try {
      const target = (await getTargets()).find(t => t.id === id);
      let info = await enrichTarget(cfg, target);
      const auth = (await chrome.storage.local.get("bsab_auth")).bsab_auth || {};
      if (cfg.autoBook && auth.loggedIn && info.status === "open") {
        const r = await attemptBook(cfg, target, info);
        info = await enrichTarget(cfg, (await getTargets()).find(t => t.id === id));
        added = { id, booked: r.ok, kind: r.kind, status: r.ok ? "booked" : info.status, msg: r.msg, resolvedDate: info.resolvedDate, openAt: info.openAt, className: info.className, sameDayWarning, dailyLimit };
      } else {
        added = { id, booked: false, status: info.status, resolvedDate: info.resolvedDate, openAt: info.openAt, className: info.className,
                  needsAutoBook: info.status === "open" && !cfg.autoBook, sameDayWarning, dailyLimit };
      }
    } catch (e) { added = { id, status: "error", msg: String(e) }; }
  }
  return { targets: await getTargets(), added };
}

// Commands of the shared screens (ui-engine.js, review-engine.js) are asked first.
function bgOnMessage(msg, sender, sendResponse) {
  const uh = self.UI_HANDLERS && msg && self.UI_HANDLERS[msg.cmd];
  if (uh) {
    Promise.resolve().then(() => uh(msg, sender)).then((r) => sendResponse(r === undefined ? null : r), (e) => sendResponse({ error: String(e && e.message || e) }));
    return true;
  }
  (async () => {
    try {
      switch (msg.cmd) {
        case "getState": {
          await ensurePollAlarm();
          const store = await chrome.storage.local.get(["bsab_auth", "bsab_subscription", "bsab_registrations", "bsab_client", WINDOW_KEY]);
          sendResponse({
            config: await getConfig(),
            targets: await getTargets(),
            auth: store.bsab_auth || { loggedIn: null },
            subscription: store.bsab_subscription || null,
            registrations: store.bsab_registrations || null,
            client: store.bsab_client || null,
            studioWindow: store[WINDOW_KEY] || null
          });
          break;
        }
        case "syncFromPage": {
          const p = msg.payload || {};
          await adoptStudio(p, sender && sender.tab ? sender.tab.id : null);
          if (p.client && p.client.clientId) {
            await chrome.storage.local.set({ bsab_client: { clientId: p.client.clientId, companyNum: p.client.companyNum, name: p.client.name || null, photo: p.client.photo || null, syncedAt: p.syncedAt } });
            if (p.client.companyNum) await setConfig({ companyNum: p.client.companyNum });
          }
          // The content script proved sign-in (it saw #clientHeaderId while on Home).
          if (p.loggedIn) {
            await chrome.storage.local.set({ bsab_auth: { loggedIn: true, checkedAt: p.syncedAt, reason: "synced from Home" } });
            await clearAuthFail(); // in-page proof of sign-in ends the auth-fail cooldown
          } else if (p.loggedIn === false) {
            await chrome.storage.local.set({ bsab_auth: { loggedIn: false, checkedAt: p.syncedAt, reason: "signed out (from page)" } });
          }
          // Only update registrations when the events widget actually rendered.
          // This prevents a premature/throttled read from wiping the cached list.
          if (p.eventsReady && p.events) {
            await chrome.storage.local.set({ bsab_registrations: { items: p.events.items || [], empty: !!p.events.empty, syncedAt: p.syncedAt, source: "page" } });
            if (p.loggedIn) await rememberListedBookings(p.events.items);
            await dropCancelledBookings(p);
            if (self.AB_TOGETHER) await self.AB_TOGETHER.remember(p.events.items || []); // lesson ids, for the participant card
            scheduleFitbitLessonAlarms(); // fresh bookings → (re)plan post-lesson syncs
            schedulePlanAlarms().then(planCaptureTick); // and plan captures
            gcalKick();                   // booked elsewhere (staff, by hand) → drop its placeholder
          }
          if (p.subscriptions) {
            await chrome.storage.local.set({ bsab_subscription: { items: p.subscriptions, syncedAt: p.syncedAt, source: "page" } });
          }
          await updateBadgeAndTitle();
          sendResponse({ ok: true });
          break;
        }
        case "refreshData": {
          const store = await chrome.storage.local.get(["bsab_subscription", "bsab_registrations", "bsab_client"]);
          sendResponse(store);
          break;
        }
        case "cancelRegistration": {
          const cfg = await getConfig();
          if (!msg.actId) { sendResponse({ ok: false, msg: "no booking id on this item" }); break; }
          const r = await runInBoostTab(cancelInPage, [cfg.companyNum, msg.actId]);
          if (r && r.ok) { await bookingCancelled(msg.actId); try { await syncHome(); } catch (e) {} }
          const store = await chrome.storage.local.get(["bsab_subscription", "bsab_registrations"]);
          sendResponse({ ok: !!(r && r.ok), msg: (r && r.msg) || (r && r.reason) || "", subscription: store.bsab_subscription, registrations: store.bsab_registrations });
          break;
        }
        case "classInfo": {
          const cfg = await getConfig();
          if (!msg.classId) { sendResponse({ ok: false, msg: "no class id" }); break; }
          const r = await api({ sessionRequire: false, action: "getClassInfo", classId: Number(msg.classId), companyNum: Number(cfg.companyNum) });
          const d = (r && r.data) || {};
          const names = (arr) => Array.isArray(arr) ? arr.map(p => ({ id: p.id != null ? p.id : null, name: p.name, image: p.image || null })) : [];
          sendResponse({
            ok: !!(r && r.success),
            info: {
              name: d.name, coach: d.coach,
              registered: d.registered, registered_max: d.registered_max,
              participants: names(d.registered_list),
              waitings: names(d.registered_list_waitings),
              description: d.description || ""
            }
          });
          break;
        }
        case "exportState": {
          const { bsab_targets } = await chrome.storage.local.get("bsab_targets");
          const c = await getConfig();
          const data = {
            app: "boost-autobook", version: 1, exportedAt: Date.now(),
            targets: bsab_targets || [],
            config: {
              lang: c.lang, theme: c.theme, companyNum: c.companyNum, getUrl: c.getUrl,
              autoBook: c.autoBook, pollMinutes: c.pollMinutes, snipeWindowMin: c.snipeWindowMin,
              dailyLimitOverride: c.dailyLimitOverride
            }
          };
          // "Move to phone" (version 2): also what only lives in this browser —
          // history, saved lesson plans (the studio overwrites old descriptions,
          // so they can't be fetched again), heart-rate data, body figure, age.
          // Never the Fitbit/Google sign-in keys: the phone connects on its own.
          if (msg.full) {
            const o = await chrome.storage.local.get([BODY_KEY, "bsab_history", LP_KEY, DP_KEY, LH_KEY, LT_KEY, RH_KEY,
              LPARTS_KEY, "bsab_fitbit_synced", LA_KEY, WINDOW_KEY, "bsab_workout_log"]);
            const fb = await getFitbitState();
            data.version = 2;
            data.extra = {
              body: o[BODY_KEY] ? { pref: o[BODY_KEY].pref || "auto" } : null,
              mapStyle: await getMapStyle(),
              hrAge: fb.hrAge || null, durationMin: fb.durationMin || null,
              // Fitbit preferences and the fitted max heart rate; never the client ID, secret or tokens.
              fitbit: { sinceDate: fb.sinceDate || null, autoSync: fb.autoSync !== false, hrMaxCal: fb.hrMaxCal || null },
              history: o.bsab_history || null,
              lessonPlans: o[LP_KEY] || {}, dayPlans: o[DP_KEY] || {}, planLookahead: o[LA_KEY] || {},
              lessonHealth: o[LH_KEY] || {}, hrTraces: o[LT_KEY] || {}, restingHr: o[RH_KEY] || {},
              fitbitSynced: o.bsab_fitbit_synced || {},
              lessonParts: o[LPARTS_KEY] || {},          // your own warm-up/part fix-ups on heart-rate curves
              studioWindow: o[WINDOW_KEY] || null,
              // The phone app's after-lesson workout log (only the phone has one; the
              // phone's own Export carries it to a reinstall, tester rollout 8 Dec 2026).
              workoutLog: o.bsab_workout_log || null,
              // Calendar placeholders: preferences and the calendar's id (so the
              // phone writes into the same calendar); never the sign-in token.
              calendar: await (async () => { const g = await getGcalState(); return { horizonDays: g.horizonDays, calendarId: g.calendarId || null }; })()
            };
          }
          sendResponse({ data });
          break;
        }
        case "importState": {
          const d = msg.data || {};
          if (!d || !Array.isArray(d.targets)) { sendResponse({ ok: false, error: "no targets" }); break; }
          // normalise imported targets (fresh info; keep booking/skip history)
          const targets = d.targets.map(t => ({
            id: t.id || "t_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
            mode: t.mode || "weekly", weekday: t.weekday, time: t.time, date: t.date,
            classFilter: t.classFilter || "", teacherFilter: t.teacherFilter || "",
            recurrence: t.recurrence || "weekly", enabled: t.enabled !== false,
            bookedDates: Array.isArray(t.bookedDates) ? t.bookedDates : [],
            skipDates: Array.isArray(t.skipDates) ? t.skipDates : [], info: null
          }));
          await setTargets(targets);
          if (d.config && typeof d.config === "object") {
            const allowed = ["lang", "theme", "companyNum", "getUrl", "autoBook", "pollMinutes", "snipeWindowMin", "dailyLimitOverride"];
            const patch = {}; allowed.forEach(k => { if (d.config[k] !== undefined) patch[k] = d.config[k]; });
            await setConfig(patch);
          }
          await ensurePollAlarm();
          const extra = d.extra && typeof d.extra === "object" ? await importExtra(d.extra) : null;
          sendResponse({ ok: true, count: targets.length, extra });
          break;
        }
        case "syncHome": {
          await syncHome();
          const store = await chrome.storage.local.get(["bsab_subscription", "bsab_registrations", "bsab_client", "bsab_auth"]);
          sendResponse(store);
          break;
        }
        case "getUpdateInfo": {
          const current = chrome.runtime.getManifest().version;
          let { bsab_update } = await chrome.storage.local.get("bsab_update");
          if (GITHUB_REPO && (!bsab_update || (Date.now() - (bsab_update.checkedAt || 0)) > UPDATE_CHECK_MAX_AGE_MS)) {
            bsab_update = (await checkForUpdate()) || bsab_update || null;
          }
          sendResponse({
            repo: GITHUB_REPO || null,
            current,
            latest: bsab_update ? bsab_update.latest : null,
            url: bsab_update ? bsab_update.url : null,
            updateAvailable: !!(bsab_update && bsab_update.latest && cmpVersions(bsab_update.latest, current) > 0)
          });
          break;
        }
        case "verifyAuth": {
          const cfg = await getConfig();
          const auth = await verifyAuth(cfg);
          sendResponse({ auth });
          break;
        }
        case "openLogin": {
          const cfg = await getConfig();
          // Until a studio has been confirmed, the stored token is still the
          // packaged default — sending sign-in there puts a user of another
          // studio into ours. indexnew.php is BoostApp's own studio-agnostic
          // landing (phone+OTP or user/password), so BoostApp routes them to
          // their own studio and the token on the page they land on is real.
          const fresh = !cfg.studioConfirmed;
          const tab = await chrome.tabs.create({
            url: fresh ? `${SITE}/indexnew.php` : `${SITE}/Home.php?GetUrl=${cfg.getUrl}`
          });
          await markNav(tab && tab.id, fresh ? "" : cfg.getUrl);
          sendResponse({ ok: true });
          break;
        }
        case "updateConfig": {
          const cfg = await setConfig(msg.config || {});
          await ensurePollAlarm();
          sendResponse({ config: cfg });
          break;
        }
        case "addTarget": {
          const targets = await getTargets();
          const t = Object.assign({
            id: "t_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
            enabled: true, recurrence: "weekly", bookedDates: [], skipDates: [], info: null
          }, msg.target);
          targets.push(t);
          await setTargets(targets);
          sendResponse({ targets });
          break;
        }
        case "getSchedule": {
          const cfg = await getConfig();
          let slots = [];
          try { slots = await getSchedule(cfg); } catch (e) {}
          sendResponse({ slots, targets: await getTargets() });
          break;
        }
        case "inviteMake": sendResponse(await inviteMake(msg)); break;
        case "inviteCandidates": sendResponse(await inviteCandidates()); break;
        case "inviteDefaults": sendResponse(await inviteDefaults()); break;
        case "inviteCheck": sendResponse(await inviteCheck(msg.link)); break;
        case "inviteAdd": sendResponse(await inviteAdd(msg)); break;
        case "addSlot": {
          sendResponse(await addSlotCore(msg.slot || {}));
          break;
        }
        case "removeSlot": {
          const s = msg.slot || {};
          let targets = await getTargets();
          targets = targets.filter(t => !(t.mode === "weekly" && Number(t.weekday) === Number(s.weekday) && t.time === s.time && (t.classFilter || "") === (s.className || "")));
          await setTargets(targets);
          sendResponse({ targets });
          break;
        }
        case "getScheduleChanges": {
          const o = await chrome.storage.local.get(SCHED_CHANGES_KEY);
          // Only the ones that touch your lessons; the rest stay in the log.
          sendResponse({ ok: true, changes: await filterMyChanges((o[SCHED_CHANGES_KEY] || []).filter(c => !c.seen)) });
          break;
        }
        case "dismissScheduleChanges": {
          // Keep the entries, just stop showing them — the log is the record
          // of what the studio did, not a notification queue.
          const o = await chrome.storage.local.get(SCHED_CHANGES_KEY);
          const log = (o[SCHED_CHANGES_KEY] || []).map(c => Object.assign({}, c, { seen: true }));
          await chrome.storage.local.set({ [SCHED_CHANGES_KEY]: log });
          sendResponse({ ok: true });
          break;
        }
        case "moveTarget": {
          // User accepted a suggested time. Only the hour changes; the class
          // filter, weekday and everything else stay as they were.
          const time = String(msg.time || "").slice(0, 5);
          if (!/^\d{2}:\d{2}$/.test(time)) { sendResponse({ ok: false, error: "bad time" }); break; }
          await updateTarget(msg.id, { time, movedNotifiedFor: null, info: null });
          const cfg2 = await getConfig();
          const tg = (await getTargets()).find(t => t.id === msg.id);
          if (tg) { try { await enrichTarget(cfg2, tg); } catch (e) {} }
          sendResponse({ ok: true, targets: await getTargets() });
          break;
        }
        case "setRecurrence": {
          const patch = { recurrence: msg.recurrence };
          if (msg.recurrence === "weekly") patch.enabled = true; // re-arm if a finished 'once'
          await updateTarget(msg.id, patch);
          sendResponse({ targets: await getTargets() });
          break;
        }
        case "getPlan": {
          const cfg = await getConfig();
          sendResponse(await computePlan(cfg));
          break;
        }
        case "getHistory": {
          const cfg = await getConfig();
          // A true clean slate — clears cached months too (not just the
          // completion flag), so "Resync all history" reliably starts over
          // instead of layering a fresh walk on top of possibly-stale data.
          if (msg.resetBackfill) { await setHistoryStore({ months: {}, backfillComplete: false, clientId: null }); }
          let store;
          // cachedOnly: just what is already saved, with no BoostApp request,
          // so History can show it at once and look for new lessons after.
          if (msg.cachedOnly && !msg.resetBackfill) store = await getHistoryStore();
          else {
            // History page, Stats and Month can all ask at once: share one BoostApp check.
            const run = msg.resetBackfill ? ensureHistoryFetched(cfg) : (HISTORY_INFLIGHT || (HISTORY_INFLIGHT = ensureHistoryFetched(cfg).finally(() => { HISTORY_INFLIGHT = null; })));
            try { store = await run; } catch (e) { store = await getHistoryStore(); }
          }
          const records = [];
          Object.values(store.months || {}).forEach(m => records.push(...(m.rows || [])));
          records.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
          // Months with zero rows are legitimately cached too (that's how the
          // backward walk knows it has gone far enough back / detects the
          // account's start), but they must NOT count as "history" — only
          // months that actually contain a record should inform monthsCached
          // / oldestMonth, otherwise both read earlier than the real first class.
          const monthsWithData = Object.keys(store.months || {}).filter(ym => (store.months[ym].rows || []).length > 0).sort();
          sendResponse({
            records,
            backfillComplete: !!store.backfillComplete,
            monthsCached: monthsWithData.length,
            oldestMonth: monthsWithData[0] || null,
            lastError: store.lastError || null
          });
          // Piggyback: history was just refreshed anyway, so push any new
          // attended lessons to Fitbit without opening another hidden tab.
          if (!msg.cachedOnly) fitbitAutoSync(store);
          break;
        }
        case "getLessonHealth": {
          // History → Health tab. fill:true tops up missing lessons first
          // (bounded per call); the page can call again for more.
          const st = await getFitbitState();
          const connected = fitbitConnected(st);
          let fill = null;
          if (connected && msg.fill) {
            try { fill = await fitbitFillLessonHealth(null, msg.max); }
            catch (e) { fill = { ok: false, error: String(e && e.message || e) }; }
          }
          sendResponse({ connected, health: await getLessonHealth(), fill, durationMin: st.durationMin || 60, hrAge: st.hrAge || null, hrMaxCal: (await getFitbitState()).hrMaxCal || null });
          break;
        }
        case "getLessonPlans": {
          // Captured workout plans (plans.js). msg.capture:true runs a capture pass first.
          if (msg.capture) { await planCaptureTick(); await dayPlanTick(); }
          const o = await chrome.storage.local.get([DP_KEY, LA_KEY]);
          sendResponse({ ok: true, plans: await getLessonPlans(), dayPlans: o[DP_KEY] || {}, lookahead: o[LA_KEY] || {} });
          break;
        }
        case "getMuscleLessons": {
          // Lessons with their workout plan text, for the muscle map.
          // Default: booked + recently attended (what lpCandidates schedules
          // captures for). With msg.since (ISO date), also every attended
          // lesson back to that date — the Health tab needs the whole window,
          // not just the capture one, to show muscles per past lesson.
          const o = await chrome.storage.local.get([LP_KEY, DP_KEY]);
          const lp = o[LP_KEY] || {}, dp = o[DP_KEY] || {}, now = Date.now();
          let cands = await lpCandidates();
          if (msg.since) {
            const seen = new Set(cands.map(l => lpKey(l.date, l.time, l.className)));
            try {
              const store = await getHistoryStore();
              Object.values(store.months || {}).forEach(m => (m.rows || []).forEach(rec => {
                if (rec.status !== "attended" || !rec.date || !rec.time) return;
                if (rec.date < msg.since) return;
                const time = String(rec.time).slice(0, 5);
                const k = lpKey(rec.date, time, rec.className);
                if (seen.has(k)) return;
                seen.add(k);
                cands.push({ date: rec.date, time, className: rec.className, startAt: studioTimeMs(rec.date, time) });
              }));
            } catch (e) {}
          }
          const lessons = cands.map(l => {
            const k = lpKey(l.date, l.time, l.className), e = lpPick(lp, l.date, l.time, l.className);
            const type = lpDayType(l.className), d = type && lpDayPlan(dp, l.date, type);
            const text = (e && e.text && e.dateMatches !== false && e.text) || (d && d.text) || null;
            return { key: k, date: l.date, time: l.time, className: l.className, startAt: l.startAt, done: (l.startAt || 0) < now, text };
          }).filter(l => l.text);
          const b = await getBody();
          sendResponse({ ok: true, lessons, today: lpStudioDate(now), body: Object.assign({}, b, { sex: bodySex(b) }), mapStyle: await getMapStyle() });
          break;
        }
        case "setBodyPref": {
          const b = await getBody();
          if (["auto", "male", "female", "neutral"].includes(msg.pref)) b.pref = msg.pref;
          await chrome.storage.local.set({ [BODY_KEY]: b });
          sendResponse({ ok: true, body: Object.assign({}, b, { sex: bodySex(b) }) });
          break;
        }
        case "setMapStyle": {
          const v = msg.style === "turn" ? "turn" : "classic";
          await chrome.storage.local.set({ [MAPSTYLE_KEY]: v });
          sendResponse({ ok: true, mapStyle: v });
          break;
        }
        case "bodyCheckDue": {
          const b = await getBody();
          sendResponse({ due: b.pref === "auto" && Date.now() - (b.checkedAt || 0) > 7 * 864e5, getUrl: (await getConfig()).getUrl || null });
          break;
        }
        case "profileSex": {
          // From content.js reading MyProfile.php with the user's own session.
          const b = await getBody();
          b.detected = msg.value === "male" || msg.value === "female" ? msg.value : null;
          b.checkedAt = Date.now();
          await chrome.storage.local.set({ [BODY_KEY]: b });
          sendResponse({ ok: true });
          break;
        }
        case "saveLessonParts": {
          // Drag fix-ups of the part bands (Health tab). msg.segs null = reset to the estimate.
          const o = await chrome.storage.local.get(LPARTS_KEY);
          const all = o[LPARTS_KEY] || {};
          if (msg.segs) all[msg.key] = { savedAt: new Date().toISOString(), guess: msg.guess || null, segs: msg.segs, auto: msg.auto || null };
          else delete all[msg.key];
          await chrome.storage.local.set({ [LPARTS_KEY]: all });
          sendResponse({ ok: true });
          break;
        }
        case "getLessonTrace": {
          // One lesson's heart-rate curve (10-s points) + resting HR for zones.
          try {
            const st = await getFitbitState();
            if (!fitbitConnected(st)) { sendResponse({ ok: false, error: "not connected" }); break; }
            const durationMin = Math.max(5, Number(st.durationMin) || 60);
            const startMs = studioTimeMs(msg.date, msg.time);
            const endMs = startMs + durationMin * 60 * 1000;
            const key = `${msg.date} ${msg.time} ${msg.className}`;
            const t = await getLessonTraceCached(key, startMs, endMs, msg.date);
            // Experimental part bands: the lesson's plan (own capture, else the
            // day plan for its class type) and any saved drag fix-ups.
            const o = await chrome.storage.local.get([LP_KEY, DP_KEY, LPARTS_KEY]);
            const lp = lpPick(o[LP_KEY], msg.date, msg.time, msg.className), type = lpDayType(msg.className);
            const dp = type && lpDayPlan(o[DP_KEY] || {}, msg.date, type);
            const planText = (lp && lp.text && lp.dateMatches !== false && lp.text) || (dp && dp.text) || null;
            sendResponse({ ok: true, pts: t.pts, rest: t.rest, step: t.step, hrAge: st.hrAge || null, hrMaxCal: st.hrMaxCal || null,
              planText, planDate: msg.date, parts: lpPick(o[LPARTS_KEY], msg.date, msg.time, msg.className) || null });
          } catch (e) {
            sendResponse({ ok: false, error: String(e && e.message || e) });
          }
          break;
        }
        case "setHrAge": {
          // Age for heart-rate zones (max HR = 220 − age). Stored locally only.
          const age = Math.round(Number(msg.age));
          await setFitbitState({ hrAge: age >= 10 && age <= 100 ? age : null });
          sendResponse({ ok: true, hrAge: (await getFitbitState()).hrAge });
          break;
        }
        case "fitbitStatus": {
          sendResponse(await fitbitStatus());
          break;
        }
        // ---- calendar placeholders (calendar.js) ----
        case "calStatus": {
          sendResponse(await gcalStatus());
          break;
        }
        case "calConnect": {
          try {
            await gcalConnect(msg.clientId, msg.clientSecret);
            sendResponse({ ok: true, status: await gcalStatus() });
          } catch (e) {
            sendResponse({ ok: false, error: String(e && e.message || e), status: await gcalStatus() });
          }
          break;
        }
        case "calDisconnect": {
          await gcalDisconnect();
          sendResponse({ ok: true, status: await gcalStatus() });
          break;
        }
        case "calSetOpts": {
          const patch = {};
          if (msg.horizonDays != null && GCAL_HORIZONS.includes(Number(msg.horizonDays))) patch.horizonDays = Number(msg.horizonDays);
          if (msg.enabled != null) patch.enabled = !!msg.enabled;
          await setGcalState(patch);
          // Off (or a shorter horizon) clears what no longer belongs, right away.
          const st = await getGcalState();
          const r = gcalConnected(st) ? await gcalSync() : null;
          sendResponse({ ok: true, sync: r, status: await gcalStatus() });
          break;
        }
        case "calSyncNow": {
          const r = await gcalSync();
          sendResponse({ ok: !(r && r.error), error: r && r.error, sync: r, status: await gcalStatus() });
          break;
        }
        case "fitbitConnect": {
          try {
            await fitbitConnect(msg.clientId, msg.clientSecret);
            scheduleFitbitLessonAlarms();
            sendResponse({ ok: true, status: await fitbitStatus() });
          } catch (e) {
            sendResponse({ ok: false, error: String(e && e.message || e), status: await fitbitStatus() });
          }
          break;
        }
        case "fitbitDisconnect": {
          await fitbitDisconnect();
          sendResponse({ ok: true, status: await fitbitStatus() });
          break;
        }
        case "fitbitSetOpts": {
          const patch = {};
          if (msg.durationMin != null) patch.durationMin = Math.max(5, Math.min(240, Number(msg.durationMin) || 60));
          if (msg.autoSync != null) patch.autoSync = !!msg.autoSync;
          if (msg.sinceDate != null) patch.sinceDate = /^\d{4}-\d{2}-\d{2}$/.test(msg.sinceDate) ? msg.sinceDate : null;
          await setFitbitState(patch);
          scheduleFitbitLessonAlarms(); // duration / autoSync changes move or clear the post-lesson alarms
          sendResponse({ ok: true, status: await fitbitStatus() });
          break;
        }
        case "fitbitSyncNow": {
          const cfg = await getConfig();
          let store;
          try { store = await ensureHistoryFetched(cfg); } catch (e) { store = await getHistoryStore(); }
          const r = await fitbitSyncLessons(store);
          sendResponse(Object.assign({ status: await fitbitStatus() }, r));
          break;
        }
        case "skipDate": {
          const targets = await getTargets();
          const tg = targets.find(t => t.id === msg.id);
          if (tg && msg.date) { const sd = new Set(tg.skipDates || []); sd.add(msg.date); await updateTarget(msg.id, { skipDates: [...sd] }); }
          sendResponse({ ok: true });
          break;
        }
        case "unskipDate": {
          const targets = await getTargets();
          const tg = targets.find(t => t.id === msg.id);
          if (tg && msg.date) await updateTarget(msg.id, { skipDates: (tg.skipDates || []).filter(d => d !== msg.date) });
          sendResponse({ ok: true });
          break;
        }
        case "skipNext": {
          const targets = await getTargets();
          const target = targets.find(t => t.id === msg.id);
          if (target) {
            const next = resolveTargetDate(target);
            if (next) await updateTarget(msg.id, { skipDates: (target.skipDates || []).concat(next) });
          }
          sendResponse({ targets: await getTargets() });
          break;
        }
        case "removeTarget": {
          let targets = await getTargets();
          targets = targets.filter(t => t.id !== msg.id);
          await setTargets(targets);
          sendResponse({ targets });
          break;
        }
        case "toggleTarget": {
          await updateTarget(msg.id, { enabled: !!msg.enabled });
          sendResponse({ targets: await getTargets() });
          break;
        }
        case "checkNow": {
          await pollAll();
          sendResponse({ targets: await getTargets() });
          break;
        }
        case "reenrich": {
          // Recompute each slot's status WITHOUT booking — keeps chips fresh on popup open.
          const cfg = await getConfig();
          for (const tg of await getTargets()) { try { await enrichTarget(cfg, tg); } catch (e) {} }
          sendResponse({ targets: await getTargets() });
          break;
        }
        case "bookNow": {
          const cfg = await getConfig();
          const targets = await getTargets();
          const target = targets.find(t => t.id === msg.id);
          if (!target) { sendResponse({ ok: false, msg: "target not found" }); break; }
          const info = await enrichTarget(cfg, target);
          const r = await attemptBook(cfg, target, info);
          sendResponse({ ok: r.ok, kind: r.kind, msg: r.msg, targets: await getTargets() });
          break;
        }
        case "cancelBooking": {
          const cfg = await getConfig();
          const targets = await getTargets();
          const target = targets.find(t => t.id === msg.id);
          if (!target || !target.classStudioActId) { sendResponse({ ok: false, msg: "no booking on file" }); break; }
          const r = await runInBoostTab(cancelInPage, [cfg.companyNum, target.classStudioActId]);
          if (r && r.ok) { await updateTarget(msg.id, { booked: false, classStudioActId: null, enabled: true }); try { await syncHome(); } catch (e) {} }
          sendResponse({ ok: !!(r && r.ok), msg: (r && r.msg) || (r && r.reason) || "", targets: await getTargets() });
          break;
        }
        default:
          sendResponse({ error: "unknown cmd" });
      }
    } catch (e) {
      sendResponse({ error: String(e) });
    }
  })();
  return true; // async
}
chrome.runtime.onMessage.addListener(bgOnMessage);

// The shared screens' own commands and the after-lesson review (extension 2.0).
// Last, so every function above exists when they start.
importScripts("ui-engine.js", "review-engine.js");
