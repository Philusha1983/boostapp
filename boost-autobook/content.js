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

/* Auto-Book — content script (runs on the BoostApp Home page)
 *
 * This is the source of truth for sign-in + your data. While you're on the
 * Home page (where you're definitely authenticated), it:
 *   1. reads your client id from #clientHeaderId  -> proves you're signed in
 *   2. fetches your active subscription + balance via the API (in-page, with
 *      your session cookie)  -> reliable, no background guessing
 *   3. reads your upcoming registrations from the rendered widget
 * then sends everything to the background to cache for the popup.
 */
(() => {
  const API = "/controllerAction/OrderClasses.php";
  const ACT_API = "/controllerAction/ClientActivity.php";
  const TEXT = (el) => (el ? el.innerText.replace(/\s+/g, " ").trim() : "");

  // Israel wall-clock → epoch ms, independent of the device timezone.
  // (The page renders the studio's local times; a travelling laptop must not
  // reinterpret them in its own zone. Mirror of studioTimeMs in background.js.)
  const STUDIO_TZ = "Asia/Jerusalem";
  function tzOffsetMs(tz, date) {
    const p = {};
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
    }).formatToParts(date).forEach(x => { p[x.type] = x.value; });
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - date.getTime();
  }
  function ilTimeMs(y, mm, dd, HH, MM) {
    const naive = Date.UTC(y, mm - 1, dd, HH, MM, 0);
    const off = tzOffsetMs(STUDIO_TZ, new Date(naive));
    const off2 = tzOffsetMs(STUDIO_TZ, new Date(naive - off));
    return naive - off2;
  }

  function readClient() {
    const h = document.getElementById("clientHeaderId");
    if (!h || !h.dataset.id) return null;
    const nameEl = h.querySelector("span") || document.querySelector(".userNameBox span");
    const photoEl = document.querySelector('.imgBox img[alt="user"]') || document.querySelector(".iconsCon .imgBox img");
    return {
      clientId: h.dataset.id,
      companyNum: h.dataset.companynum || h.dataset.companyNum || null,
      name: nameEl ? nameEl.textContent.trim() : null,
      photo: photoEl ? photoEl.src : null
    };
  }

  async function fetchSubscriptions(client) {
    try {
      const r = await fetch(ACT_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "getClientActivitiesForHomePage",
          companyNum: Number(client.companyNum),
          clientId: Number(client.clientId),
          getAllSubscriptions: true
        })
      }).then(r => r.json());
      const data = (r && r.data) || [];
      return data.map(s => ({
        id: s.id, itemId: s.itemId, name: s.name, shortName: s.shortName,
        startDate: s.startDate, endDate: s.endDate, isFrozen: s.isFrozen,
        renewText: s.hokRenewDateText, renewDate: s.hokRenewDate,
        monthly: (s.limits && s.limits.monthly) ? {
          max: s.limits.monthly.max, use: s.limits.monthly.use,
          remaining: s.limits.monthly.remaining, text: s.limits.monthly.text
        } : null,
        daily: (s.limits && s.limits.daily) ? { max: s.limits.daily.max, text: s.limits.daily.text } : null
      }));
    } catch (e) { return null; }
  }

  function readEvents() {
    const c = document.querySelector(".client-booked__events__container");
    if (!c) return { empty: true, items: [] };
    if (c.classList.contains("client-booked__events__empty-container")) return { empty: true, items: [], sure: true };
    const items = [...document.querySelectorAll(".client-booked__event__item")].map(el => {
      const cancelBtn = el.querySelector(".js--class-cancel-with-new-model, .event__item--buttons-content button, .event__item--buttons-content .theme--btn");
      const dateText = TEXT(el.querySelector(".item--date"));
      // parse "...DD/MM ... HH:MM" into a sortable timestamp (for the icon tooltip)
      let startAt = null, time = null;
      const m = dateText.match(/(\d{1,2})\/(\d{1,2}).*?(\d{1,2}):(\d{2})/);
      if (m) {
        const dd = +m[1], mm = +m[2], HH = +m[3], MM = +m[4];
        time = String(HH).padStart(2, "0") + ":" + String(MM).padStart(2, "0");
        // The page shows the STUDIO's wall clock (Israel) — convert via the
        // studio timezone, not the device's, so timestamps stay correct when
        // the laptop travels. (Same logic as studioTimeMs in background.js.)
        const year = new Date().getFullYear();
        let ts = ilTimeMs(year, mm, dd, HH, MM);
        if (ts < Date.now() - 60 * 864e5) ts = ilTimeMs(year + 1, mm, dd, HH, MM); // year rollover
        startAt = ts;
      }
      return {
        className: TEXT(el.querySelector(".item--title")) || null,
        teacher: TEXT(el.querySelector(".item--guide")) || null,
        date: dateText || null,
        time, startAt,
        cancellation: TEXT(el.querySelector(".item-note")) || null,
        classId: el.dataset.classid || el.dataset.classId || null,
        bookingActId: cancelBtn ? (cancelBtn.dataset.classid || cancelBtn.dataset.classId || null) : null,
        text: TEXT(el).slice(0, 200)
      };
    });
    // sure: rows were there, or BoostApp itself said "none". A container that is
    // still empty may just be filling, so nothing may be dropped because of it.
    return { empty: items.length === 0, items, sure: items.length > 0 };
  }

  // Body figure for the muscle map (v1.7.0): read the gender on the user's own
  // BoostApp profile page, at most once a week and only while the setting is
  // "From my BoostApp profile". Read-only; the answer stays in this browser.
  // Matches the visible option text, so it doesn't depend on BoostApp's codes.
  const SEX_RE = /gender|sex|מין|מגדר/i;
  function sexFromText(s) {
    s = String(s || "").trim();
    if (/נקבה|אישה|female|woman|жен|أنثى/i.test(s)) return "female";
    if (/זכר|גבר|\bmale\b|\bman\b|муж|ذكر/i.test(s)) return "male";
    return null;
  }
  function readSex(doc) {
    const fields = [...doc.querySelectorAll("select, input[type=radio]")].filter(e => {
      const lab = (e.id && doc.querySelector(`label[for="${CSS.escape(e.id)}"]`)) || e.closest("label, .form-group, .form-row, div");
      return SEX_RE.test([e.name, e.id, lab ? lab.textContent.slice(0, 120) : ""].join(" "));
    });
    for (const e of fields) {
      if (e.tagName === "SELECT") { const o = e.options[e.selectedIndex]; const v = o && o.value !== "" ? sexFromText(o.text) : null; if (v) return v; }
      else if (e.checked) { const lab = (e.id && doc.querySelector(`label[for="${CSS.escape(e.id)}"]`)) || e.closest("label") || e.parentElement; const v = sexFromText(lab && lab.textContent) || sexFromText(e.value); if (v) return v; }
    }
    return null;
  }
  async function checkProfileSex() {
    try {
      const r = await chrome.runtime.sendMessage({ cmd: "bodyCheckDue" });
      if (!r || !r.due) return;
      const gu = new URLSearchParams(location.search).get("GetUrl") || r.getUrl;
      if (!gu) return;
      const res = await fetch(`/MyProfile.php?GetUrl=${encodeURIComponent(gu)}`, { credentials: "include" });
      if (!res.ok || !/MyProfile/i.test(res.url)) return;          // redirected (signed out) → try another day
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      chrome.runtime.sendMessage({ cmd: "profileSex", value: readSex(doc) });
    } catch (e) {}
  }

  // Which studio was this page actually served for? Only location.search is a
  // strong answer: BoostApp echoes whatever GetUrl it was handed back into the
  // page's own links, so a link-derived token is worthless on any page the
  // extension navigated. Both are reported; background.js knows which tabs it
  // navigated (and with what) and decides which — if either — to trust.
  function readGetUrl() {
    try { return new URLSearchParams(location.search).get("GetUrl") || null; } catch (e) { return null; }
  }
  function readLinkGetUrl() {
    try {
      for (const a of document.querySelectorAll('a[href*="GetUrl="]')) {
        const v = new URL(a.href, location.origin).searchParams.get("GetUrl");
        if (v) return v;
      }
    } catch (e) {}
    return null;
  }

  // The events widget renders only AFTER its XHR returns, so its container is
  // absent until then. We only trust an events read once the container exists.
  function eventsRendered() { return !!document.querySelector(".client-booked__events__container"); }

  async function syncNow(eventsReady) {
    const client = readClient();
    const loggedIn = !!client;                 // #clientHeaderId only renders when signed in
    let subscriptions = null;
    if (client) subscriptions = await fetchSubscriptions(client);
    const payload = {
      loggedIn,
      client,
      subscriptions,
      // Only include events when the widget has rendered — otherwise the
      // background must NOT overwrite the cached list with a premature empty.
      events: eventsReady ? readEvents() : null,
      eventsReady: !!eventsReady,
      pageGetUrl: readGetUrl(),
      linkGetUrl: readLinkGetUrl(),
      syncedAt: Date.now()
    };
    try { chrome.runtime.sendMessage({ cmd: "syncFromPage", payload }); } catch (e) {}
    if (loggedIn) checkProfileSex();
  }

  // Wait until the events widget has actually rendered (container present),
  // then a short settle for its items to populate, before syncing. Generous
  // timeout because background/hidden tabs are throttled — and because after
  // a long idle period the site's own JS may need extra time to restore the
  // session before #clientHeaderId renders. Giving up too early made this
  // report "signed out" while auto-login was still in progress, which fed
  // the background a false negative (the "short ping" problem).
  let tries = 0;
  const timer = setInterval(() => {
    tries++;
    if (eventsRendered()) {
      clearInterval(timer);
      setTimeout(() => syncNow(true), 700);   // let items inside the container render
    } else if (tries > 60) {                  // ~30s: give up waiting for events
      clearInterval(timer);
      syncNow(false);                          // still sync client+subscription, but not events
    }
  }, 500);
})();
