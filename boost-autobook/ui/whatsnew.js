/*
 * Auto-Book: What's new as cards to swipe (look A, signed 23 Dec 2026). GPL-3.0-or-later.
 *
 * One new thing = one card: a drawing, a title of a few words, one short
 * sentence. A 1/4 counter follows the finger; ×, a tap outside, Back or "Got it"
 * closes. At most WN_MAX cards, the newest ones; everything else is a short text
 * list behind "Earlier updates" on the last card.
 *
 * RELEASE RULE: an entry in WHATS_NEW / BETA_NEW / CHROME_NEW (help-tour.js) lists
 * its `cards` by id. Each id needs its words in five languages in WN_CARDS and a
 * drawing in WN_ART. Entries from before the cards keep their `items` text.
 */
/* global S, LANG, t, esc, isBeta, $, h, ls, openSheet, showTab, pages, reduced, STY_ART, STY_PAL, styGo, buildLessons, openLesson, openParticipants,
   todayStr, WHATS_NEW, BETA_NEW, CHROME_NEW, whatsNewKey, openHelp */
"use strict";

const WN_MAX = 6;

// ---------------------------------------------------------------- words: [title, sentence]
// pal: colour field (STY_PAL). go: what "Show me" opens; without it there is only Next.
const WN_CARDS = {
  inclass: { pal: "mint", go: "lessons",
    en: ["In class means booked", "The lesson you're in stays marked Booked until it ends. It no longer turns into Skipped."],
    he: ["בשיעור? אז רשומים", "השיעור שאתם נמצאים בו נשאר מסומן כרשום עד סופו, ולא הופך לדילוג."],
    uk: ["На занятті означає записано", "Заняття, на якому ви зараз, лишається записаним до кінця й не стає пропущеним."],
    ru: ["На занятии значит записаны", "Занятие, на котором вы сейчас, остаётся записанным до конца и не становится пропущенным."],
    ar: ["في الدرس يعني محجوز", "الدرس الذي أنتم فيه يبقى محجوزًا حتى نهايته ولا يتحول إلى متخطّى."] },
  freed: { pal: "mint", go: "lessons",
    en: ["Cancelled means cancelled", "A lesson you cancel, here or in BoostApp, no longer stays marked Booked."],
    he: ["ביטלתם? זה מבוטל", "שיעור שביטלתם, כאן או ב-BoostApp, כבר לא נשאר מסומן כרשום."],
    uk: ["Скасовано означає скасовано", "Заняття, яке ви скасували тут або в BoostApp, більше не лишається записаним."],
    ru: ["Отменено значит отменено", "Занятие, которое вы отменили здесь или в BoostApp, больше не остаётся записанным."],
    ar: ["ما ألغيتموه أُلغي", "الدرس الذي تلغونه هنا أو في BoostApp لا يبقى ظاهرًا كمحجوز."] },
  cards: { pal: "sun",
    en: ["News you can swipe", "Each new thing is one card. Tap × whenever you've seen enough."],
    he: ["חדשות שמחליקים", "כל חידוש הוא כרטיס אחד. נגיעה ב-× סוגרת הכול בכל רגע."],
    uk: ["Новини, які гортають", "Кожна новинка на окремій картці. Торкніться ×, щоб закрити будь-коли."],
    ru: ["Новости, которые листают", "Каждая новинка на своей карточке. Нажмите ×, чтобы закрыть в любой момент."],
    ar: ["أخبار بالتمرير", "كل جديد في بطاقة واحدة. المسوا × للإغلاق في أي لحظة."] },
  motion: { pal: "lilac", go: "lessons",
    en: ["Screens that connect", "Tap a lesson and it grows into its page. Go back and it folds into place."],
    he: ["מסכים שמתחברים", "נוגעים בשיעור והוא נפתח לעמוד שלו. חוזרים והוא מתקפל למקומו."],
    uk: ["Екрани, що пов'язані", "Торкніться заняття, і воно розгорнеться у свою сторінку, а назад згорнеться на місце."],
    ru: ["Связанные экраны", "Нажмите на занятие, и оно раскроется в свою страницу, а назад свернётся на место."],
    ar: ["شاشات مترابطة", "المسوا درسًا فيكبر ليصبح صفحته، وعند الرجوع يعود إلى مكانه."] },
  person: { pal: "sky", go: "people",
    en: ["Tap a face", "In Participants, tap a name for a bigger photo and the lessons you share."],
    he: ["נוגעים בשם ומכירים", "ברשימת המשתתפים, נגיעה בשם מציגה תמונה גדולה ואת השיעורים המשותפים."],
    uk: ["Торкніться імені", "У списку учасників відкриється більше фото та ваші спільні заняття."],
    ru: ["Нажмите на имя", "В списке участников откроется большое фото и ваши общие занятия."],
    ar: ["المسوا اسمًا", "في قائمة المشاركين تظهر صورة أكبر والحصص المشتركة بينكم."] },
  faces: { pal: "mint", go: "people",
    en: ["Faces in Participants", "Members who added a photo in BoostApp now show up with it."],
    he: ["רואים מי בא", "מי שהעלה תמונה ב-BoostApp מופיע איתה ברשימת המשתתפים."],
    uk: ["Учасники з обличчями", "Хто додав фото в BoostApp, тепер видно з ним у списку."],
    ru: ["Участники с лицами", "Кто добавил фото в BoostApp, теперь виден с ним в списке."],
    ar: ["وجوه في قائمة المشاركين", "من أضاف صورة في BoostApp يظهر بها الآن في القائمة."] },
  story: { pal: "coral", go: "stats",
    en: ["A new training story", "Pick a month, 30 or 90 days and see which weights went up."],
    he: ["סיפור אימונים חדש", "בוחרים חודש, 30 או 90 יום ורואים אילו משקלים עלו."],
    uk: ["Нова історія тренувань", "Оберіть місяць, 30 або 90 днів і побачте, які ваги зросли."],
    ru: ["Новая история тренировок", "Выберите месяц, 30 или 90 дней и посмотрите, какие веса выросли."],
    ar: ["قصة تدريب جديدة", "اختاروا شهرًا أو 30 أو 90 يومًا وشاهدوا أي الأوزان ارتفعت."] },
  home: { pal: "sky", go: "lessons",
    en: ["Last month, ready to play", "In the first week of a month, its story waits on My lessons."],
    he: ["החודש שעבר מחכה לכם", "בשבוע הראשון של כל חודש, הסיפור שלו מופיע בשיעורים שלי."],
    uk: ["Минулий місяць готовий", "У перший тиждень місяця його історія чекає в «Мої заняття»."],
    ru: ["Прошлый месяц готов", "В первую неделю месяца его история ждёт в «Мои занятия»."],
    ar: ["الشهر الماضي جاهز", "في الأسبوع الأول من الشهر تنتظركم قصته في «حصصي»."] },
  bell: { pal: "lilac", go: "workouts",
    en: ["Kettlebells in real sizes", "− and + now step through 6, 7, 7.5, 8 instead of jumping 4 kg."],
    he: ["קטלבלים במידות אמיתיות", "− ו-+ עוברים עכשיו על 6, 7, 7.5, 8 במקום לקפוץ ב-4 ק\"ג."],
    uk: ["Гирі справжніх розмірів", "− та + тепер ідуть через 6, 7, 7.5, 8, а не стрибають по 4 кг."],
    ru: ["Гири настоящих размеров", "− и + теперь идут через 6, 7, 7.5, 8, а не прыгают по 4 кг."],
    ar: ["كيتلبل بأوزان حقيقية", "− و+ يمرّان الآن على 6 و7 و7.5 و8 بدل القفز 4 كغ."] },
  pullkg: { pal: "coral", go: "workouts",
    en: ["Log added weight", "Pull-ups, chin-ups and dips now have an optional field for extra kg."],
    he: ["רושמים גם תוספת משקל", "במתח ובמקבילים יש עכשיו שדה לתוספת ק\"ג, לא חובה."],
    uk: ["Записуйте додаткову вагу", "Для підтягувань і віджимань на брусах є необов'язкове поле для кг."],
    ru: ["Записывайте доп. вес", "Для подтягиваний и отжиманий на брусьях есть необязательное поле для кг."],
    ar: ["سجّلوا الوزن الإضافي", "للعقلة والمتوازي حقل اختياري الآن للكيلوغرامات الإضافية."] },
  live: { pal: "mint", go: "around",
    en: ["Your lesson, live", "Tap Start live lesson on the reminder and follow each part with a countdown."],
    he: ["השיעור שלכם, בשידור חי", "נוגעים ב'להתחיל שיעור חי' בתזכורת ורואים כל חלק עם ספירה לאחור."],
    uk: ["Ваше заняття наживо", "Торкніться «Почати живе заняття» в нагадуванні: кожна частина з відліком."],
    ru: ["Ваше занятие вживую", "Нажмите «Начать живое занятие» в напоминании: каждая часть с отсчётом."],
    ar: ["درسكم مباشرة", "المسوا «ابدأ الدرس المباشر» في التذكير وتابعوا كل جزء مع عدّ تنازلي."] },
  tick: { pal: "coral", go: "around",
    en: ["Log weights in one tap", "The phone buzzes when a part ends. Tap ✓ as planned, or Change."],
    he: ["רישום משקלים בנגיעה", "הטלפון רוטט כשחלק מסתיים. נוגעים ב-✓ לפי התוכנית, או משנים."],
    uk: ["Ваги одним дотиком", "Телефон вібрує, коли частина закінчується. Торкніться ✓ за планом або «Змінити»."],
    ru: ["Веса одним касанием", "Телефон вибрирует, когда часть закончилась. Нажмите ✓ по плану или «Изменить»."],
    ar: ["الأوزان بلمسة واحدة", "يهتز الهاتف عند انتهاء الجزء. المسوا ✓ حسب الخطة أو «تغيير»."] },
  skip: { pal: "sky", go: "around",
    en: ["Coach ahead of the plan?", "Next part moves the live card on, so the countdown stays right."],
    he: ["המאמן מקדים את התוכנית?", "'לחלק הבא' מקדם את הכרטיס, והספירה לאחור נשארת מדויקת."],
    uk: ["Тренер випереджає план?", "«Наступна частина» пересуває картку, і відлік лишається точним."],
    ru: ["Тренер опережает план?", "«Следующая часть» двигает карточку, и отсчёт остаётся точным."],
    ar: ["المدرّب يسبق الخطة؟", "«الجزء التالي» يقدّم البطاقة فيبقى العدّ التنازلي صحيحًا."] },
  chrome: { pal: "mint", go: "lessons",
    en: ["The phone app, in Chrome", "My lessons, Subscription, History and Settings are now the same here."],
    he: ["אפליקציית הטלפון, ב-Chrome", "השיעורים שלי, מנוי, היסטוריה והגדרות נראים עכשיו אותו דבר גם כאן."],
    uk: ["Застосунок тепер у Chrome", "Мої заняття, Абонемент, Історія та Налаштування тепер такі самі й тут."],
    ru: ["Приложение теперь в Chrome", "Мои занятия, Абонемент, История и Настройки теперь такие же и здесь."],
    ar: ["تطبيق الهاتف في Chrome", "حصصي والاشتراك والسجلّ والإعدادات صارت متطابقة هنا أيضًا."] },
  add: { pal: "sun", go: "lessons",
    en: ["Free spots at a glance", "Add lesson shows each day's classes, who's in, and Book now."],
    he: ["מקומות פנויים במבט אחד", "הוספת שיעור מציגה את השיעורים של כל יום, מי רשום, והרשמה מיידית."],
    uk: ["Вільні місця одразу видно", "«Додати заняття» показує заняття дня, хто записаний, і кнопку «Записатися»."],
    ru: ["Свободные места сразу видны", "«Добавить занятие» показывает занятия дня, кто записан, и кнопку «Записаться»."],
    ar: ["الأماكن الشاغرة بنظرة", "«إضافة حصة» تعرض حصص كل يوم ومن سجّل وزر «احجز الآن»."] },
  invite: { pal: "sky", go: "lessons",
    en: ["Bring a friend", "Share a lesson with a friend, and see planned lessons in Google Calendar."],
    he: ["מביאים חבר", "משתפים שיעור עם חבר, ורואים שיעורים מתוכננים ב-Google Calendar."],
    uk: ["Запросіть друга", "Поділіться заняттям із другом, а заплановані заняття дивіться в Google Calendar."],
    ru: ["Пригласите друга", "Поделитесь занятием с другом, а запланированные занятия смотрите в Google Calendar."],
    ar: ["ادعوا صديقًا", "شاركوا درسًا مع صديق، وشاهدوا الدروس المخططة في Google Calendar."] },
  moved: { pal: "lilac", go: "settings",
    en: ["Your settings have moved", "The old ones are in Settings › Booking on this computer."],
    he: ["ההגדרות עברו מקום", "ההגדרות הישנות נמצאות בהגדרות › הזמנה במחשב הזה."],
    uk: ["Налаштування переїхали", "Старі тепер у Налаштування › Запис на цьому комп'ютері."],
    ru: ["Настройки переехали", "Старые теперь в Настройки › Запись на этом компьютере."],
    ar: ["انتقلت إعداداتكم", "القديمة الآن في الإعدادات › الحجز على هذا الحاسوب."] },
  logpc: { pal: "coral", go: "around",
    en: ["Log workouts here too", "Your phone asks after class. Settings can switch it on here as well."],
    he: ["מתעדים אימונים גם כאן", "הטלפון שואל אחרי השיעור. בהגדרות אפשר להפעיל את זה גם כאן."],
    uk: ["Записуйте тренування й тут", "Після заняття питає телефон. У Налаштуваннях це можна ввімкнути й тут."],
    ru: ["Записывайте тренировки и тут", "После занятия спрашивает телефон. В Настройках это можно включить и здесь."],
    ar: ["سجّلوا التمارين هنا أيضًا", "يسأل الهاتف بعد الدرس. ويمكن تفعيل ذلك هنا من الإعدادات."] }
};

