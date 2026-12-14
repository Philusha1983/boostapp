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
 * Auto-Book — calendar placeholders for planned lessons (signed 7 Dec 2026)
 * ----------------------------------------------------------------------------
 * BoostApp's own server adds a Google Calendar event (calendar "Boostapp -
 * <studio>") the moment a booking is confirmed, whoever booked it. This file
 * fills the gap BEFORE that: every lesson a rule will book gets a placeholder
 * in a calendar Auto-Book creates in the member's own Google account,
 * "Auto-Book · planned". When Auto-Book sees the lesson booked, the
 * placeholder is deleted and BoostApp's event takes over.
 *
 * Decisions (Philip, 7 Dec 2026):
 *   - own Google calendar, scope calendar.app.created (it can only see and
 *     change calendars it created; never BoostApp's or the member's own)
 *   - waitlisted / full: keep, renamed "⏳ … waitlist" / "✗ … not booked",
 *     removed after the lesson
 *   - horizon 14 days by default; 28 / 56 or off in Settings
 *   - phone and laptop both write
 *
 * Both devices write, so every event id is derived from the lesson itself
 * ("ab" + studio + yyyymmdd + hhmm: base32hex-safe). The same lesson is the
 * same event on every device: a create that finds it already there updates
 * it instead. Each sync LISTS the calendar and diffs against what this
 * device wants, so nothing depends on a local memory of what was written.
 *
 * A device deletes an event only when it has a reason: it knows the lesson
 * and the lesson is booked, skipped, finished or no longer planned by a rule
 * it holds — or the event carries its own device mark and it no longer wants
 * it. Events for lessons it knows nothing about (the other device's rules)
 * are left alone. A placeholder someone deleted after registration opened is
 * not brought back: another device (or the member) had a reason.
 *
 * Fitbit is NOT needed (Philip, 8 Dec 2026). The calendar needs a Google
 * OAuth client (client ID + secret), its own token and nothing else. If the
 * member already set a client up for Fitbit it is reused, so they don't type
 * it twice; otherwise they enter one in the calendar card and it is kept
 * with the calendar. The two connect and disconnect separately. Loaded into the service worker with
 * importScripts("calendar.js") after fitbit.js; the phone engine loads it
 * with a <script> tag.
 * ==========================================================================*/

const GCAL_KEY = "bsab_gcal";
const GCAL_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const GCAL_API = "https://www.googleapis.com/calendar/v3";
const GCAL_NAME = "Auto-Book · planned";
const GCAL_MARK = "autobook-placeholders";       // calendar description marker, found again on the 2nd device
const GCAL_HORIZONS = [0, 14, 28, 56];            // 0 = off
const GCAL_LESSON_MIN = 60;
const GCAL_LIST_DAYS = 64;                        // list window: covers the longest horizon + slack
const GCAL_ALARM = "calSync";
const GCAL_SOON_ALARM = "calSyncSoon";

const GCAL_I18N = {
  en: { planned: "planned", wait: "waitlist", full: "not booked (full)", limit: "not booked (limit)",
        desc: "Auto-Book plans to book this lesson.", opens: "Registration opens", gone: "This entry disappears once BoostApp confirms the booking.",
        descWait: "You are on the waiting list. Auto-Book removes this entry after the lesson, or as soon as you get a spot.",
        descFull: "The lesson was full when registration opened. Auto-Book keeps watching for a free spot until the lesson starts." },
  he: { planned: "מתוכנן", wait: "רשימת המתנה", full: "לא נרשם (מלא)", limit: "לא נרשם (מגבלה)",
        desc: "Auto-Book מתכנן לרשום אותך לשיעור הזה.", opens: "ההרשמה נפתחת", gone: "הרשומה תיעלם ברגע ש-BoostApp יאשר את ההרשמה.",
        descWait: "אתה ברשימת ההמתנה. Auto-Book יסיר את הרשומה אחרי השיעור, או ברגע שיתפנה לך מקום.",
        descFull: "השיעור היה מלא כשההרשמה נפתחה. Auto-Book ממשיך לחפש מקום פנוי עד תחילת השיעור." },
  ru: { planned: "запланировано", wait: "лист ожидания", full: "не записан (мест нет)", limit: "не записан (лимит)",
        desc: "Auto-Book планирует записать вас на это занятие.", opens: "Запись открывается", gone: "Эта запись исчезнет, как только BoostApp подтвердит бронь.",
        descWait: "Вы в листе ожидания. Auto-Book удалит запись после занятия или как только освободится место.",
        descFull: "Когда открылась запись, мест не было. Auto-Book следит за свободным местом до начала занятия." },
  uk: { planned: "заплановано", wait: "лист очікування", full: "не записано (місць немає)", limit: "не записано (ліміт)",
        desc: "Auto-Book планує записати вас на це заняття.", opens: "Запис відкривається", gone: "Цей запис зникне, щойно BoostApp підтвердить бронювання.",
        descWait: "Ви в листі очікування. Auto-Book видалить запис після заняття або щойно звільниться місце.",
        descFull: "Коли відкрився запис, місць не було. Auto-Book стежить за вільним місцем до початку заняття." },
  ar: { planned: "مخطط", wait: "قائمة الانتظار", full: "لم يتم الحجز (ممتلئ)", limit: "لم يتم الحجز (الحد)",
        desc: "يخطط Auto-Book لحجز هذا الدرس.", opens: "يفتح التسجيل", gone: "يختفي هذا الإدخال بمجرد أن يؤكد BoostApp الحجز.",
        descWait: "أنت في قائمة الانتظار. يزيل Auto-Book هذا الإدخال بعد الدرس أو فور حصولك على مكان.",
        descFull: "كان الدرس ممتلئًا عند فتح التسجيل. يواصل Auto-Book البحث عن مكان شاغر حتى بدء الدرس." }
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
async function getGcalState() {
  const o = await chrome.storage.local.get(GCAL_KEY);
  return Object.assign({
    enabled: false, horizonDays: 14,
    clientId: null, clientSecret: null,   // own copy; falls back to the Fitbit card's client
    accessToken: null, refreshToken: null, expiresAt: 0, connectedAt: null, needsReconnect: false,
    calendarId: null,
    deviceId: null,          // this device's mark on events it created
    outcomes: {},            // key -> { kind: "full"|"waitlisted"|"limit", at }
    lastSync: null           // { at, created, updated, deleted, error }
  }, o[GCAL_KEY] || {});
}
async function setGcalState(patch) {
  const st = await getGcalState();
  const next = Object.assign(st, patch);
  await chrome.storage.local.set({ [GCAL_KEY]: next });
  return next;
}
function gcalConnected(st) { return !!st.refreshToken; }

async function gcalClient() {
  // The calendar's own client first; else the one set up for Fitbit (if any).
  const st = await getGcalState();
  if (st.clientId && st.clientSecret) return { clientId: st.clientId, clientSecret: st.clientSecret };
  const fb = await getFitbitState();
  return { clientId: st.clientId || fb.clientId || "", clientSecret: st.clientSecret || fb.clientSecret || "" };
}

// ---------------------------------------------------------------------------
// OAuth (own token; same client as Fitbit)
// ---------------------------------------------------------------------------
async function gcalConnect(clientId, clientSecret) {
  clientId = String(clientId || "").trim();
  clientSecret = String(clientSecret || "").trim();
  if (clientId || clientSecret) {
    // Typed in the calendar card: kept with the calendar (only fields given
    // are replaced). Also offered to an empty Fitbit card, so connecting
    // Fitbit later needs no retyping; a Fitbit client already there wins.
    const p = {}; if (clientId) p.clientId = clientId; if (clientSecret) p.clientSecret = clientSecret;
    await setGcalState(p);
    const fb = await getFitbitState();
    if (!fb.clientId && !fb.clientSecret && clientId && clientSecret) await setFitbitState({ clientId, clientSecret });
  }
  const c = await gcalClient();
  if (!c.clientId || !c.clientSecret) throw new Error("Missing Google OAuth Client ID / Client Secret");
  const redirectUri = chrome.identity.getRedirectURL();
  const verifier = makeCodeVerifier();
  const challenge = await makeCodeChallenge(verifier);
  const authUrl = GH_AUTH_URL +
    "?response_type=code" +
    "&client_id=" + encodeURIComponent(c.clientId) +
    "&scope=" + encodeURIComponent(GCAL_SCOPE) +
    "&redirect_uri=" + encodeURIComponent(redirectUri) +
    "&access_type=offline&prompt=consent" +
    "&code_challenge=" + challenge + "&code_challenge_method=S256";
  const finalUrl = await chrome.identity.launchWebAuthFlow({ url: authUrl, interactive: true });
  const u = new URL(finalUrl);
  const err = u.searchParams.get("error");
  if (err) throw new Error("Google authorization failed: " + err);
  const code = u.searchParams.get("code");
  if (!code) throw new Error("Google authorization was cancelled");
  const tok = await ghTokenRequest({
    client_id: c.clientId, client_secret: c.clientSecret,
    grant_type: "authorization_code", redirect_uri: redirectUri, code, code_verifier: verifier
  });
  if (!tok.refresh_token) throw new Error("Google did not return a refresh token — remove Auto-Book's access at myaccount.google.com/connections and connect again");
  if (tok.scope && !String(tok.scope).includes("calendar.app.created")) throw new Error("Calendar permission was not granted. Tick the calendar box on Google's screen.");
  const st = await getGcalState();
  await setGcalState({
    accessToken: tok.access_token, refreshToken: tok.refresh_token,
    expiresAt: Date.now() + (tok.expires_in || 3600) * 1000,
    connectedAt: Date.now(), needsReconnect: false, enabled: true,
    horizonDays: st.horizonDays || 14,
    deviceId: st.deviceId || ("d" + Math.random().toString(36).slice(2, 10))
  });
  // Signed in either way. A calendar problem (most often: the Calendar API
  // is still off in the Google Cloud project) shows on the Settings screen
  // with its fix, instead of failing the sign-in.
  try { await gcalEnsureCalendar(); }
  catch (e) {
    await setGcalState({ lastSync: { at: Date.now(), created: 0, updated: 0, deleted: 0, error: String(e && e.message || e),
                                     errorCode: (e && e.code) || null, fixUrl: (e && e.fixUrl) || null } });
    return;
  }
  gcalKick(0);
}

// Disconnect: delete the whole "Auto-Book · planned" calendar (every
// placeholder with it), then revoke and forget the token.
async function gcalDisconnect(opts) {
  const st = await getGcalState();
  if (gcalConnected(st) && st.calendarId && !(opts && opts.keepCalendar)) {
    try { await gcalFetch("/calendars/" + encodeURIComponent(st.calendarId), { method: "DELETE" }); } catch (e) { /* best effort */ }
  }
  try {
    const tok = st.refreshToken || st.accessToken;
    if (tok) await fetch(GH_REVOKE_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: tok }).toString() });
  } catch (e) { /* ignore */ }
  await setGcalState({ accessToken: null, refreshToken: null, expiresAt: 0, connectedAt: null, needsReconnect: false,
                       enabled: false, calendarId: null, outcomes: {}, lastSync: null });
}

