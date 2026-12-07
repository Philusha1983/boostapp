/* Auto-Book invite landing page. GPL-3.0-or-later. */
"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const d = Invite.decode(location.hash);
  const q = new URLSearchParams(location.search);
  const browserLang = (navigator.language || "en").slice(0, 2);
  const lang = InviteWords.LANGS.includes(q.get("lang")) ? q.get("lang") : d.ok ? d.p.h : (InviteWords.LANGS.includes(browserLang) ? browserLang : "en");
  const t = InviteWords.words(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = InviteWords.rtl(lang) ? "rtl" : "ltr";
  document.title = "Auto-Book · " + t("lpTitle");
  $("langs").innerHTML = InviteWords.LANGS.map(l => `<a href="?lang=${l}${location.hash}" ${l === lang ? 'aria-current="true"' : ""}>${InviteWords.NAMES[l]}</a>`).join("");
  $("get").textContent = t("lpGet");
  $("priv").textContent = t("lpPrivacy");
  if (!d.ok) {
    $("who").textContent = t("lpTitle");
    $("at").textContent = t("broken");
    ["list", "book", "cal", "ext"].forEach(id => $(id).hidden = true);
    return;
  }
  const p = d.p;
  $("who").textContent = p.f ? t("lpFromNamed", { n: p.f }) : t("lpFromAnon");
  $("at").textContent = p.s.n ? t("lpAt", { s: p.s.n }) : "";
  const rows = p.l.map(r => ({ time: r[1], name: r[3], sub: Invite.dayLabel(r[0], lang) }))
    .concat(p.w.map(r => ({ time: r[1], name: r[3], sub: t("lpWeekly", { wd: Invite.weekdayLabel(r[0], lang) }) })));
  const list = $("list");
  rows.forEach(r => {
    const row = document.createElement("div"); row.className = "row";
    const b = document.createElement("b"); b.textContent = r.time;
    const s = document.createElement("span"); s.textContent = r.name;
    const dd = document.createElement("div"); dd.className = "d"; dd.textContent = r.sub;
    s.appendChild(dd); row.append(b, s); list.appendChild(row);
  });
  // The studio's own lessons page books without Auto-Book.
  $("book").textContent = t("lpBook");
  $("book").href = "https://app.boostapp.co.il/lessons.php" + (p.s.g ? "?GetUrl=" + encodeURIComponent(p.s.g) : "");
  // Android: hand the invite to the Auto-Book app (one tap). Without the app,
  // Chrome falls back to the site's install section.
  if (/Android/i.test(navigator.userAgent)) {
    const payload = (location.hash.match(/v1\.[A-Za-z0-9_-]+/) || [""])[0];
    const back = encodeURIComponent(location.origin + location.pathname.replace(/join\/.*$/, "") + "#install");
    $("app").href = `intent://join/${payload}#Intent;scheme=autobook;package=app.autobook.android;S.browser_fallback_url=${back};end`;
    $("app").textContent = t("lpOpenApp");
    $("app").hidden = false;
    $("book").classList.add("s");
    $("ext").hidden = true;
  } else {
    $("book").classList.remove("s");
    $("ext").textContent = t("lpExt");
  }
  // Calendar file, made here (studio time, 1 hour each).
  $("cal").textContent = t("lpCal");
  $("cal").onclick = () => {
    const pad = (n) => String(n).padStart(2, "0");
    const now = new Date(), stamp = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + "T" + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + "00Z";
    const loc = (date, time) => date.replace(/-/g, "") + "T" + time.replace(":", "") + "00";
    const end = (time) => { const [h, m] = time.split(":").map(Number); return pad((h + 1) % 24) + pad(m) + "00"; };
    const clean = (s) => String(s).replace(/[\;,\n]/g, " ");
    const where = p.s.n ? "\nLOCATION:" + clean(p.s.n) : "";
    const ev = [];
    p.l.forEach((r, i) => ev.push(`BEGIN:VEVENT\nUID:ab-${i}-${r[0]}-${r[1].replace(":", "")}@auto-book\nDTSTAMP:${stamp}\nDTSTART;TZID=Asia/Jerusalem:${loc(r[0], r[1])}\nDTEND;TZID=Asia/Jerusalem:${r[0].replace(/-/g, "")}T${end(r[1])}\nSUMMARY:${clean(r[3])}${where}\nEND:VEVENT`));
    const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
    p.w.forEach((r, i) => {
      const d0 = new Date(); for (let k = 0; k < 7 && d0.getDay() !== r[0]; k++) d0.setDate(d0.getDate() + 1);
      const ds = d0.getFullYear() + "-" + pad(d0.getMonth() + 1) + "-" + pad(d0.getDate());
      ev.push(`BEGIN:VEVENT\nUID:ab-w${i}-${r[0]}-${r[1].replace(":", "")}@auto-book\nDTSTAMP:${stamp}\nDTSTART;TZID=Asia/Jerusalem:${loc(ds, r[1])}\nDTEND;TZID=Asia/Jerusalem:${ds.replace(/-/g, "")}T${end(r[1])}\nRRULE:FREQ=WEEKLY;BYDAY=${BYDAY[r[0]]}\nSUMMARY:${clean(r[3])}${where}\nEND:VEVENT`);
    });
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Auto-Book//Invite//EN", "CALSCALE:GREGORIAN", ...ev, "END:VCALENDAR"].join("\n").replace(/\n/g, "\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "auto-book-lessons.ics";
    document.body.appendChild(a); a.click(); a.remove();
  };
})();