// ---------------------------------------------------------------- drawings (360 × 300, same kit as the training story)
const WN_ART = (() => {
  const { P, O, B, T, man, bell, barb, INK } = STY_ART.kit;
  const pop = (d, s) => `<g class="wn-pop" style="animation-delay:${d}s">${s}</g>`;
  const rtl = () => LANG === "he" || LANG === "ar";
  const flip = (s) => rtl() ? `<g transform="translate(360 0) scale(-1 1)">${s}</g>` : s;
  const unflip = (x, s) => rtl() ? `<g transform="translate(${2 * x} 0) scale(-1 1)">${s}</g>` : s;   // text inside a flipped drawing
  const sun = (c) => O(180, 170, 150, c.a), floor = (c, y = 266) => B(-600, y, 1560, 500, 0, c.f);
  const tick = (x, y, z, c, w = 6) => P([[x - z, y], [x - z * .25, y + z * .7], [x + z, y - z * .7]], w, c);   // inside flip(): wrap in unflip()
  const lifter = () => man({ head: [180, 142], torso: [[180, 190], [180, 248]], arms: [[[156, 184], [116, 142], [118, 74]], [[204, 184], [244, 142], [242, 74]]], legs: [[[168, 268], [150, 316], [146, 360], -14], [[192, 268], [210, 316], [214, 360], 14]], post: barb(70) });
  let uid = 0;
  const face = (x, y, r, bg, hair, top, long) => { const id = "wnf" + (++uid);
    return `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><g clip-path="url(#${id})">${O(x, y, r, bg)}${long ? B(x - r * .52, y - r * .55, r * 1.04, r * 1.2, r * .45, hair) : ""}${O(x, y + r * 1.05, r * .72, top)}${B(x - r * .15, y + r * .1, r * .3, r * .45, r * .12, "#dba980")}${O(x, y - r * .08, r * .4, "#f3c9a5")}<path d="M${x - r * .44} ${y - r * .1}a${r * .44} ${r * .46} 0 0 1 ${r * .88} 0q${-r * .4} ${-r * .06} ${-r * .5} ${-r * .26}q${-r * .1} ${r * .2} ${-r * .38} ${r * .26}" fill="${hair}"/></g>`; };
  const dana = (x, y, r) => face(x, y, r, "#ffd35c", "#4a2c1a", "#e2504a", true), avi = (x, y, r) => face(x, y, r, "#a7d8ff", INK, "#2f6fd6");
  const phone = (body) => B(82, 64, 196, 600, 26, "#0a2a45") + B(90, 72, 180, 600, 20, "#fff") + body;
  // The live lesson card: parts of the plan as segments, `on` is the running one.
  const parts = (y, on) => [["#7b4fc4", 58], ["#e2504a", 92], ["#2f6fd6", 50], ["#e9ac2c", 40]].reduce((a, [c, w], i) => { a.s += B(a.x, y, w, 14, 7, i <= on ? c : "#d5dfd9"); a.x += w + 6; return a; }, { x: 52, s: "" }).s;
  return {
    inclass: c => sun(c) + flip(pop(0, B(46, 104, 268, 128, 24, "#fff") + B(46, 104, 12, 128, 6, "#00a87a") + B(78, 130, 120, 12, 6, INK) + B(78, 154, 78, 9, 4, "#b7c6be") + B(232, 128, 62, 32, 16, "#00a87a") + unflip(263, tick(263, 144, 8, "#fff", 5)) + B(78, 194, 212, 14, 7, "#d5dfd9") + B(78, 194, 84, 14, 7, "#7b4fc4") + O(162, 201, 12, INK))),
    freed: c => sun(c) + flip(pop(0, B(46, 78, 268, 84, 22, "#fff") + B(46, 78, 12, 84, 6, "#00a87a") + B(78, 100, 120, 12, 6, INK) + B(78, 124, 78, 9, 4, "#b7c6be") + B(232, 104, 62, 32, 16, "#00a87a") + unflip(263, tick(263, 120, 8, "#fff", 5)))
      + pop(.15, B(46, 180, 268, 84, 22, "#e4ebe7") + B(78, 202, 120, 12, 6, "#9fb2a8") + B(78, 226, 78, 9, 4, "#c5d1cb") + P([[70, 208], [206, 208]], 4, INK) + O(263, 222, 17, "#e2504a") + P([[256, 215], [270, 229]], 5, "#fff") + P([[270, 215], [256, 229]], 5, "#fff"))),
    cards: c => sun(c) + flip(`<g transform="rotate(-9 150 180)">${B(74, 82, 150, 186, 22, "#ff8a66")}</g><g transform="rotate(7 220 180)">${B(140, 82, 150, 186, 22, "#a7d8ff")}</g>` + pop(.05, B(104, 74, 152, 200, 24, "#fff") + B(104, 74, 152, 110, 24, "#6ae0a8") + B(104, 150, 152, 34, 0, "#6ae0a8") + `<path d="M188 90l-26 44h20l-8 34 32-46h-20l10-32Z" fill="${INK}"/>` + B(120, 200, 104, 12, 6, INK) + B(120, 222, 78, 9, 4, "#b7c6be"))
      + pop(.25, O(256, 80, 22, INK) + P([[248, 72], [264, 88]], 5, "#fff") + P([[264, 72], [248, 88]], 5, "#fff"))),
    person: c => sun(c) + flip(B(92, 36, 176, 244, 24, "#fff") + pop(.05, dana(180, 112, 56)) + B(124, 184, 112, 12, 6, INK) + [["#00a87a", 112], ["#00a87a", 70], ["#00a87a", 38]].map(([f, w], i) => B(124, 210 + i * 20, 112, 9, 4, "#dfe9e4") + pop(.15 + i * .1, B(124, 210 + i * 20, w, 9, 4, f))).join("") + pop(.35, avi(286, 236, 30))),
    motion: c => sun(c) + flip(B(40, 74, 150, 50, 14, "#fff") + B(54, 90, 70, 10, 5, INK) + B(54, 106, 44, 7, 3.5, "#b7c6be") + `<g opacity=".45">${B(70, 98, 172, 96, 18, "#fff")}</g>`
      + pop(.15, B(116, 108, 204, 168, 24, "#fff") + B(116, 108, 204, 44, 22, "#6ae0a8") + B(116, 132, 204, 20, 0, "#6ae0a8") + B(136, 124, 96, 11, 5, INK) + [176, 202, 228].map((y, i) => B(136, y, [150, 118, 136][i], 10, 5, "#dfe9e4")).join(""))
      + pop(.35, O(84, 230, 26, INK) + P([[96, 218], [74, 240]], 5, "#fff") + P([[74, 224], [74, 240], [90, 240]], 5, "#fff"))),
    faces: c => { const row = (y, av, w, d) => pop(d, B(46, y, 268, 66, 20, "#fff") + av + B(126, y + 20, w, 11, 5, INK) + B(126, y + 39, w * .6, 8, 4, "#b7c6be"));
      return sun(c) + flip(row(68, dana(84, 101, 25), 120, 0) + row(144, avi(84, 177, 25), 94, .1) + row(220, O(84, 253, 25, "#9a7fdc") + unflip(84, T(84, 260, "AL", "#fff", 19)), 138, .2)); },
    story: c => sun(c) + floor(c) + `<g transform="translate(77 62) scale(.57)">${lifter()}</g>` + pop(.1, B(26, 118, 66, 30, 15, "#fff9") + T(59, 139, "30", INK, 17)) + pop(.2, B(268, 100, 66, 30, 15, INK) + T(301, 121, "90", "#fff", 17)),
    home: c => sun(c) + flip(phone(B(90, 72, 180, 34, 18, "#6ae0a8") + [118, 152, 186].map(y => B(102, y, 156, 27, 8, "#e7eef3") + B(111, y + 9, 70, 8, 4, "#9fb2c0")).join(""))
      + pop(.15, B(56, 214, 248, 66, 20, "#ff8a66") + B(128, 234, 82, 10, 5, "#2b0f06") + B(128, 252, 54, 8, 4, "#a04a30") + B(230, 232, 60, 30, 12, "#2b0f06") + `<path d="M254 239l13 8-13 8Z" fill="#fff"/><g transform="translate(46 200) scale(.21)">${lifter()}</g>`)),
    bell: c => sun(c) + floor(c) + `<g transform="translate(180 172) scale(2.05)">${bell(0, 15, "#7b4fc4")}</g>` + T(180, 216, "7.5", "#fff", 34)
      + pop(.1, O(62, 196, 30, "#fff") + P([[50, 196], [74, 196]], 5, INK)) + pop(.2, O(298, 196, 30, "#fff") + P([[286, 196], [310, 196]], 5, INK) + P([[298, 184], [298, 208]], 5, INK))
      + ["6", "7", "8", "9"].map((s, i) => T([84, 142, 218, 276][i], 291, s, "#fff", 20)).join(""),
    pullkg: c => sun(c) + B(40, 58, 280, 9, 4, INK) + `<g transform="translate(77 34) scale(.57)">${man({ head: [180, 118], torso: [[180, 166], [180, 236]], arms: [[[156, 162], [112, 122], [118, 52]], [[204, 162], [248, 122], [242, 52]]], legs: [[[168, 254], [158, 312], [166, 366], -10], [[192, 254], [202, 312], [194, 366], 10]] })}</g>`
      + pop(.1, P([[180, 168], [180, 262]], 4, INK) + O(180, 266, 24, "#e2504a") + O(180, 266, 7, "#fff")) + pop(.2, B(226, 176, 100, 42, 21, "#fff") + T(276, 205, "+5 kg", INK, 22)),
    live: c => sun(c) + flip(pop(0, B(32, 92, 296, 138, 26, "#fff") + O(70, 128, 18, INK) + `<path d="M73 115l-13 16h9l-3 11 13-16h-9l3-11Z" fill="#00e0a0"/>` + B(100, 116, 96, 11, 5, INK) + B(100, 134, 62, 8, 4, "#b7c6be") + unflip(276, T(276, 138, "12:40", "#b93c37", 24)) + parts(182, 1))
      + pop(.2, O(170, 189, 14, "#fff") + O(170, 189, 9, "#e2504a"))),
    tick: c => sun(c) + floor(c, 282) + P([[74, 128], [62, 150], [74, 172], [62, 194]], 7, c.ink) + P([[286, 128], [298, 150], [286, 172], [298, 194]], 7, c.ink)
      + `<g transform="rotate(5 180 176)">${B(100, 62, 160, 500, 26, INK)}${B(108, 70, 144, 500, 19, "#fff")}${B(124, 92, 90, 11, 5, INK)}${T(180, 142, "60 × 5", "#5b6470", 24)}${pop(.15, B(122, 162, 116, 56, 18, "#00a87a") + tick(180, 190, 15, "#fff", 8))}${B(122, 230, 116, 34, 14, "#e7eeea")}${B(156, 243, 48, 8, 4, "#8fa39a")}</g>`,
    skip: c => sun(c) + flip(B(32, 116, 296, 116, 26, "#fff") + B(52, 138, 110, 11, 5, INK) + parts(192, 2) + pop(.15, O(222, 199, 20, INK) + P([[216, 190], [226, 199], [216, 208]], 5, "#fff"))
      + P([[104, 98], [128, 64], [180, 54], [212, 88]], 7, c.ink) + P([[212, 66], [213, 90], [190, 88]], 7, c.ink)),
    chrome: c => sun(c) + flip(B(40, 70, 280, 196, 20, INK) + B(48, 92, 264, 166, 14, "#fff") + [62, 76, 90].map((x, i) => O(x, 81, 4, ["#e2504a", "#f5d32a", "#2e9b4e"][i])).join("") + B(66, 108, 110, 12, 6, INK) + [132, 166].map(y => B(66, y, 118, 26, 8, "#e4efe9") + B(75, y + 9, 60, 8, 4, "#9fb2a8")).join("")
      + pop(.15, B(206, 100, 100, 190, 18, "#0a2a45") + B(212, 106, 88, 178, 13, "#fff") + B(212, 106, 88, 24, 12, "#6ae0a8") + [140, 172, 204].map(y => B(220, y, 72, 24, 7, "#e4efe9") + B(227, y + 8, 38, 8, 4, "#9fb2a8")).join("") + [226, 246, 266, 286].map((x, i) => O(x, 262, 6, i ? "#c5d1cb" : "#00a87a")).join(""))),
    add: c => { const row = (y, n, of, d) => pop(d, B(40, y, 280, 60, 18, "#fff") + B(58, y + 16, 90, 11, 5, INK) + Array.from({ length: of }, (_, i) => O(64 + i * 17, y + 42, 6, i < n ? "#2f6fd6" : "#cfe0d8")).join("") + B(232, y + 13, 72, 34, 12, n < of ? "#00a87a" : "#dfe6e2") + (n < of ? P([[256, y + 30], [280, y + 30]], 5, "#fff") + P([[268, y + 18], [268, y + 42]], 5, "#fff") : ""));
      return sun(c) + flip(row(72, 5, 8, 0) + row(142, 8, 8, .1) + row(212, 3, 8, .2)); },
    invite: c => sun(c) + flip(B(56, 84, 170, 176, 22, "#fff") + `<path d="M56 122v-16a22 22 0 0 1 22-22h126a22 22 0 0 1 22 22v16Z" fill="#e2504a"/>` + B(92, 72, 10, 28, 5, INK) + B(180, 72, 10, 28, 5, INK) + [0, 1, 2].map(r => [0, 1, 2, 3].map(q => B(74 + q * 36, 138 + r * 38, 26, 26, 8, r === 1 && q === 1 ? "#00a87a" : "#e3ecf3")).join("")).join("") + unflip(123, tick(123, 189, 7, "#fff", 4))
      + pop(.1, O(226, 210, 44, "#fff") + dana(226, 210, 38)) + pop(.2, O(290, 222, 38, "#fff") + avi(290, 222, 32))),
    moved: c => { const row = (y, on, d) => pop(d, B(58, y, 244, 54, 17, "#fff") + B(78, y + 21, 96, 12, 6, INK) + B(232, y + 13, 50, 28, 14, on ? "#00a87a" : "#cbd5d0") + O(on ? 268 : 246, y + 27, 10, "#fff"));
      return sun(c) + flip(row(84, true, 0) + row(148, false, .1) + row(212, true, .2)); },
    logpc: c => sun(c) + flip(B(74, 78, 212, 146, 16, INK) + B(82, 86, 196, 130, 10, "#fff") + B(46, 224, 268, 18, 9, "#3d574e") + [104, 140, 176].map((y, i) => pop(i * .1, B(98, y, 26, 26, 8, i < 2 ? "#00a87a" : "#dfe6e2") + (i < 2 ? unflip(111, tick(111, y + 13, 7, "#fff", 4)) : "") + B(136, y + 8, [104, 78, 92][i], 10, 5, i < 2 ? INK : "#b7c6be"))).join(""))
  };
})();
const wnSvg = (id) => `<svg viewBox="0 0 360 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${WN_ART[id](STY_PAL[WN_CARDS[id].pal])}</svg>`;