let _gcalRefreshing = null;
async function gcalAccessToken() {
  const st = await getGcalState();
  if (!gcalConnected(st)) throw new Error("Calendar not connected");
  if (st.accessToken && Date.now() < st.expiresAt - 5 * 60 * 1000) return st.accessToken;
  if (!_gcalRefreshing) {
    _gcalRefreshing = (async () => {
      try {
        const c = await gcalClient();
        const tok = await ghTokenRequest({ client_id: c.clientId, client_secret: c.clientSecret,
                                           grant_type: "refresh_token", refresh_token: st.refreshToken });
        const next = await setGcalState({ accessToken: tok.access_token, expiresAt: Date.now() + (tok.expires_in || 3600) * 1000 });
        return next.accessToken;
      } catch (e) {
        if (/invalid_grant/i.test(String(e))) await setGcalState({ accessToken: null, refreshToken: null, expiresAt: 0, needsReconnect: true });
        throw e;
      } finally { _gcalRefreshing = null; }
    })();
  }
  return _gcalRefreshing;
}

async function gcalFetch(path, opts) {
  const token = await gcalAccessToken();
  const o = Object.assign({}, opts || {});
  o.headers = Object.assign({ Authorization: "Bearer " + token }, o.body ? { "Content-Type": "application/json" } : {}, o.headers || {});
  return fetch(GCAL_API + path, o);
}
async function gcalJson(path, opts) {
  const res = await gcalFetch(path, opts);
  const data = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok) throw gcalError(res.status, data);
  return data;
}

