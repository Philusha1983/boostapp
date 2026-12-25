// Tests for lessons cancelled after Auto-Book booked them (Philip, 25 Dec 2026:
// a cancelled one-off lesson stayed "Booked" after he used its credit elsewhere).
//   node android-app/tools/cancel-test.js
// Runs the real background.js with a fake chrome and a fake BoostApp page.
// Nothing leaves the machine.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const EXT = path.join(__dirname, "../../boost-autobook");
const clone = (x) => JSON.parse(JSON.stringify(x));

function engine(seed) {
  const store = clone(seed), handlers = [];
  const ev = (l) => ({ addListener: (f) => l && l.push(f), removeListener: () => {} });
  const chrome = {
    storage: { onChanged: ev(), local: {
      get: async (k) => { if (k == null) return clone(store); const o = {}; [].concat(typeof k === "object" && !Array.isArray(k) ? Object.keys(k) : k).forEach(x => { if (store[x] !== undefined) o[x] = clone(store[x]); }); return o; },
      set: async (o) => { Object.assign(store, clone(o)); }, remove: async (k) => [].concat(k).forEach(x => delete store[x]) } },
    alarms: { onAlarm: ev(), create: async () => {}, clear: async () => {}, get: async () => null, getAll: async () => [] },
    runtime: { onMessage: ev(handlers), onInstalled: ev(), onStartup: ev(), getURL: (x) => x, getManifest: () => ({ version: "0" }), sendMessage: async () => {} },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, setTitle: async () => {}, setIcon: async () => {} },
    notifications: { create: () => {}, onClicked: ev(), onButtonClicked: ev() },
    cookies: { getAll: async () => [], get: async () => null }, tabs: { onUpdated: ev(), onRemoved: ev(), query: async () => [] },
    scripting: {}, identity: { getRedirectURL: () => "" }
  };
  const ctx = { console, URL, URLSearchParams, Intl, TextEncoder, crypto, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, chrome,
    fetch: async () => { throw new Error("offline"); }, importScripts: (...fs_) => fs_.forEach(f => /^(ui|review)-engine/.test(f) || vm.runInContext(fs.readFileSync(path.join(EXT, f), "utf8"), ctx)) };
  ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(EXT, "background.js"), "utf8") + `
    ;scheduleFitbitLessonAlarms = async () => {}; schedulePlanAlarms = async () => {}; planCaptureTick = async () => {};
    gcalKick = () => {}; gcalSync = async () => {}; updateBadgeAndTitle = async () => {}; adoptStudio = async () => {}; syncHome = async () => { if (self.HOME) await self.HOME(); return true; };
    runInBoostTab = async (f, a) => self.PAGE(f.name, a);
    self.api = { studioParts, studioTimeMs, computePlan, resolveTargetDate, enrichTarget, addSlotCore };`, ctx);
  const send = (msg) => new Promise(r => { for (const h of handlers) h(msg, {}, r); });
  return { store, send, ctx, api: ctx.api };
}

const DAY = 864e5, NOW = Date.now(), tmp = engine({}).api;
const sd = (off) => tmp.studioParts(NOW + off * DAY).date, wd = (ds) => new Date(ds + "T12:00:00Z").getUTCDay();
const T = (o) => Object.assign({ mode: "weekly", recurrence: "weekly", enabled: true, bookedDates: [], skipDates: [], lastResult: null, info: null }, o);
const A = sd(1), B = sd(3);
const reg = (ds, time, name, id) => ({ className: name, time, startAt: tmp.studioTimeMs(ds, time + ":00"), bookingActId: id });
const bookedLongAgo = (ds) => ({ date: ds, kind: "booked", at: NOW - 3600e3 });
const flex = T({ id: "flex", classFilter: "FLEXIBILITY", time: "11:00", weekday: wd(A) });
const once = T({ id: "once", mode: "date", date: B, recurrence: "once", enabled: false, classFilter: "FUNCTIONAL", time: "20:00", bookedDates: [B], lastResult: bookedLongAgo(B), info: { status: "booked", resolvedDate: B } });
const weekly = T({ id: "wk", classFilter: "FUNCTIONAL", time: "20:00", weekday: wd(B), bookedDates: [B], lastResult: bookedLongAgo(B), info: { status: "booked", resolvedDate: B } });
const seed = (targets, regs) => ({ bsab_config: { companyNum: "1", getUrl: "demo", autoBook: true }, bsab_auth: { loggedIn: true }, bsab_targets: targets,
  bsab_subscription: { items: [{ name: "13", monthly: { max: 13, use: 13, remaining: 0 }, startDate: sd(-20), endDate: sd(5) }] },
  bsab_registrations: { items: regs, syncedAt: NOW - 3600e3 } });
const home = (items, o) => ({ cmd: "syncFromPage", payload: Object.assign({ loggedIn: true, eventsReady: true, events: { items, empty: !items.length, sure: true }, syncedAt: Date.now() }, o) });
const rule = (e, id) => e.store.bsab_targets.find(t => t.id === id);

let n = 0;
let bad = 0;
async function t(name, fn) { n++; try { await fn(); console.log("ok -", name); } catch (e) { bad++; console.log("FAILED -", name, "\n  ", e.message.replace(/\n+/g, "\n   ")); } }