// ---------------------------------------------------------------- which news
const wnWords = (id) => WN_CARDS[id][LANG] || WN_CARDS[id].en;
// The table for this build (test / beta / Chrome), newest first.
function wnTable() {
  return window.AB_PLATFORM === "chrome" ? CHROME_NEW : isBeta() ? BETA_NEW.filter(e => e.beta <= ((S.app && S.app.beta) || 0)) : WHATS_NEW;
}
function wnHead(e) { return e.ver ? "Auto-Book " + e.ver : e.beta ? t("betaN", { n: e.beta }) : t("buildN", { n: e.build }); }
// Text lines of an entry: its cards (without `shown`), or the older entries' own text.
function newsItems(e, shown) {
  if (e.cards) return e.cards.filter(id => !shown || !shown.includes(id)).map(wnWords);
  return (e.items ? (e.items[LANG] || e.items.en) : t("whatsNewStage1").split("\n").map(x => x.replace(/^•\s*/, "")).filter(Boolean)).map(x => [null, x]);
}
/** sinceBuild: the build / beta / version last seen, right after an update. Without it: opened from Settings. */
function openWhatsNew(sinceBuild) {
  ls.set("wnOpened", whatsNewKey());   // Settings' What's new dot
  const mine = (S.app && S.app.build) || 0, table = wnTable();
  const list = sinceBuild == null ? table : table.filter(e => e.ver ? e.ver !== sinceBuild : e.beta ? e.beta > sinceBuild : e.build > sinceBuild && (!mine || e.build <= mine));
  if (!list.length) return null;
  const ids = list.flatMap(e => e.cards || []).slice(0, WN_MAX);
  return ids.length ? openNewsCards(ids) : openNewsList([]);
}