// Turn Google's error into something a member can act on. The one that
// happens to everyone once: the Calendar API is still off in their Google
// Cloud project (403 accessNotConfigured / SERVICE_DISABLED). Google's reply
// carries the exact "turn it on" page for their project; keep it as fixUrl.
function gcalError(status, data) {
  const err = (data && data.error) || {};
  const msg = String(err.message || "");
  const reasons = [].concat((err.errors || []).map(x => x && x.reason), (err.details || []).map(x => x && x.reason)).filter(Boolean);
  const e = new Error("Google Calendar " + status + (msg ? ": " + msg : ""));
  e.status = status;
  if (status === 403 && (reasons.some(r => /accessNotConfigured|SERVICE_DISABLED/i.test(r)) || /has not been used in project|is disabled/i.test(msg))) {
    e.code = "api_off";
    let url = null;
    (err.details || []).forEach(d => { const m = d && d.metadata; if (!url && m && m.activationUrl) url = m.activationUrl; });
    if (!url) { const m = msg.match(/https:\/\/console\.(?:developers|cloud)\.google\.com\/\S+/); if (m) url = m[0].replace(/[.,)]+$/, ""); }
    if (!url) { const m = msg.match(/project (\d+)/); url = "https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" + (m ? "?project=" + m[1] : ""); }
    e.fixUrl = url;
  }
  return e;
}

