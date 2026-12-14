// Tests for boost-autobook/calendar.js (calendar placeholders, signed 7 Dec 2026).
//   node android-app/tools/calendar-test.js
// Runs the real calendar.js against an in-memory Google Calendar and two
// "devices" (phone + laptop) sharing it. Nothing leaves the machine.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const EXT = path.join(__dirname, "../../boost-autobook");
const bg = fs.readFileSync(path.join(EXT, "background.js"), "utf8");
const cut = (from, to) => { const i = bg.indexOf(from), j = bg.indexOf(to, i); assert(i >= 0 && j > i, from); return bg.slice(i, j); };
// The real time helpers and resolveTargetDate from background.js.
const HELPERS = cut("const STUDIO_TZ", "const DEFAULT_CONFIG") + "\n" +
  cut("function pad(n)", "// Find the class object") + "\nconst WINDOW_KEY = \"bsab_studio_window\";\n";

// ---- fake Google Calendar ------------------------------------------------------
const G = { calendars: {}, events: {}, n: 0, listable: true };   // events[calId][id] = event
function gReply(status, body) { return { ok: status < 300, status, json: async () => body || {} }; }
async function gFetch(url, o) {
  o = o || {};
  const m = o.method || "GET";
  const u = new URL(url);
  const p = decodeURIComponent(u.pathname.replace("/calendar/v3", ""));
  const body = o.body ? JSON.parse(o.body) : null;
  if (url.startsWith("https://oauth2.googleapis.com/revoke")) return gReply(200);
  if (G.off) return gReply(403, { error: { code: 403, status: "PERMISSION_DENIED",
    message: "Google Calendar API has not been used in project 947625294503 before or it is disabled. Enable it by visiting https://console.developers.google.com/apis/api/calendar-json.googleapis.com/overview?project=947625294503 then retry.",
    errors: [{ reason: "accessNotConfigured", domain: "usageLimits" }],
    details: [{ "@type": "type.googleapis.com/google.rpc.ErrorInfo", reason: "SERVICE_DISABLED", metadata: { activationUrl: "https://console.developers.google.com/apis/api/calendar-json.googleapis.com/overview?project=947625294503" } }] } });
  let r;
  if (p === "/users/me/calendarList" && m === "GET") {
    if (!G.listable) return gReply(403, { error: { message: "insufficient scope" } });
    return gReply(200, { items: Object.values(G.calendars) });
  }
  if ((r = p.match(/^\/users\/me\/calendarList\/(.+)$/))) return gReply(200);
  if (p === "/calendars" && m === "POST") { const id = "cal" + (++G.n) + "@group.calendar.google.com"; G.calendars[id] = Object.assign({ id }, body); G.events[id] = {}; return gReply(200, G.calendars[id]); }
  if ((r = p.match(/^\/calendars\/([^/]+)$/))) {
    if (!G.calendars[r[1]]) return gReply(404);
    if (m === "DELETE") { delete G.calendars[r[1]]; delete G.events[r[1]]; return gReply(204); }
    return gReply(200, G.calendars[r[1]]);
  }
  if ((r = p.match(/^\/calendars\/([^/]+)\/events(?:\/([^/]+))?$/))) {
    const ev = G.events[r[1]]; if (!ev) return gReply(404);
    const id = r[2];
    if (!id && m === "GET") return gReply(200, { items: Object.values(ev).filter(e => u.searchParams.get("showDeleted") === "true" || e.status !== "cancelled") });
    if (!id && m === "POST") { if (ev[body.id]) return gReply(409, { error: { message: "The requested identifier already exists." } }); ev[body.id] = Object.assign({}, body); return gReply(200, ev[body.id]); }
    if (!ev[id]) return gReply(404);
    if (m === "DELETE") { if (ev[id].status === "cancelled") return gReply(410); ev[id].status = "cancelled"; return gReply(204); }
    if (m === "PATCH" && G.failPatch) return gReply(500, { error: { message: "backend error" } });
    if (m === "PATCH" || m === "PUT") { ev[id] = Object.assign(m === "PUT" ? {} : ev[id], body, { id }); return gReply(200, ev[id]); }
  }
  throw new Error("unexpected " + m + " " + url);
}
const live = (calId) => Object.values(G.events[calId] || {}).filter(e => e.status !== "cancelled");