// ---------------------------------------------------------------- the cards
function openNewsCards(ids) {
  const n = ids.length, more = wnTable().some(e => newsItems(e, ids).length);
  const el = h(`<div class="wn"><div class="wn-bar"><span class="wn-cnt" role="status" dir="ltr"></span><button class="wn-x" data-a="x" aria-label="${esc(t("close"))}"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></span></button></div>
    <div class="wn-sw">${ids.map((id, i) => { const w = wnWords(id), c = STY_PAL[WN_CARDS[id].pal];
      return `<section class="wn-sl"><div class="wn-pic" style="background:${c.bg}">${wnSvg(id)}</div><div class="wn-tx"><h2>${esc(w[0])}</h2><p>${esc(w[1])}</p>${more && i === n - 1 ? `<button class="wn-old" data-a="old">${esc(t("wn_older"))}</button>` : ""}</div></section>`; }).join("")}</div>
    <div class="wn-ft"><button class="btn big soft" data-a="show">${esc(t("wn_show"))}</button><button class="btn big primary" data-a="next"></button></div></div>`);
  const back = document.activeElement;
  const layer = openSheet(el, { onClose: () => { document.removeEventListener("keydown", onKey); if (back && back.isConnected) back.focus({ preventScroll: true }); } });
  layer.el.classList.add("wnc"); layer.el.setAttribute("aria-label", t("whatsNew")); layer.el.tabIndex = -1;
  const sw = $(".wn-sw", el), slides = [...el.querySelectorAll(".wn-sl")], rtl = document.documentElement.dir === "rtl";
  $(".wn-cnt", el).hidden = n < 2;   // a single card needs no counter
  let i = -1;
  const paint = (k) => {
    if (k === i) return; i = k;
    $(".wn-cnt", el).textContent = (i + 1) + "/" + n;
    slides.forEach((s, j) => { s.inert = j !== i; s.classList.toggle("on", j === i); });
    $("[data-a=next]", el).textContent = t(i === n - 1 ? "wn_gotIt" : "next");
    $("[data-a=show]", el).hidden = !WN_CARDS[ids[i]].go;
  };
  const go = (k) => { k = Math.max(0, Math.min(n - 1, k)); sw.scrollTo({ left: k * sw.clientWidth * (rtl ? -1 : 1), behavior: reduced() ? "auto" : "smooth" }); };
  sw.addEventListener("scroll", () => { if (sw.clientWidth) paint(Math.max(0, Math.min(n - 1, Math.round(Math.abs(sw.scrollLeft) / sw.clientWidth)))); }, { passive: true });
  const onKey = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && layer.el.isConnected) { e.preventDefault(); go(i + (rtl ? -d : d)); } };
  document.addEventListener("keydown", onKey);
  // Sideways swipes turn the card; only a downward one may drag the sheet away.
  let x0 = 0, y0 = 0, side = null;
  sw.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; side = null; }, { passive: true });
  sw.addEventListener("touchmove", (e) => {
    const dx = Math.abs(e.touches[0].clientX - x0), dy = Math.abs(e.touches[0].clientY - y0);
    if (side == null && dx + dy > 6) side = dx > dy;
    if (side !== false || $(".wn-tx", slides[i]).scrollTop > 0) e.stopPropagation();
  }, { passive: true });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    const a = b.dataset.a;
    if (a === "next" && i < n - 1) return go(i + 1);
    layer.close();
    if (a === "show") wnGo(WN_CARDS[ids[i]].go); else if (a === "old") openNewsList(ids);
  });
  paint(0); layer.el.focus({ preventScroll: true });
  return layer;
}