// Find the calendar (this device created it, the other device created it,
// or nobody yet) and remember its id.
// One Auto-Book calendar per Google account. Earlier builds could end up
// with several (a connect racing the first sync, a reinstall that lost the
// saved id); a placeholder left in a spare calendar is never removed because
// no device syncs it any more (14 Dec 2026: Tue FLEXIBILITY stayed "planned").
// So every device keeps the same one (lowest id among the Auto-Book
// calendars it can see) and deletes the other Auto-Book calendars.
let _gcalEnsuring = null;
function gcalEnsureCalendar() {
  if (_gcalEnsuring) return _gcalEnsuring;
  _gcalEnsuring = gcalEnsureCalendar0().finally(() => { _gcalEnsuring = null; });
  return _gcalEnsuring;
}
async function gcalEnsureCalendar0() {
  const st = await getGcalState();
  let hits = null;
  // The app.created scope lists the calendars this Google client created,
  // so the phone finds the one the laptop made (and the other way round).
  try {
    const list = await gcalJson("/users/me/calendarList?maxResults=250");
    hits = (list.items || []).filter(c => String(c.description || "").includes(GCAL_MARK));
  } catch (e) { if (e.code === "api_off") throw e; /* not listable with this scope */ }
  if (hits && hits.length) {
    hits.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const keep = hits[0].id;
    for (const h of hits.slice(1)) {
      try {
        const r = await gcalFetch("/calendars/" + encodeURIComponent(h.id), { method: "DELETE" });
        if (r.ok || r.status === 404 || r.status === 410) console.log("[Auto-Book] calendar: removed spare Auto-Book calendar");
      } catch (e) { /* best effort; next sync tries again */ }
    }
    if (keep !== st.calendarId) await setGcalState({ calendarId: keep });
    return keep;
  }
  if (st.calendarId) {
    const res = await gcalFetch("/calendars/" + encodeURIComponent(st.calendarId));
    if (res.ok) return st.calendarId;
    if (res.status !== 404 && res.status !== 410) throw gcalError(res.status, await res.json().catch(() => ({})));
  }
  const cal = await gcalJson("/calendars", { method: "POST", body: JSON.stringify({
    summary: GCAL_NAME, timeZone: STUDIO_TZ,
    description: "Lessons Auto-Book plans to book. Each one disappears once BoostApp confirms the booking. Delete this calendar to remove them all. (" + GCAL_MARK + ")"
  }) });
  // Graphite, so placeholders never look like real bookings.
  try { await gcalFetch("/users/me/calendarList/" + encodeURIComponent(cal.id), { method: "PATCH", body: JSON.stringify({ colorId: "8" }) }); } catch (e) {}
  await setGcalState({ calendarId: cal.id });
  return cal.id;
}