// ---- one "device": its own storage + the real calendar.js ----------------------
function device(name, seed) {
  const store = JSON.parse(JSON.stringify(seed));
  const ctx = {
    console, URL, URLSearchParams, Intl, Date, Math, JSON, Promise, setTimeout: () => 0, clearTimeout: () => {},
    fetch: gFetch,
    chrome: {
      storage: { local: {
        get: async (k) => { const ks = Array.isArray(k) ? k : [k]; const o = {}; ks.forEach(x => { if (store[x] !== undefined) o[x] = JSON.parse(JSON.stringify(store[x])); }); return o; },
        set: async (o) => { Object.assign(store, JSON.parse(JSON.stringify(o))); }
      } },
      alarms: { create() {} },
      identity: { getRedirectURL: () => "https://x.chromiumapp.org/", launchWebAuthFlow: async () => "https://x.chromiumapp.org/?code=abc" }
    },
    GH_AUTH_URL: "https://accounts.google.com/o/oauth2/v2/auth", GH_REVOKE_URL: "https://oauth2.googleapis.com/revoke",
    ghTokenRequest: async () => ({ access_token: "at-" + name, refresh_token: "rt-" + name, expires_in: 3600, scope: "https://www.googleapis.com/auth/calendar.app.created" }),
    makeCodeVerifier: () => "v", makeCodeChallenge: async () => "c",
    getFitbitState: async () => store.bsab_fitbit || {}, setFitbitState: async (p) => { store.bsab_fitbit = Object.assign(store.bsab_fitbit || {}, p); return store.bsab_fitbit; },
    getConfig: async () => Object.assign({ companyNum: "256826", autoBook: true, lang: "en" }, store.bsab_config || {}),
    getTargets: async () => JSON.parse(JSON.stringify(store.bsab_targets || []))
  };
  vm.createContext(ctx);
  vm.runInContext(HELPERS + fs.readFileSync(path.join(EXT, "calendar.js"), "utf8") +
    "\n;this.api={gcalConnect,gcalSync,gcalMarkOutcome,gcalStatus,gcalDisconnect,setGcalState,getGcalState,gcalEventId,studioTimeMs,studioParts};", ctx);
  ctx.api.store = store;
  return ctx.api;
}

// ---- data around "now" ------------------------------------------------------------
const NOW = Date.now(), DAY = 864e5;
const tmp = device("tmp", {});
const sd = (off) => tmp.studioParts(NOW + off * DAY).date;
const wdOf = (ds) => new Date(ds + "T12:00:00Z").getUTCDay();
// FUNCTIONAL 11:00 on the weekday 2 days ahead (registration already open),
// FLEXIBILITY 19:00 on the weekday 6 days ahead, and a phone-only STRENGTH rule.
const dF = sd(2), dX = sd(6);   // dF: registration already open (72 h window) whatever the time of day
const T = (o) => Object.assign({ mode: "weekly", recurrence: "weekly", enabled: true, bookedDates: [], skipDates: [], lastResult: null }, o);
const SEED = {
  bsab_fitbit: { clientId: "cid", clientSecret: "sec" },
  bsab_studio_window: { hours: 72 },
  bsab_targets: [
    T({ id: "f", classFilter: "FUNCTIONAL", time: "11:00", weekday: wdOf(dF) }),
    T({ id: "x", classFilter: "FLEXIBILITY", time: "19:00", weekday: wdOf(dX) })
  ],
  bsab_registrations: { items: [] }
};

let n = 0;
async function t(name, fn) { await fn(); n++; console.log("ok -", name); }