(async () => {
  await t("cancel in Auto-Book: a one-off lesson is gone, even if the Home re-read fails", async () => {
    const e = engine(seed([flex, once], [reg(B, "20:00", "FUNCTIONAL", 77)]));
    e.ctx.PAGE = (f, a) => { assert.equal(f, "cancelInPage"); assert.equal(a[1], 77); return { ok: true }; };
    const r = await e.send({ cmd: "cancelRegistration", actId: 77 });
    assert.equal(r.ok, true); assert.equal(rule(e, "once"), undefined); assert.equal(e.store.bsab_registrations.items.length, 0);
    assert.ok(rule(e, "flex"));
  });
  await t("...and the same lesson can be added again", async () => {
    const e = engine(seed([once], [reg(B, "20:00", "FUNCTIONAL", 77)]));
    e.ctx.PAGE = () => ({ ok: true });
    await e.send({ cmd: "cancelRegistration", actId: 77 });
    await e.api.addSlotCore({ date: B, time: "20:00", className: "FUNCTIONAL" });
    assert.equal(e.store.bsab_targets.length, 1); assert.equal(e.store.bsab_targets[0].enabled, true);
  });
  await t("cancel in Auto-Book: a weekly lesson becomes Skipped and isn't booked again", async () => {
    const e = engine(seed([weekly], [reg(B, "20:00", "FUNCTIONAL", 77)]));
    e.ctx.PAGE = () => ({ ok: true });
    await e.send({ cmd: "cancelRegistration", actId: 77 });
    const w = rule(e, "wk");
    assert.deepEqual([w.bookedDates, w.skipDates, w.enabled, w.lastResult.kind], [[], [B], true, "cancelled"]);
    assert.notEqual(e.api.resolveTargetDate(w), B);
    assert.equal((await e.api.computePlan()).byRule.wk[0].status, "skipped");
  });
  await t("cancel in Auto-Book: a weekly slot that was booked by hand isn't booked again either", async () => {
    const e = engine(seed([Object.assign({}, weekly, { bookedDates: [], lastResult: null })], [reg(B, "20:00", "FUNCTIONAL", 77)]));
    e.ctx.PAGE = () => ({ ok: true });
    await e.send({ cmd: "cancelRegistration", actId: 77 });
    assert.deepEqual(rule(e, "wk").skipDates, [B]);
  });
  await t("a refused cancel changes nothing", async () => {
    const e = engine(seed([weekly, once], [reg(B, "20:00", "FUNCTIONAL", 77)]));
    e.ctx.PAGE = () => ({ ok: false, msg: "too late" });
    const r = await e.send({ cmd: "cancelRegistration", actId: 77 });
    assert.equal(r.ok, false); assert.deepEqual(rule(e, "wk").bookedDates, [B]); assert.ok(rule(e, "once")); assert.equal(e.store.bsab_registrations.items.length, 1);
  });
  await t("cancelled elsewhere, 0 of 13 left (Philip's case): the next Home read clears it", async () => {
    const e = engine(seed([flex, once, Object.assign({}, weekly, { id: "wk2" })], [reg(A, "11:00", "FLEXIBILITY", 5)]));
    await e.send(home([reg(A, "11:00", "FLEXIBILITY", 5)]));
    assert.equal(rule(e, "once"), undefined);
    assert.deepEqual([rule(e, "wk2").bookedDates, rule(e, "wk2").skipDates], [[], [B]]);
  });
  await t("still listed on Home: stays booked", async () => {
    const e = engine(seed([weekly, once], []));
    await e.send(home([reg(B, "20:00", "FUNCTIONAL", 77)]));
    assert.deepEqual(rule(e, "wk").bookedDates, [B]); assert.ok(rule(e, "once"));
  });
  await t("not trusted: page not rendered, signed out, unsure empty list, unreadable row, booked a moment ago", async () => {
    const keep = async (msg, tg) => { const e = engine(seed([tg || weekly], [])); await e.send(msg); assert.deepEqual(rule(e, "wk").bookedDates, [B]); };
    await keep(home([], { eventsReady: false, events: null }));
    await keep(home([], { loggedIn: false }));
    await keep(home([], { events: { items: [], empty: true, sure: false } }));
    await keep(home([{ className: "X", startAt: null }]));
    await keep(home([]), Object.assign({}, weekly, { lastResult: { date: B, kind: "booked", at: Date.now() - 20e3 } }));
  });
  await t("past booked dates are left alone", async () => {
    const e = engine(seed([Object.assign({}, weekly, { bookedDates: [sd(-4)] })], []));
    await e.send(home([]));
    assert.deepEqual(rule(e, "wk").bookedDates, [sd(-4)]); assert.deepEqual(rule(e, "wk").skipDates, []);
  });
  await t("a skipped date booked again by hand counts as booked", async () => {
    const e = engine(seed([Object.assign({}, weekly, { bookedDates: [], skipDates: [B] })], [reg(B, "20:00", "FUNCTIONAL", 78)]));
    assert.equal((await e.api.computePlan()).byRule.wk[0].status, "booked");
  });
  console.log((n - bad) + " of " + n + " passed");
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error("FAILED", e); process.exit(1); });