// ---------------------------------------------------------------------------
// What this device wants in the calendar
// ---------------------------------------------------------------------------
function gcalEventId(companyNum, date, time) {
  return ("ab" + String(companyNum || "0").replace(/\D/g, "") + date.replace(/-/g, "") + String(time).replace(":", "")).toLowerCase();
}
function gcalAddMin(date, time, min) {
  const ms = studioTimeMs(date, time + ":00") + min * 60000;
  const p = studioParts(ms);
  return { date: p.date, time: p.time };
}

// Per lesson this device knows about: { want: {kind,...} } or { want: null } (it has a reason for no placeholder).
async function gcalDesired(st) {
  const cfg = await getConfig();
  const targets = await getTargets();
  const store = await chrome.storage.local.get(["bsab_registrations", WINDOW_KEY]);
  const regs = (store.bsab_registrations && store.bsab_registrations.items) || [];
  const openHours = (store[WINDOW_KEY] && Number.isFinite(Number(store[WINDOW_KEY].hours))) ? Number(store[WINDOW_KEY].hours) : 72;
  const now = Date.now();
  const horizon = Number(st.horizonDays) || 0;
  const today = studioParts(now).date;
  const endDate = studioParts(now + horizon * 864e5).date;
  const regAt = (ds, time) => regs.find(r => r.startAt && (() => { const p = studioParts(r.startAt); return p.date === ds && p.time === time; })());
  const out = {};          // id -> { want, date, time, className, openAt }
  const put = (id, v) => { if (!out[id] || (v.want && !out[id].want)) out[id] = v; };

  targets.forEach(t => {
    if (!t.time) return;
    const dates = [];
    if (t.mode === "date") { if (t.date) dates.push(t.date); }
    else {
      const wd = Number(t.weekday);
      for (let i = 0; i <= GCAL_LIST_DAYS; i++) {
        const d = new Date(now + i * 864e5);
        const ds = studioParts(d.getTime()).date;
        if (new Date(ds + "T12:00:00Z").getUTCDay() === wd && !dates.includes(ds)) dates.push(ds);
      }
    }
    // A weekly "only once" rule books one date: the next unbooked, unskipped one.
    const onceDate = (t.mode !== "date" && t.recurrence === "once") ? resolveTargetDate(t) : null;
    dates.forEach(ds => {
      const id = gcalEventId(cfg.companyNum, ds, t.time);
      const startMs = studioTimeMs(ds, t.time + ":00");
      const base = { date: ds, time: t.time, className: (t.classFilter || "").trim(), openAt: startMs - openHours * 3600e3 };
      const reg = regAt(ds, t.time);
      const outcome = st.outcomes[id] || null;
      const lr = t.lastResult && t.lastResult.date === ds ? t.lastResult : null;
      // lastResult only keeps the latest attempt: remember waitlist / limit for this lesson.
      if (lr && (lr.kind === "waitlisted" || lr.kind === "limit") && !(outcome && outcome.kind === lr.kind)) st.outcomes[id] = { kind: lr.kind, at: lr.at || now };
      // Booked = Auto-Book booked it, or BoostApp lists a registration at that
      // slot (staff, by hand, the other device). A registration only counts as a
      // waitlist spot when Auto-Book itself got a waitlist reply for that date,
      // never from the page text alone:
      // the page text of a booked lesson can mention the waiting list too
      // (14 Dec 2026: a booked FLEXIBILITY kept its placeholder).
      // Once Auto-Book was put on the waiting list, a registration that no
      // longer reads like a waitlist entry means a spot came free.
      const ownWait = (outcome && outcome.kind === "waitlisted") || (lr && lr.kind === "waitlisted");
      const stillWaiting = ownWait && (!reg || /המתנה|waiting|wait ?list|ממתין/i.test(String(reg.text || "") + " " + String(reg.cancellation || "")));
      const booked = (t.bookedDates || []).includes(ds) || (reg && !stillWaiting);
      const waitKnown = stillWaiting;
      const limitKnown = (outcome && outcome.kind === "limit") || (lr && lr.kind === "limit");
      const fullKnown = outcome && outcome.kind === "full";
      // Booked, finished or out of reach: a reason for no placeholder.
      if (booked) return put(id, Object.assign(base, { want: null }));
      if (startMs + GCAL_LESSON_MIN * 60000 <= now) return put(id, Object.assign(base, { want: null }));
      if (waitKnown) return put(id, Object.assign(base, { want: { kind: "wait" } }));
      if ((t.skipDates || []).includes(ds)) {
        if (limitKnown) return put(id, Object.assign(base, { want: { kind: "limit" } }));
        return put(id, Object.assign(base, { want: null }));
      }
      const active = t.enabled !== false && cfg.autoBook !== false && horizon > 0 && ds >= today && ds <= endDate &&
        (t.mode === "date" || t.recurrence !== "once" || ds === onceDate) &&
        !(t.mode !== "date" && t.recurrence === "once" && (t.bookedDates || []).length);
      if (!active) return put(id, Object.assign(base, { want: null }));
      if (fullKnown && now >= base.openAt) return put(id, Object.assign(base, { want: { kind: "full" } }));
      put(id, Object.assign(base, { want: { kind: "planned" } }));
    });
  });
  return out;
}