// Earlier updates: short text, newest first. `shown` = the cards just seen.
function openNewsList(shown) {
  const u = S.update, mine = (S.app && S.app.build) || 0;
  const el = h(`<div><div class="sh-t"><b>${esc(t(shown.length ? "wn_older" : "whatsNew"))}</b><button class="wn-lx" aria-label="${esc(t("close"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div>
    ${u && u.notes && u.build > mine ? `<div class="sect">${esc(t("latestBuild", { n: u.build }))}</div><div class="note" style="white-space:pre-line">${esc(u.notes)}</div>` : ""}
    ${wnTable().map(e => [e, newsItems(e, shown)]).filter(x => x[1].length).map(([e, l]) => `<div class="sect">${esc(wnHead(e))}</div><ul class="wn-list">${l.map(([a, b]) => `<li>${a ? `<b>${esc(a)}</b><br>` : ""}${esc(b)}</li>`).join("")}</ul>`).join("")}</div>`);
  const sh = openSheet(el);
  $(".wn-lx", el).onclick = () => sh.close();
  return sh;
}

// "Show me": the place in the app a card talks about.
function wnGo(go) {
  if (go === "stats" || go === "workouts") return styGo(go, null, null);
  if (go === "settings" || go === "around") {
    showTab("settings");
    const p = pages.settings, r = p && $(go === "around" ? "#reviewRow" : "#setupToggle", p);
    if (go === "settings" && r && r.getAttribute("aria-expanded") === "false") r.click();
    const at = p && $(go === "around" ? "#reviewRow" : "#setupBody", p);
    if (at) at.scrollIntoView({ block: "center" });
    return;
  }
  showTab("lessons");
  if (go !== "people") return;
  // The next lesson that is already open, so its list has people in it.
  const from = todayStr(), end = new Date(from + "T12:00:00Z"); end.setUTCDate(end.getUTCDate() + 14);
  const L = Object.values(buildLessons(from, end.toISOString().slice(0, 10))).flat().filter(x => !x.ended && !x.unpublished).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  if (L) openParticipants(L, openLesson(L, null, "more"));
}
