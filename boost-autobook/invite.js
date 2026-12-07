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

// Invite a friend (signed 7 Dec 2026): share a lesson, a week, a month or your
// weekly slots as plain text plus one link. The link carries everything; there
// is no server and no friend list.
//
//   https://philusha1983.github.io/boostapp/join/#v1.<base64url(JSON)>
//
// Everything after "#" stays in the browser (it is never sent to GitHub). The
// JSON is short on purpose, so a month still fits in a chat message:
//   { v:1,
//     s:{ c:companyNum, g:GetUrl token, n:studio name or "" },
//     l:[[date, "HH:MM", classNameType id|null, className, class id|null], ...],
//     w:[[weekday 0-6, "HH:MM", classNameType id|null, className], ...],
//     f:sender's first name or "",  h:language of the message,  x:expires "YYYY-MM-DD" }
//
// The same file runs in the extension's worker (importScripts), its pages, the
// Android app's screens and the site's landing page (docs/join/), so the link
// format and the message text exist once.
(function (root) {
  "use strict";

  const BASE = "https://philusha1983.github.io/boostapp/join/";
  const LANGS = ["en", "he", "ru", "uk", "ar"];
  const MAX_LESSONS = 40, MAX_WEEKLY = 14;

  // ---- base64url of UTF-8 (works in workers, pages and WebViews) ----------
  function b64urlEncode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(s) {
    let b = String(s).replace(/-/g, "+").replace(/_/g, "/");
    while (b.length % 4) b += "=";
    const bin = atob(b);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  // ---- strict checks: the link comes from anyone ----------------------------
  const isDate = (x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);
  const isTime = (x) => typeof x === "string" && /^\d{2}:\d{2}$/.test(x);
  const idOrNull = (x) => (x == null || x === "") ? null : (Number.isFinite(Number(x)) && Number(x) >= 0 && Number(x) < 1e12 ? Number(x) : undefined);
  const str = (x, max) => (typeof x === "string" && x.length <= max) ? x.replace(/[\u0000-\u001f\u007f‪-‮⁦-⁩]/g, "").trim() : undefined;

  function clean(p) {
    if (!p || typeof p !== "object" || p.v !== 1) return null;
    const s = p.s || {};
    const c = String(s.c == null ? "" : s.c);
    if (!/^\d{1,12}$/.test(c)) return null;
    const g = String(s.g == null ? "" : s.g);
    if (!/^[A-Za-z0-9]{0,40}$/.test(g)) return null;
    const n = str(s.n == null ? "" : s.n, 80); if (n === undefined) return null;
    const out = { v: 1, s: { c, g, n }, l: [], w: [], f: "", h: "en", x: null };
    const l = Array.isArray(p.l) ? p.l : [], w = Array.isArray(p.w) ? p.w : [];
    if (l.length > MAX_LESSONS || w.length > MAX_WEEKLY || (!l.length && !w.length)) return null;
    for (const r of l) {
      if (!Array.isArray(r) || !isDate(r[0]) || !isTime(r[1])) return null;
      const type = idOrNull(r[2]), id = idOrNull(r[4]), name = str(r[3] == null ? "" : r[3], 80);
      if (type === undefined || id === undefined || name === undefined) return null;
      out.l.push([r[0], r[1], type, name, id]);
    }
    for (const r of w) {
      if (!Array.isArray(r) || !Number.isInteger(r[0]) || r[0] < 0 || r[0] > 6 || !isTime(r[1])) return null;
      const type = idOrNull(r[2]), name = str(r[3] == null ? "" : r[3], 80);
      if (type === undefined || name === undefined) return null;
      out.w.push([r[0], r[1], type, name]);
    }
    const f = str(p.f == null ? "" : p.f, 40); if (f === undefined) return null;
    out.f = f;
    out.h = LANGS.includes(p.h) ? p.h : "en";
    out.x = isDate(p.x) ? p.x : null;
    return out;
  }

  // ---- link <-> payload ----------------------------------------------------
  function encode(p) {
    const c = clean(p);
    if (!c) throw new Error("invite: bad payload");
    return BASE + "#v1." + b64urlEncode(JSON.stringify(c));
  }
  // Accepts the whole link, just its "#v1...." part, or a message that holds it.
  function decode(text) {
    const m = String(text || "").match(/#?v1\.([A-Za-z0-9_-]{8,8000})/);
    if (!m) return { ok: false, why: "nolink" };
    let p;
    try { p = JSON.parse(b64urlDecode(m[1])); } catch (e) { return { ok: false, why: "broken" }; }
    const c = clean(p);
    return c ? { ok: true, p: c } : { ok: false, why: "broken" };
  }
  const isInviteUrl = (u) => typeof u === "string" && u.startsWith(BASE) && /#v1\./.test(u);
  // The link's last lesson day (weekly-only invites don't expire).
  function expires(lessons) {
    const d = lessons.map(r => r[0]).sort();
    return d.length ? d[d.length - 1] : null;
  }

  // ---- the message ----------------------------------------------------------
  // Hebrew has a gendered first person. The sender's form follows the body
  // figure set for the muscle map; with none set the text uses the past tense,
  // which has no gender. Lines addressed to the friend are always neutral.
  const MSG = {
    en: { many: "Want to train together? I'm going to these lessons{at}:", one: "Want to train together? I'm going to this lesson{at}:",
          slots: "I train every week{at}:", at: " at {s}", tail: "Book them too (Auto-Book adds them in one tap):",
          me: "{n} here. ", every: "Every {wd}" },
    he: { many: { male: "בא לך להתאמן ביחד? אני נרשם לשיעורים האלה{at}:", female: "בא לך להתאמן ביחד? אני נרשמת לשיעורים האלה{at}:", neutral: "בא לך להתאמן ביחד? נרשמתי לשיעורים האלה{at}:" },
          one: { male: "בא לך להתאמן ביחד? אני נרשם לשיעור הזה{at}:", female: "בא לך להתאמן ביחד? אני נרשמת לשיעור הזה{at}:", neutral: "בא לך להתאמן ביחד? נרשמתי לשיעור הזה{at}:" },
          slots: { male: "אני מתאמן כל שבוע{at}:", female: "אני מתאמנת כל שבוע{at}:", neutral: "השיעורים הקבועים שלי כל שבוע{at}:" },
          at: " ב-{s}", tail: "אפשר להירשם גם. עם Auto-Book זה בהקשה אחת:", me: "זה {n}. ", every: "כל {wd}" },
    ru: { many: "Пойдём на тренировку вместе? Я иду на эти занятия{at}:", one: "Пойдём на тренировку вместе? Я иду на это занятие{at}:",
          slots: "Я тренируюсь каждую неделю{at}:", at: " в {s}", tail: "Запишись тоже (Auto-Book добавит их одним нажатием):",
          me: "Это {n}. ", every: "Каждую неделю: {wd}" },
    uk: { many: "Ходімо на тренування разом? Я йду на ці заняття{at}:", one: "Ходімо на тренування разом? Я йду на це заняття{at}:",
          slots: "Я тренуюся щотижня{at}:", at: " в {s}", tail: "Запишись і ти (Auto-Book додасть їх одним дотиком):",
          me: "Це {n}. ", every: "Щотижня: {wd}" },
    ar: { many: "هل نتدرب معًا؟ سأحضر هذه الحصص{at}:", one: "هل نتدرب معًا؟ سأحضر هذه الحصة{at}:",
          slots: "أتدرب كل أسبوع{at}:", at: " في {s}", tail: "احجزها أنت أيضًا. مع Auto-Book تكفي نقرة واحدة:",
          me: "معك {n}. ", every: "أسبوعيًا: {wd}", sep: "، " },
  };
  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => v[k] != null ? v[k] : m);
  const pick = (x, sex) => (x && typeof x === "object") ? (x[sex] || x.neutral) : x;
  // Studio dates: "Fri 11 Dec" in the message's language.
  function dayLabel(date, lang) {
    try { return new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z")); }
    catch (e) { return date; }
  }
  function weekdayLabel(wd, lang) {
    // 4 Jan 2026 was a Sunday.
    try { return new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 4 + wd, 12))); }
    catch (e) { return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][wd]; }
  }
  const ISO = "⁨", PDI = "⁩";   // keep "11:00 FUNCTIONAL" in order inside Hebrew/Arabic text
  // opts: { lang, sex: "male"|"female"|"neutral" }
  function text(p, url, opts) {
    const lang = LANGS.includes(opts && opts.lang) ? opts.lang : "en";
    const sex = (opts && opts.sex) || "neutral";
    const M = MSG[lang];
    const at = p.s.n ? fill(M.at, { s: p.s.n }) : "";
    const lines = [];
    let head;
    if (p.l.length) head = pick(p.l.length === 1 ? M.one : M.many, sex);
    else head = pick(M.slots, sex);
    lines.push((p.f ? fill(M.me, { n: p.f }) : "") + fill(head, { at }));
    const sep = M.sep || ", ";
    p.l.forEach(r => lines.push(ISO + dayLabel(r[0], lang) + sep + r[1] + " " + r[3] + PDI));
    p.w.forEach(r => lines.push(ISO + fill(M.every, { wd: weekdayLabel(r[0], lang) }) + sep + r[1] + " " + r[3] + PDI));
    lines.push(M.tail);
    lines.push(url);
    return lines.join("\n");
  }

  const api = { BASE, LANGS, encode, decode, clean, isInviteUrl, expires, text, dayLabel, weekdayLabel };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Invite = api;
})(typeof self !== "undefined" ? self : this);