function gcalBody(id, d, lang, deviceId) {
  const L = GCAL_I18N[lang] || GCAL_I18N.en;
  const name = d.className || "Lesson";
  const k = d.want.kind;
  const summary = k === "wait" ? `⏳ ${name} · ${L.wait}` : k === "full" ? `✗ ${name} · ${L.full}` : k === "limit" ? `✗ ${name} · ${L.limit}` : `◌ ${name} · ${L.planned}`;
  let description;
  if (k === "wait") description = L.descWait;
  else if (k === "full" || k === "limit") description = L.descFull;
  else {
    const o = studioParts(d.openAt);
    description = `${L.desc}\n${L.opens}: ${o.date} ${o.time}.\n${L.gone}`;
  }
  const end = gcalAddMin(d.date, d.time, GCAL_LESSON_MIN);
  return {
    id, summary, description,
    start: { dateTime: `${d.date}T${d.time}:00`, timeZone: STUDIO_TZ },
    end: { dateTime: `${end.date}T${end.time}:00`, timeZone: STUDIO_TZ },
    transparency: "opaque",
    reminders: { useDefault: false, overrides: [] },
    status: "confirmed",
    extendedProperties: { private: { autobook: "1", kind: k, dev: deviceId || "" } }
  };
}

// ---------------------------------------------------------------------------
// Sync: list the calendar, diff, write. Single-flight.
// ---------------------------------------------------------------------------
let _gcalSyncing = null;
async function gcalSync() {
  if (_gcalSyncing) return _gcalSyncing;
  _gcalSyncing = (async () => {
    const st0 = await getGcalState();
    if (!gcalConnected(st0)) return { skipped: true };
    const res = { at: Date.now(), created: 0, updated: 0, deleted: 0, error: null, errorCode: null, fixUrl: null };
    try {
      const calId = await gcalEnsureCalendar();
      const st = await getGcalState();
      const cfg = await getConfig();
      // Off on this device: it stops writing and removes only what it wrote
      // itself (its device mark); the other device's placeholders stay.
      const on = st.enabled && Number(st.horizonDays) > 0;
      const desired = on ? await gcalDesired(st) : {};
      const now = Date.now();
      const qs = new URLSearchParams({
        timeMin: new Date(now - 2 * 864e5).toISOString(), timeMax: new Date(now + GCAL_LIST_DAYS * 864e5).toISOString(),
        showDeleted: "true", singleEvents: "true", maxResults: "500"
      });
      const listed = await gcalJson(`/calendars/${encodeURIComponent(calId)}/events?${qs}`);
      const have = {};
      (listed.items || []).forEach(e => { have[e.id] = e; });
      const base = `/calendars/${encodeURIComponent(calId)}/events`;

      // Each event on its own: one failing write must not stop the rest, and
      // removals run first so a booked lesson's placeholder always goes.
      const errs = [];
      const one = async (fn) => { try { await fn(); } catch (x) { if (x && x.code === "api_off") throw x; errs.push(x); } };
      const del = (id) => gcalJson(`${base}/${id}`, { method: "DELETE" }).catch(x => { if (x.status !== 404 && x.status !== 410) throw x; });
      for (const id of Object.keys(desired)) {
        const e = have[id];
        if (!desired[id].want && e && e.status !== "cancelled") await one(async () => { await del(id); res.deleted++; });
      }
      for (const id of Object.keys(desired)) {
        const d = desired[id], e = have[id];
        const live = e && e.status !== "cancelled";
        if (!d.want) continue;
        await one(async () => {
        const body = gcalBody(id, d, cfg.lang, st.deviceId);
        if (live) {
          if (e.summary === body.summary && e.description === body.description &&
              String((e.start || {}).dateTime || "").slice(0, 16) === body.start.dateTime.slice(0, 16)) return;
          await gcalJson(`${base}/${id}`, { method: "PATCH", body: JSON.stringify(body) }); res.updated++;
          return;
        }
        // Deleted after registration opened: someone (the other device, or
        // the member by hand) had a reason. Leave it gone.
        if (e && e.status === "cancelled" && now >= d.openAt) return;
        try { await gcalJson(base, { method: "POST", body: JSON.stringify(body) }); res.created++; }
        catch (x) {
          if (x.status !== 409) throw x;
          // Id taken: exists on another device's write, or deleted earlier (Google keeps the id). Restore/overwrite.
          await gcalJson(`${base}/${id}`, { method: "PUT", body: JSON.stringify(body) }); res.updated++;
        }
        });
      }
      // Events for lessons this device knows nothing about: only its own leftovers go.
      for (const id of Object.keys(have)) {
        const e = have[id];
        if (desired[id] || e.status === "cancelled") continue;
        const p = (e.extendedProperties && e.extendedProperties.private) || {};
        const endMs = Date.parse((e.end && e.end.dateTime) || "") || 0;
        if ((p.dev && p.dev === st.deviceId) || (endMs && endMs <= now)) await one(async () => { await del(id); res.deleted++; });
      }
      if (errs.length) res.error = String(errs[0].message || errs[0]) + (errs.length > 1 ? ` (+${errs.length - 1} more)` : "");
      // Forget outcomes for lessons that are over.
      const outcomes = Object.assign({}, st.outcomes);
      Object.keys(outcomes).forEach(k => { if (now - (outcomes[k].at || 0) > 10 * 864e5) delete outcomes[k]; });
      await setGcalState({ outcomes, lastSync: res });
    } catch (e) {
      res.error = String(e && e.message || e);
      if (e && e.code) { res.errorCode = e.code; res.fixUrl = e.fixUrl || null; }
      await setGcalState({ lastSync: res });
    }
    return res;
  })();
  try {
    const r = await _gcalSyncing;
    if (r && !r.skipped) console.log("[Auto-Book] calendar sync:", `+${r.created} ~${r.updated} -${r.deleted}`, r.error ? "error: " + r.error : "ok");
    return r;
  } finally { _gcalSyncing = null; }
}

