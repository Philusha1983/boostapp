/*
 * Auto-Book for Android: the quick log sheet (signed 15 Dec 2026).
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Tapping the after-lesson notification slides this sheet up over whatever
 * app is on screen (QuickActivity). Today's targets are filled in, so "Did it
 * as planned" is one tap; − / + changes a weight (kettlebells step through
 * the rack in their competition colours). Effort is three faces. After saving:
 * lessons logged this month, new bests and a kettlebell colour level-up.
 * "Open full review" hands over to the app's full review. Nothing leaves the phone.
 */
(function () {
  "use strict";
  const K = window.AutoBookUi;
  const send = (m) => chrome.runtime.sendMessage(m);
  const QL = {
    en: { noKg: "no weight", title: "How did {cls} go?", subT: "{day} · today's targets filled in", subL: "{day} · last time's weights filled in", subN: "{day} · no plan, just how it felt",
      asPlanned: "Did it as planned", saveCh: "Save changes", full: "Open full review", absent: "I wasn't there", lighter: "Lighter", heavier: "Heavier", asp: "as planned",
      howHard: "How hard was it?", easy: "Easy", solid: "Solid", brutal: "Brutal", ring: "this month", logged: "{cls} logged", ofMonth: "{n} of {m} lessons logged this month",
      best: "New best: {name}", level: "First time on {c}! Next: {next}", close: "Close", undo: "Undo", edit: "Edit in full review", already: "{cls} is already logged", today: "Today {time}", yday: "Yesterday {time}",
      fail: "Couldn't save. Try again.", absentDone: "OK, marked as not there",
      partT: "Log part {p}", partS: "{cls} · today's targets filled in", savePart: "Save part {p}", partSaved: "Part {p} saved ✓",
      colors: { pink: "pink", blue: "blue", yellow: "yellow", purple: "purple", green: "green", orange: "orange", red: "red", grey: "grey" } },
    he: { noKg: "בלי משקל", title: "איך היה {cls}?", subT: "{day} · היעדים של היום מולאו", subL: "{day} · המשקלים מהפעם הקודמת מולאו", subN: "{day} · אין תוכנית, רק איך הרגיש",
      asPlanned: "עשיתי לפי התוכנית", saveCh: "לשמור שינויים", full: "לביקורת המלאה", absent: "לא הייתי", lighter: "קל יותר", heavier: "כבד יותר", asp: "לפי התוכנית",
      howHard: "כמה היה קשה?", easy: "קל", solid: "טוב", brutal: "קשוח", ring: "החודש", logged: "{cls} תועד", ofMonth: "{n} מתוך {m} שיעורים תועדו החודש",
      best: "שיא חדש: {name}", level: "פעם ראשונה על {c}! הבא: {next}", close: "סגירה", undo: "ביטול", edit: "לערוך בביקורת המלאה", already: "{cls} כבר תועד", today: "היום {time}", yday: "אתמול {time}",
      fail: "השמירה נכשלה. נסו שוב.", absentDone: "בסדר, סומן שלא היית",
      partT: "תיעוד חלק {p}", partS: "{cls} · היעדים של היום מולאו", savePart: "לשמור את חלק {p}", partSaved: "חלק {p} נשמר ✓",
      colors: { pink: "ורוד", blue: "כחול", yellow: "צהוב", purple: "סגול", green: "ירוק", orange: "כתום", red: "אדום", grey: "אפור" } },
    uk: { noKg: "без ваги", title: "Як пройшло {cls}?", subT: "{day} · сьогоднішні цілі заповнено", subL: "{day} · ваги з минулого разу заповнено", subN: "{day} · без плану, лише відчуття",
      asPlanned: "Зробив за планом", saveCh: "Зберегти зміни", full: "Повний огляд", absent: "Мене не було", lighter: "Легше", heavier: "Важче", asp: "за планом",
      howHard: "Наскільки було важко?", easy: "Легко", solid: "Добре", brutal: "Жорстко", ring: "цього місяця", logged: "{cls} записано", ofMonth: "{n} з {m} занять записано цього місяця",
      best: "Новий рекорд: {name}", level: "Уперше {c}! Далі: {next}", close: "Закрити", undo: "Скасувати", edit: "Змінити в повному огляді", already: "{cls} вже записано", today: "Сьогодні {time}", yday: "Учора {time}",
      fail: "Не вдалося зберегти. Спробуйте ще.", absentDone: "Гаразд, позначено, що вас не було",
      partT: "Записати частину {p}", partS: "{cls} · сьогоднішні цілі заповнено", savePart: "Зберегти частину {p}", partSaved: "Частину {p} збережено ✓",
      colors: { pink: "рожева", blue: "синя", yellow: "жовта", purple: "фіолетова", green: "зелена", orange: "помаранчева", red: "червона", grey: "сіра" } },
    ru: { noKg: "без веса", title: "Как прошло {cls}?", subT: "{day} · сегодняшние цели заполнены", subL: "{day} · веса с прошлого раза заполнены", subN: "{day} · без плана, только ощущения",
      asPlanned: "Сделал по плану", saveCh: "Сохранить изменения", full: "Полный обзор", absent: "Меня не было", lighter: "Легче", heavier: "Тяжелее", asp: "по плану",
      howHard: "Насколько было тяжело?", easy: "Легко", solid: "Нормально", brutal: "Жёстко", ring: "в этом месяце", logged: "{cls} записано", ofMonth: "{n} из {m} занятий записано в этом месяце",
      best: "Новый рекорд: {name}", level: "Впервые {c}! Дальше: {next}", close: "Закрыть", undo: "Отменить", edit: "Изменить в полном обзоре", already: "{cls} уже записано", today: "Сегодня {time}", yday: "Вчера {time}",
      fail: "Не удалось сохранить. Попробуйте ещё.", absentDone: "Хорошо, отмечено, что вас не было",
      partT: "Записать часть {p}", partS: "{cls} · сегодняшние цели заполнены", savePart: "Сохранить часть {p}", partSaved: "Часть {p} сохранена ✓",
      colors: { pink: "розовая", blue: "синяя", yellow: "жёлтая", purple: "фиолетовая", green: "зелёная", orange: "оранжевая", red: "красная", grey: "серая" } },
    ar: { noKg: "بلا وزن", title: "كيف كان {cls}؟", subT: "{day} · أهداف اليوم معبّأة", subL: "{day} · أوزان المرة الماضية معبّأة", subN: "{day} · لا خطة، فقط كيف شعرت",
      asPlanned: "نفّذت حسب الخطة", saveCh: "حفظ التغييرات", full: "المراجعة الكاملة", absent: "لم أحضر", lighter: "أخف", heavier: "أثقل", asp: "حسب الخطة",
      howHard: "ما مدى الصعوبة؟", easy: "سهل", solid: "جيد", brutal: "قاسٍ", ring: "هذا الشهر", logged: "تم تسجيل {cls}", ofMonth: "سُجّل {n} من {m} دروس هذا الشهر",
      best: "رقم جديد: {name}", level: "أول مرة على {c}! التالي: {next}", close: "إغلاق", undo: "تراجع", edit: "تعديل في المراجعة الكاملة", already: "{cls} مسجّل بالفعل", today: "اليوم {time}", yday: "أمس {time}",
      fail: "تعذّر الحفظ. حاول مجددًا.", absentDone: "حسنًا، تم تسجيل عدم الحضور",
      partT: "تسجيل الجزء {p}", partS: "{cls} · أهداف اليوم معبّأة", savePart: "حفظ الجزء {p}", partSaved: "تم حفظ الجزء {p} ✓",
      colors: { pink: "وردي", blue: "أزرق", yellow: "أصفر", purple: "بنفسجي", green: "أخضر", orange: "برتقالي", red: "أحمر", grey: "رمادي" } }
  };
  // Same colours as the review's kettlebell chips (repeat.js).
  const KB_HEX = { 8: ["#f2a5c0", "#3a0f1f"], 12: ["#2f6fd6", "#fff"], 16: ["#f5d32a", "#3a3000"], 20: ["#7b4fc4", "#fff"], 24: ["#2e9b4e", "#fff"], 28: ["#f08a24", "#2b1400"], 32: ["#d63a2f", "#fff"], 36: ["#8c9196", "#fff"] };
  const KB_NAME = { 8: "pink", 12: "blue", 16: "yellow", 20: "purple", 24: "green", 28: "orange", 32: "red", 36: "grey" };
  // Same sizes as − / + in the review (KB_TAPS in workoutlog.js).
  const RACK = [2, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48];
  const FACES = [["easy", "😌"], ["solid", "💪"], ["brutal", "🥵"]];

  let W = QL.en, D = null, key = "", part = "", kg = {}, effort = null, busy = false;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fill = (s, p) => String(s).replace(/\{(\w+)\}/g, (m, k) => p[k] != null ? p[k] : m);
  const fmt = (v) => (Math.round(v * 100) / 100).toString();
  const $ = (s) => document.querySelector(s);
  const body = $("#body");
  const bell = (l) => D && D.kbColors && l.equipment === "kettlebell";
  const colorName = (v) => KB_NAME[v] ? (W.colors[KB_NAME[v]] || KB_NAME[v]) : null;
  function kgChip(l, v) {
    if (v == null && l.optional) return `<span class="kg">+0 kg</span>`;
    if (v == null) return `<span class="kg nil">${esc(W.noKg)}</span>`;
    const hex = bell(l) && KB_HEX[v];
    return hex ? `<span class="kg" style="background:${hex[0]};color:${hex[1]}">${esc(fmt(v))} · ${esc(colorName(v))}</span>` : `<span class="kg">${l.optional ? "+" : ""}${esc(fmt(v))} kg</span>`;
  }
  function step(l, v, dir) {
    if (v == null) v = l.target != null && !l.optional ? l.target : 0;
    if (bell(l) || l.equipment === "kettlebell") {
      if (dir > 0) { const up = RACK.find(b => b > v + 1e-9); return up != null ? up : v + 4; }
      const dn = RACK.filter(b => b < v - 1e-9); return dn.length ? dn[dn.length - 1] : v;
    }
    const s = l.step || 2.5;
    const n = Math.max(0, Math.round((v + dir * s) * 100) / 100);
    return l.optional && !n ? null : n;   // no added weight = bodyweight
  }
  const dayLabel = () => {
    const now = new Date(), iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const y = new Date(now); y.setDate(now.getDate() - 1);
    return D.date === iso(now) ? fill(W.today, { time: D.time }) : D.date === iso(y) ? fill(W.yday, { time: D.time }) : D.date.slice(8) + "/" + D.date.slice(5, 7) + " " + D.time;
  };
  // Changed weights only; an added weight taken back to none is sent as 0.
  const overs = () => { const o = {}; D.lifts.forEach(l => { const v = kg[l.key] == null && l.optional ? 0 : kg[l.key]; if (v != null && v !== (l.target == null && l.optional ? 0 : l.target)) o[l.key] = v; }); return o; };
  const changed = () => D.lifts.some(l => kg[l.key] !== l.target);

  // Live lesson card › Change (signed 15 Dec 2026): just one part, no effort yet.
  function renderPart() {
    const pl = part + (D.partLabel ? " · " + D.partLabel : "");
    body.innerHTML = `<div class="hd"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 7a4 4 0 0 1 8 0"/><circle cx="12" cy="14" r="6"/></svg></span>
      <div><b>${esc(fill(W.partT, { p: pl }))}</b><small>${esc(fill(W.partS, { cls: D.className }))}</small></div></div>
      ${D.lifts.map(l => {
        const v = kg[l.key];
        const right = l.unit ? `<button class="stp" data-k="${esc(l.key)}" data-d="-1" aria-label="${esc(W.lighter + " " + l.name)}"><span>−</span></button>${kgChip(l, v)}<button class="stp" data-k="${esc(l.key)}" data-d="1" aria-label="${esc(W.heavier + " " + l.name)}"><span>+</span></button>`
          : `<span class="asp">${esc(W.asp)}</span>`;
        return `<div class="lift"><span class="ok" aria-hidden="true">${!l.unit || v === l.target ? "✓" : ""}</span><div class="nm">${esc(l.name)}</div>${right}</div>`;
      }).join("")}
      <button class="big" data-a="savePart">${esc(fill(W.savePart, { p: part }))}</button>`;
  }
  function renderForm() {
    if (part) { renderPart(); return; }
    const sub = !D.hasPlan ? W.subN : D.lifts.some(l => l.kg != null) ? (D.lifts.some(l => l.target != null) ? W.subT : W.subL) : W.subT;
    body.innerHTML = `<div class="hd"><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 7a4 4 0 0 1 8 0"/><circle cx="12" cy="14" r="6"/></svg></span>
      <div><b>${esc(fill(W.title, { cls: D.className }))}</b><small>${esc(fill(sub, { day: dayLabel() }))}</small></div></div>
      ${D.lifts.map(l => {
        const v = kg[l.key];
        const right = l.unit ? `<button class="stp" data-k="${esc(l.key)}" data-d="-1" aria-label="${esc(W.lighter + " " + l.name)}"><span>−</span></button>${kgChip(l, v)}<button class="stp" data-k="${esc(l.key)}" data-d="1" aria-label="${esc(W.heavier + " " + l.name)}"><span>+</span></button>`
          : `<span class="asp">${esc(W.asp)}</span>`;
        return `<div class="lift"><span class="ok" aria-hidden="true">${!l.unit || v === l.target ? "✓" : ""}</span><div class="nm">${esc(l.name)}</div>${right}</div>`;
      }).join("")}
      <div class="eff-t">${esc(W.howHard)}</div>
      <div class="eff" role="radiogroup">${FACES.map(([id, e]) => `<button role="radio" aria-checked="${effort === id}" class="${effort === id ? "on" : ""}" data-eff="${id}"><span aria-hidden="true">${e}</span>${esc(W[id])}</button>`).join("")}</div>
      <button class="big" data-a="save">${esc(changed() ? W.saveCh : W.asPlanned)}</button>
      <div class="links"><button class="lnk" data-a="full">${esc(W.full)}</button><button class="lnk mut" data-a="absent">${esc(W.absent)}</button></div>`;
  }
  function ring(n, of) {
    const r = 44, c = 2 * Math.PI * r, f = of ? Math.min(1, n / of) : 1;
    return `<svg class="ring" viewBox="0 0 104 104" aria-hidden="true"><circle class="tr" cx="52" cy="52" r="${r}" fill="none" stroke-width="10"/>
      <circle class="bar" cx="52" cy="52" r="${r}" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 52 52)"/>
      <text x="52" y="52" text-anchor="middle" font-size="24" font-weight="700" direction="ltr">${n}/${of}</text><text x="52" y="70" text-anchor="middle" font-size="11">${esc(W.ring)}</text></svg>`;
  }
  function renderDone(sum, already) {
    const s = sum || null;
    const bests = s ? (s.bests || []) : [];
    body.innerHTML = `<div class="done" role="status" aria-label="${s ? esc(fill(W.ofMonth, { n: s.logged, m: s.of })) : ""}">${s ? ring(s.logged, s.of) : ""}
      <b>${esc(fill(already && !s ? W.already : W.logged, { cls: D.className }))}</b>
      ${bests.map(b => {
        const hex = b.color && KB_HEX[b.kg];
        const w = hex ? `<span class="dot" style="background:${hex[0]}"></span>${esc(colorName(b.kg) + " " + fmt(b.kg))}` : esc(fmt(b.kg) + " kg");
        const lv = b.color && b.nextColor ? `<div class="lvl">${esc(fill(W.level, { c: colorName(b.kg), next: colorName(b.next) + " " + fmt(b.next) }))}</div>` : "";
        return `<div><span class="pill">${esc(fill(W.best, { name: b.name }))} ${w}</span>${lv}</div>`;
      }).join("")}
      <button class="big" data-a="close">${esc(W.close)}</button>
      <div class="links"><button class="lnk" data-a="edit">${esc(W.edit)}</button>${s && !already ? `<button class="lnk mut" data-a="undo">${esc(W.undo)}</button>` : ""}</div></div>`;
    if (K && K.haptic && !already) K.haptic();
  }

  async function load(k) {
    const m = /^(.*)\|part=([A-Z])$/.exec(k);
    key = m ? m[1] : k; part = m ? m[2] : "";
    D = await send({ cmd: "workoutQuickGet", key, part: part || undefined });
    if (!D || !D.ok) { close(); return; }
    W = QL[D.lang] || QL.en;
    document.documentElement.lang = D.lang || "en";
    document.documentElement.dir = D.lang === "he" || D.lang === "ar" ? "rtl" : "ltr";
    const dark = D.theme === "dark" || (D.theme !== "light" && K && K.night && K.night());
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { const fs = JSON.parse(K.appInfo()).fontScale; if (fs > 0) document.documentElement.style.setProperty("--fs", String(1.25 * fs)); } catch (e) {}
    try { document.documentElement.style.setProperty("--inb", (K.bottomInset() || 0) + "px"); } catch (e) {}
    kg = {}; D.lifts.forEach(l => { kg[l.key] = l.kg; });
    const ids = Object.keys(D.efforts || {});
    effort = D.effort ? (ids.find(id => D.efforts[id] === D.effort) || null) : null;
    if (!part && (D.status === "done" || (D.status === "partial" && !D.live))) renderDone(D.summary, !D.summary); else renderForm();
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("in")));
  }
  function close() {
    document.body.classList.remove("in");
    setTimeout(() => { if (K && K.close) K.close(); }, 280);
  }
  window.__qlClose = close;
  window.__qlOpen = (k) => load(k);

  body.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button"); if (!b || busy) return;
    if (b.dataset.d) { const l = D.lifts.find(x => x.key === b.dataset.k); if (l) { kg[l.key] = step(l, kg[l.key], Number(b.dataset.d)); renderForm(); } return; }
    if (b.dataset.a === "savePart") {
      busy = true;
      const over = overs();
      const r = await send({ cmd: "workoutPartSave", key, part, kg: over });
      busy = false;
      if (!r || !r.ok) { b.textContent = W.fail; return; }
      body.innerHTML = `<div class="done" role="status"><b>${esc(fill(W.partSaved, { p: part }))}</b></div>`;
      if (K && K.haptic) K.haptic();
      setTimeout(close, 1200);
      return;
    }
    if (b.dataset.eff) { effort = effort === b.dataset.eff ? null : b.dataset.eff; renderForm(); return; }
    const a = b.dataset.a;
    if (a === "close") close();
    else if (a === "full" || a === "edit") { if (K && K.openFull) K.openFull(key); }
    else if (a === "save") {
      busy = true;
      const over = overs();
      const r = await send({ cmd: "workoutQuickSave", key, kg: over, effort: effort ? D.efforts[effort] : null });
      busy = false;
      if (!r || !r.ok) { b.textContent = W.fail; return; }
      D.status = "done"; renderDone(r.summary, false);
    } else if (a === "undo") {
      busy = true; await send({ cmd: "workoutQuickUndo", key }); busy = false;
      await load(key);
    } else if (a === "absent") {
      busy = true; await send({ cmd: "workoutAction", key, action: "absent" }); busy = false;
      body.innerHTML = `<div class="done" role="status"><b>${esc(W.absentDone)}</b><button class="big" data-a="close">${esc(W.close)}</button></div>`;
      setTimeout(close, 1500);
    }
  });
  $("#scrim").addEventListener("click", close);
  load(decodeURIComponent(location.hash.slice(1)));
})();