(async () => {
  const phone = device("phone", Object.assign({}, SEED, { bsab_targets: SEED.bsab_targets.concat([T({ id: "s", classFilter: "STRENGTH", time: "08:30", weekday: wdOf(sd(5)) })]) }));
  const laptop = device("laptop", SEED);
  let cal;

  await t("connect creates one calendar and the 14-day placeholders", async () => {
    await phone.gcalConnect();
    await phone.gcalSync();
    cal = (await phone.getGcalState()).calendarId;
    assert.equal(Object.keys(G.calendars).length, 1);
    const evs = live(cal);
    // 14 days: 2 FUNCTIONAL + 2 FLEXIBILITY + 2 STRENGTH (each weekday appears twice in 15 days, sometimes 3)
    assert(evs.length >= 6 && evs.length <= 9, "count " + evs.length);
    const f = evs.find(e => e.id === phone.gcalEventId("256826", dF, "11:00"));
    assert.equal(f.summary, "◌ FUNCTIONAL · planned");
    assert.equal(f.start.dateTime, dF + "T11:00:00");
    assert.equal(f.end.dateTime, dF + "T12:00:00");
    assert.match(f.description, /Registration opens: /);
    assert(/^[a-v0-9]{5,1024}$/.test(f.id), "base32hex id");
  });

  await t("second device finds the same calendar and writes no duplicates", async () => {
    await laptop.gcalConnect();
    await laptop.gcalSync();
    assert.equal(Object.keys(G.calendars).length, 1);
    assert.equal((await laptop.getGcalState()).calendarId, cal);
    const ids = live(cal).map(e => e.id);
    assert.equal(ids.length, new Set(ids).size);
  });

  await t("booked → placeholder deleted (both devices agree)", async () => {
    const id = phone.gcalEventId("256826", dF, "11:00");
    phone.store.bsab_targets[0].bookedDates = [dF];
    await phone.gcalSync();
    assert(!live(cal).some(e => e.id === id));
    // The laptop hasn't heard yet (stale). Registration opened, someone deleted it: not brought back.
    await laptop.gcalSync();
    assert(!live(cal).some(e => e.id === id), "laptop must not recreate after open");
  });

  await t("laptop leaves the phone-only rule's placeholders alone", async () => {
    const sId = phone.gcalEventId("256826", sd(5), "08:30");
    assert(live(cal).some(e => e.id === sId));
  });

  await t("waitlisted → renamed ⏳ and kept", async () => {
    const id = phone.gcalEventId("256826", dX, "19:00");
    const x = phone.store.bsab_targets[1];
    x.skipDates = [dX]; x.lastResult = { date: dX, kind: "waitlisted", at: NOW };
    await phone.gcalSync();
    assert.equal(G.events[cal][id].summary, "⏳ FLEXIBILITY · waitlist");
    // lastResult moves on next week: the outcome is remembered.
    x.lastResult = { date: sd(13), kind: "booked", at: NOW };
    await phone.gcalSync();
    assert.equal(G.events[cal][id].summary, "⏳ FLEXIBILITY · waitlist");
    // Then a spot opens and the registration shows up: gone.
    phone.store.bsab_registrations.items = [{ className: "FLEXIBILITY", startAt: phone.studioTimeMs(dX, "19:00:00"), text: "FLEXIBILITY" }];
    await phone.gcalSync();
    assert(!live(cal).some(e => e.id === id));
  });

  await t("booked elsewhere, page text mentions the waiting list → placeholder still goes (14 Dec bug)", async () => {
    const d3 = tmp.studioParts(phone.studioTimeMs(dX, "19:00:00") + 14 * DAY).date;
    await phone.setGcalState({ horizonDays: 28 }); await phone.gcalSync();
    const id = phone.gcalEventId("256826", d3, "19:00");
    assert(live(cal).some(e => e.id === id), "placeholder exists first");
    phone.store.bsab_registrations.items.push({ className: "FLEXIBILITY", startAt: phone.studioTimeMs(d3, "19:00:00"),
      text: "FLEXIBILITY שחף נאור 19:00 רשימת המתנה: 3" });
    await phone.gcalSync();
    assert(!live(cal).some(e => e.id === id), "placeholder removed");
    await phone.setGcalState({ horizonDays: 14 }); await phone.gcalSync();
  });

  await t("one failing write doesn't block a removal", async () => {
    const d2 = tmp.studioParts(phone.studioTimeMs(dX, "19:00:00") + 7 * DAY).date;
    const id = phone.gcalEventId("256826", d2, "19:00");
    assert(live(cal).some(e => e.id === id));
    phone.store.bsab_config = { lang: "he" };          // every other placeholder now wants a PATCH…
    G.failPatch = true;                                // …and every PATCH fails
    phone.store.bsab_targets[1].bookedDates.push(d2);
    const r = await phone.gcalSync();
    assert(!live(cal).some(e => e.id === id), "booked placeholder removed anyway");
    assert(r.error, "the failures are reported");
    G.failPatch = false; phone.store.bsab_config = {};
    phone.store.bsab_targets[1].bookedDates = phone.store.bsab_targets[1].bookedDates.filter(x => x !== d2);
    await phone.gcalSync();
  });

  await t("full at open → renamed ✗ until booked", async () => {
    // Move FUNCTIONAL's booking back off; mark the NEXT week's FUNCTIONAL full after its opening.
    const d2 = tmp.studioParts(phone.studioTimeMs(dF, "11:00:00") + 7 * DAY).date;
    const id = phone.gcalEventId("256826", d2, "11:00");
    await phone.gcalMarkOutcome(d2, "11:00", "full");
    await phone.gcalSync();
    // Opens 72 h before: still in the future for next week, so it stays "planned".
    assert.equal(G.events[cal][id].summary, "◌ FUNCTIONAL · planned");
    // A lesson whose window already opened (dF is ~3 days out = open now-ish) shows ✗.
    const s = phone.store.bsab_targets[2]; const d5 = sd(1);
    s.weekday = wdOf(d5);
    await phone.gcalMarkOutcome(d5, "08:30", "full");
    await phone.gcalSync();
    assert.equal(G.events[cal][phone.gcalEventId("256826", d5, "08:30")].summary, "✗ STRENGTH · not booked (full)");
  });

  await t("skip a date → deleted; unskip before opening → back", async () => {
    const d2 = tmp.studioParts(phone.studioTimeMs(dX, "19:00:00") + 7 * DAY).date;
    const id = phone.gcalEventId("256826", d2, "19:00");
    assert(live(cal).some(e => e.id === id));
    phone.store.bsab_targets[1].skipDates.push(d2);
    await phone.gcalSync();
    assert(!live(cal).some(e => e.id === id));
    phone.store.bsab_targets[1].skipDates = phone.store.bsab_targets[1].skipDates.filter(d => d !== d2);
    await phone.gcalSync();
    assert(live(cal).some(e => e.id === id), "restored (id reused via PUT after 409)");
  });

  await t("horizon 8 weeks adds more, 14 days trims back", async () => {
    const before = live(cal).length;
    await phone.setGcalState({ horizonDays: 56 }); await phone.gcalSync();
    const more = live(cal).length;
    assert(more > before + 6, `${before} → ${more}`);
    await phone.setGcalState({ horizonDays: 14 }); await laptop.setGcalState({ horizonDays: 14 }); await phone.gcalSync();
    assert(live(cal).length <= before + 1);
  });

  await t("off on one device removes only what it wrote", async () => {
    await laptop.setGcalState({ enabled: false }); await laptop.gcalSync();
    const left = live(cal);
    assert(left.length > 0, "phone's placeholders stay");
    assert(left.every(e => e.extendedProperties.private.dev !== (laptop.store.bsab_gcal.deviceId)));
  });

  await t("auto-book off → that device clears its known lessons", async () => {
    phone.store.bsab_config = { autoBook: false };
    await phone.gcalSync();
    assert.equal(live(cal).filter(e => /planned/.test(e.summary)).length, 0);
    phone.store.bsab_config = { autoBook: true };
  });

  await t("calendar not listable: device creates its own (documented limitation)", async () => {
    G.listable = false;
    const third = device("third", SEED);
    await third.gcalConnect();
    assert.equal(Object.keys(G.calendars).length, 2);
    await third.gcalDisconnect();
    G.listable = true;
  });

  await t("spare Auto-Book calendars (14 Dec bug): devices settle on one, stale placeholders go with the spares", async () => {
    // A spare calendar left by an earlier connect, holding an old placeholder nobody syncs.
    const spare = "zzspare@group.calendar.google.com";
    G.calendars[spare] = { id: spare, summary: "Auto-Book · planned", description: "x (autobook-placeholders)" };
    G.events[spare] = { old: { id: "old", status: "confirmed", summary: "◌ FLEXIBILITY · planned" } };
    // And one device pointing at a different spare that sorts first.
    const first = "aaspare@group.calendar.google.com";
    G.calendars[first] = { id: first, summary: "Auto-Book · planned", description: "x (autobook-placeholders)" };
    G.events[first] = {};
    await phone.gcalSync();
    assert.equal(Object.keys(G.calendars).filter(k => /autobook-placeholders/.test(G.calendars[k].description || "")).length, 1);
    assert.equal((await phone.getGcalState()).calendarId, first);
    assert(!G.calendars[spare] && !G.calendars[cal]);
    // The other device's saved calendar is gone: it moves to the same one.
    await laptop.gcalSync();
    assert.equal((await laptop.getGcalState()).calendarId, first);
    const ids = live(first).map(e => e.id);
    assert(ids.length > 0); assert.equal(ids.length, new Set(ids).size);
    cal = first;
  });

  await t("Calendar API off → friendly code + the project's fix link (sign-in still kept)", async () => {
    const realFetch = G.off;
    G.off = true;
    const d = device("off", SEED);
    await d.gcalConnect();
    const st = await d.gcalStatus();
    assert.equal(st.connected, true);
    assert.equal(st.lastSync.errorCode, "api_off");
    assert.equal(st.lastSync.fixUrl, "https://console.developers.google.com/apis/api/calendar-json.googleapis.com/overview?project=947625294503");
    const r = await d.gcalSync();
    assert.equal(r.errorCode, "api_off");
    G.off = false;
    await d.gcalSync();
    assert.equal((await d.gcalStatus()).lastSync.error, null);
    await d.gcalDisconnect();
  });

  await t("works with no Fitbit at all: client typed in the calendar card", async () => {
    const seed = Object.assign({}, SEED); delete seed.bsab_fitbit;
    const d = device("nofit", seed);
    let st = await d.gcalStatus();
    assert.equal(st.hasClient, false);
    await assert.rejects(d.gcalConnect(), /Client ID/);
    await d.gcalConnect("my-client.apps.googleusercontent.com", "my-secret");
    st = await d.gcalStatus();
    assert.equal(st.connected, true); assert.equal(st.hasClient, true);
    assert.equal(d.store.bsab_gcal.clientId, "my-client.apps.googleusercontent.com");
    assert(!d.store.bsab_fitbit.refreshToken, "Fitbit stays not connected");
    await d.gcalSync();
    assert(live(d.store.bsab_gcal.calendarId).length > 0, "placeholders written");
    // A Fitbit client set up later doesn't replace the calendar's own one.
    d.store.bsab_fitbit = { clientId: "other", clientSecret: "x" };
    assert.equal((await d.gcalStatus()).clientId, "my-client.apps.googleusercontent.com");
    await d.gcalDisconnect();
  });

  await t("disconnect deletes the calendar and forgets the token", async () => {
    await phone.gcalDisconnect();
    assert(!G.calendars[cal]);
    const s = await phone.gcalStatus();
    assert.equal(s.connected, false);
  });

  console.log(`\n${n} calendar tests passed`);
})().catch(e => { console.error(e); process.exit(1); });