// Something changed (rule, skip, booking, sync): write soon. A timer for the
// running worker, plus an alarm in case it is stopped before the timer fires.
let _gcalTimer = null;
function gcalKick(delayMs) {
  getGcalState().then(st => {
    if (!gcalConnected(st)) return;
    const d = delayMs == null ? 4000 : delayMs;
    if (_gcalTimer) clearTimeout(_gcalTimer);
    _gcalTimer = setTimeout(() => { _gcalTimer = null; gcalSync().catch(() => {}); }, d);
    try { chrome.alarms.create(GCAL_SOON_ALARM, { when: Date.now() + Math.max(d, 30000) }); } catch (e) {}
  }).catch(() => {});
}

// Booking outcomes the rule data doesn't keep (lastResult only holds the
// latest): full at open, waitlisted, subscription limit.
async function gcalMarkOutcome(date, time, kind) {
  try {
    const st = await getGcalState();
    if (!gcalConnected(st)) return;
    const cfg = await getConfig();
    const id = gcalEventId(cfg.companyNum, date, time);
    if (st.outcomes[id] && st.outcomes[id].kind === kind) return;
    st.outcomes[id] = { kind, at: Date.now() };
    await setGcalState({ outcomes: st.outcomes });
    gcalKick();
  } catch (e) {}
}

async function gcalStatus() {
  const st = await getGcalState();
  const c = await gcalClient();
  return {
    connected: gcalConnected(st), needsReconnect: !!st.needsReconnect, enabled: !!st.enabled,
    horizonDays: st.horizonDays || 0, hasClient: !!(c.clientId && c.clientSecret), clientId: c.clientId || "",
    redirectUrl: (chrome.identity && chrome.identity.getRedirectURL) ? chrome.identity.getRedirectURL() : "",
    calendarId: st.calendarId || null, connectedAt: st.connectedAt || null, lastSync: st.lastSync || null
  };
}
