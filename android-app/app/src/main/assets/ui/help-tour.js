/*
 * Auto-Book for Android: Help (questions & answers, report a problem),
 * What's new, and the first-run walkthrough.
 * Copyright (C) 2026 Philip Lesarev. GPL-3.0-or-later (see LICENSE).
 *
 * Signed 3 Dec 2026 ("next steps" plan, items 1-4):
 *  - Onboarding: three cards on the first run (what the app does, sign in,
 *    phone setup), then three spotlights on the real screen. Replay from
 *    Settings › Help › Tour.
 *  - What's new: a card on the first open after an update, listing the builds
 *    since the one last seen. RELEASE RULE: every app build adds its entry to
 *    WHATS_NEW below, in all five languages.
 *  - Report a problem: posted to Web3Forms (the service the site's feedback
 *    form uses). Diagnostic info is on by default and can be read before
 *    sending; e-mails, phone numbers and tokens are blanked in the log.
 *  - Questions & answers about the app, in five languages.
 */
/* global S, K, LANG, t, esc, $, h, on, send, toast, ls, logo, stack, syncBack, openSheet, openPush, ICON, showTab, renderWelcome, reduced */
"use strict";

// ---------------------------------------------------------------------------- What's new
// Keyed by app build number (the test build N in the release title). Newest first.
const WHATS_NEW = [
  { build: 34, items: {
    en: ["Add lesson shows what's still free: lessons you can already register for show how many are in (like 7/16, amber when 1-2 spots are left, red when full). Tap the count to see who's in, and Book now to book right away. Later lessons say when registration opens."],
    he: ["הוספת שיעור מראה מה עוד פנוי: בשיעורים שכבר פתוחים להרשמה רואים כמה רשומים (למשל 7/16, בכתום כשנשארו 1-2 מקומות, באדום כשמלא). הקישו על המספר כדי לראות מי רשום, ועל הירשם עכשיו כדי להירשם מיד. בשיעורים מאוחרים יותר כתוב מתי ההרשמה נפתחת."],
    uk: ["«Додати заняття» показує, де ще є місця: у заняттях, на які вже відкрито запис, видно, скільки записалося (напр. 7/16, жовтим коли лишилося 1-2 місця, червоним коли місць немає). Торкніться числа, щоб побачити, хто записаний, і «Записатися», щоб записатися одразу. Пізніші заняття показують, коли відкриється запис."],
    ru: ["«Добавить занятие» показывает, где ещё есть места: у занятий, на которые уже открыта запись, видно, сколько записалось (напр. 7/16, жёлтым когда осталось 1-2 места, красным когда мест нет). Нажмите на число, чтобы увидеть, кто записан, и «Записаться», чтобы записаться сразу. Более поздние занятия показывают, когда откроется запись."],
    ar: ["تعرض إضافة حصة ما زال متاحًا: في الحصص المفتوح تسجيلها ترى عدد المسجلين (مثل 7/16، بالبرتقالي عند بقاء مكان أو مكانين، وبالأحمر عند الامتلاء). اضغط على العدد لترى من سجّل، وعلى احجز الآن للتسجيل فورًا. الحصص اللاحقة تبيّن متى يفتح التسجيل."] } },
  { build: 33, items: {
    en: ["Signing in to BoostApp is quicker: when the text with your code arrives, Android asks \"Allow Auto-Book to read this message?\" for that one message. Tap Allow and the code goes into BoostApp's code box. Auto-Book can't read your other messages, and the code isn't saved."],
    he: ["הכניסה ל‑BoostApp מהירה יותר: כשמגיעה ההודעה עם הקוד, Android שואל „לאפשר ל‑Auto-Book לקרוא את ההודעה הזו?” רק עבור ההודעה הזו. הקישו אפשר והקוד נכנס לתיבת הקוד של BoostApp. Auto-Book לא יכול לקרוא הודעות אחרות, והקוד לא נשמר."],
    uk: ["Вхід у BoostApp швидший: коли приходить SMS з кодом, Android питає «Дозволити Auto-Book прочитати це повідомлення?» лише для нього. Торкніться «Дозволити», і код потрапить у поле коду BoostApp. Auto-Book не може читати інші ваші повідомлення, а код не зберігається."],
    ru: ["Вход в BoostApp быстрее: когда приходит SMS с кодом, Android спрашивает «Разрешить Auto-Book прочитать это сообщение?» только для него. Нажмите «Разрешить», и код попадёт в поле кода BoostApp. Auto-Book не может читать другие ваши сообщения, а код не сохраняется."],
    ar: ["أصبح تسجيل الدخول إلى BoostApp أسرع: عند وصول الرسالة التي فيها الرمز، يسأل Android «السماح لـ Auto-Book بقراءة هذه الرسالة؟» لهذه الرسالة فقط. اضغط سماح فيدخل الرمز في خانة الرمز في BoostApp. لا يستطيع Auto-Book قراءة رسائلك الأخرى، ولا يُحفظ الرمز."] } },
  { build: 32, items: {
    en: ["Auto-Book now stays upright when you turn the phone sideways, so screens keep the layout they were made for."],
    he: ["Auto-Book נשאר עכשיו לאורך גם כשמסובבים את הטלפון הצידה, כך שהמסכים שומרים על הפריסה שלהם."],
    uk: ["Auto-Book тепер лишається вертикальним, навіть коли повертаєте телефон боком, тож екрани зберігають свій вигляд."],
    ru: ["Auto-Book теперь остаётся вертикальным, даже если повернуть телефон боком, так что экраны сохраняют свой вид."],
    ar: ["يبقى Auto-Book الآن عموديًا حتى عند تدوير الهاتف جانبيًا، فتحافظ الشاشات على تصميمها."] } },
  { build: 31, items: {
    en: ["A tidier top of My lessons: one line under your name tells you everything is fine (green), getting old (amber) or signed out (red), with when Auto-Book last checked BoostApp. Tap it to check again. Weekly slots is now a short button next to Share."],
    he: ["ראש מסך השיעורים שלי מסודר יותר: שורה אחת מתחת לשם מראה שהכול תקין (ירוק), ישן (כתום) או מנותק (אדום), ומתי Auto-Book בדק לאחרונה מול BoostApp. הקישו עליה לבדיקה חוזרת. משבצות שבועיות הוא עכשיו כפתור קצר ליד שיתוף."],
    uk: ["Охайніший верх Моїх занять: один рядок під іменем показує, що все гаразд (зелений), дані старі (жовтий) чи ви вийшли (червоний), і коли Auto-Book востаннє перевіряв BoostApp. Торкніться, щоб перевірити знову. Щотижневі слоти тепер коротка кнопка поруч із «поділитися»."],
    ru: ["Аккуратнее верх Моих занятий: одна строка под именем показывает, что всё в порядке (зелёный), данные устарели (жёлтый) или вы вышли (красный), и когда Auto-Book последний раз проверял BoostApp. Нажмите, чтобы проверить снова. Еженедельные слоты теперь короткая кнопка рядом с «поделиться»."],
    ar: ["أعلى شاشة حصصي أكثر ترتيبًا: سطر واحد تحت اسمك يبيّن أن كل شيء على ما يرام (أخضر) أو قديم (برتقالي) أو أنك غير متصل (أحمر)، ومتى فحص Auto-Book ‏BoostApp آخر مرة. اضغط عليه للفحص من جديد. المواعيد الأسبوعية أصبحت زرًا قصيرًا بجانب المشاركة."] } },
  { build: 30, items: {
    en: ["Planned lessons in your Google Calendar: Settings › Calendar: planned lessons puts every lesson Auto-Book plans to book into a calendar of its own, \"Auto-Book · planned\". Each one disappears once BoostApp confirms the booking and adds its own event. Waitlisted or full lessons stay, marked ⏳ or ✗. Shows 14 days ahead; 4 or 8 weeks in Settings."],
    he: ["שיעורים מתוכננים ביומן Google: הגדרות › יומן: שיעורים מתוכננים מוסיף כל שיעור ש‑Auto-Book מתכנן לרשום ליומן נפרד, „Auto-Book · planned”. כל אחד נעלם ברגע ש‑BoostApp מאשר את ההרשמה ומוסיף אירוע משלו. שיעור ברשימת המתנה או מלא נשאר, מסומן ⏳ או ✗. מוצג 14 יום קדימה; 4 או 8 שבועות בהגדרות."],
    uk: ["Заплановані заняття в Google Календарі: Налаштування › Календар: заплановані заняття додає кожне заняття, на яке Auto-Book планує записати, в окремий календар «Auto-Book · planned». Кожне зникає, щойно BoostApp підтвердить запис і додасть свою подію. Лист очікування чи повне заняття залишаються з позначкою ⏳ або ✗. Показує 14 днів наперед; 4 або 8 тижнів у налаштуваннях."],
    ru: ["Запланированные занятия в Google Календаре: Настройки › Календарь: запланированные занятия добавляет каждое занятие, на которое Auto-Book планирует записать, в отдельный календарь «Auto-Book · planned». Каждое исчезает, как только BoostApp подтвердит запись и добавит своё событие. Лист ожидания или полное занятие остаются с пометкой ⏳ или ✗. Показывает 14 дней вперёд; 4 или 8 недель в настройках."],
    ar: ["الدروس المخططة في تقويم Google: الإعدادات › التقويم: الدروس المخططة يضيف كل درس يخطط Auto-Book لحجزه إلى تقويم خاص به، «Auto-Book · planned». يختفي كل منها بمجرد أن يؤكد BoostApp الحجز ويضيف حدثه. يبقى الدرس في قائمة الانتظار أو الممتلئ مع علامة ⏳ أو ✗. يعرض 14 يومًا مسبقًا؛ 4 أو 8 أسابيع من الإعدادات."] } },
  { build: 29, items: {
    en: ["Invite a friend: tap the share button next to Weekly slots (or ⋯ › Invite a friend on a lesson) to send a lesson, a week, a month or your weekly slots as a message with a link. A friend with Auto-Book adds the same lessons in one tap; a friend without it still gets the times and a link to book on BoostApp."],
    he: ["הזמנת חבר: כפתור השיתוף ליד משבצות שבועיות (או ⋯ › הזמנת חבר על שיעור) שולח שיעור, שבוע, חודש או את המשבצות השבועיות כהודעה עם קישור. חבר עם Auto-Book מוסיף את אותם שיעורים בהקשה אחת; חבר בלי Auto-Book מקבל את השעות וקישור להרשמה ב‑BoostApp."],
    uk: ["Запросити друга: кнопка «поділитися» поруч із Щотижневими (або ⋯ › Запросити друга на занятті) надсилає заняття, тиждень, місяць або твої щотижневі як повідомлення з посиланням. Друг з Auto-Book додає ті самі заняття одним дотиком; без нього отримує час і посилання на запис у BoostApp."],
    ru: ["Пригласить друга: кнопка «поделиться» рядом с Еженедельными (или ⋯ › Пригласить друга на занятии) отправляет занятие, неделю, месяц или твои еженедельные как сообщение со ссылкой. Друг с Auto-Book добавит те же занятия одним нажатием; без него получит время и ссылку на запись в BoostApp."],
    ar: ["دعوة صديق: زر المشاركة بجانب المواعيد الأسبوعية (أو ⋯ › دعوة صديق على حصة) يرسل حصة أو أسبوعًا أو شهرًا أو مواعيدك الأسبوعية كرسالة مع رابط. الصديق الذي لديه Auto-Book يضيف الحصص نفسها بنقرة واحدة؛ ومن ليس لديه يحصل على المواعيد ورابط للحجز في BoostApp."] } },
  { build: 28, items: {
    en: ["History › Health: the muscle map has three chips, This week, Last week and Last 30 days. Early in the week, before your first lesson, it opens on last week instead of an empty card."],
    he: ["היסטוריה › בריאות: למפת השרירים יש שלושה כפתורים, השבוע, שבוע שעבר ו‑30 יום אחרונים. בתחילת השבוע, לפני השיעור הראשון, היא נפתחת על שבוע שעבר במקום כרטיס ריק."],
    uk: ["Історія › Здоров'я: карта м'язів має три кнопки: Цей тиждень, Минулий тиждень і 30 днів. На початку тижня, до першого заняття, вона відкривається на минулому тижні, а не порожньою."],
    ru: ["История › Здоровье: у карты мышц три кнопки: Эта неделя, Прошлая неделя и 30 дней. В начале недели, до первого занятия, она открывается на прошлой неделе, а не пустой."],
    ar: ["السجل › الصحة: لخريطة العضلات ثلاثة أزرار: هذا الأسبوع، الأسبوع الماضي، وآخر 30 يومًا. في بداية الأسبوع، قبل أول حصة، تفتح على الأسبوع الماضي بدل بطاقة فارغة."] } },
  { build: 27, items: {
    en: ["Subscription is easier to read: one numbered square per lesson of your plan, and every lesson shows its number, like 5 of 12. Lessons are grouped into Used, Planned and Not covered."],
    he: ["קל יותר לקרוא את המנוי: ריבוע ממוספר לכל שיעור במנוי, וכל שיעור מציג את המספר שלו, למשל 5 מתוך 12. השיעורים מקובצים לנוצלו, מתוכננים ולא מכוסה."],
    uk: ["Абонемент легше читати: по одному пронумерованому квадрату на кожне заняття, і кожне заняття показує свій номер, наприклад 5 з 12. Заняття згруповано: Використано, Заплановано, Не покрито."],
    ru: ["Абонемент легче читать: по одному пронумерованному квадрату на каждое занятие, и у каждого занятия виден его номер, например 5 из 12. Занятия сгруппированы: Использовано, Запланировано, Не покрыто."],
    ar: ["أصبح الاشتراك أسهل قراءة: مربع مرقّم لكل حصة في اشتراكك، وكل حصة تعرض رقمها، مثل 5 من 12. الحصص مجمّعة في: مستخدمة، مخططة، غير مشمولة."] } },
  { build: 26, items: {
    en: ["History › Health: the week card now matches the design. Your top five muscles each show a bar under the name, and the figures fit beside them at any text size."],
    he: ["היסטוריה › בריאות: כרטיס השבוע תואם עכשיו לעיצוב. לכל אחד מחמשת השרירים המובילים יש פס מתחת לשם, והדמויות נכנסות לידם בכל גודל טקסט."],
    uk: ["Історія › Здоров'я: картка тижня тепер відповідає дизайну. Кожен із п'яти головних м'язів має смужку під назвою, а фігури вміщаються поруч за будь-якого розміру тексту."],
    ru: ["История › Здоровье: карточка недели теперь соответствует дизайну. У каждой из пяти главных мышц есть полоска под названием, а фигуры помещаются рядом при любом размере текста."],
    ar: ["السجل › الصحة: بطاقة الأسبوع تطابق التصميم الآن. لكل عضلة من أهم خمس عضلات شريط تحت اسمها، والشكلان يتسعان بجانبها بأي حجم نص."] } },
  { build: 25, items: {
    en: ["History › Health opens with the whole week at a glance: small front and back figures beside your top five muscles, a Done/Booked key beside the title, and the heart-rate zones note moved to the end of the list."],
    he: ["היסטוריה › בריאות נפתחת עם כל השבוע במבט אחד: דמויות קטנות מלפנים ומאחור ליד חמשת השרירים המובילים, מקרא בוצע/מוזמן ליד הכותרת, והסבר אזורי הדופק עבר לסוף הרשימה."],
    uk: ["Історія › Здоров'я відкривається з усім тижнем одразу: маленькі фігури спереду й ззаду поруч із п'ятьма головними м'язами, позначки «Пройдено/Заброньовано» біля заголовка, а пояснення зон пульсу перенесено в кінець списку."],
    ru: ["История › Здоровье открывается со всей неделей сразу: маленькие фигуры спереди и сзади рядом с пятью главными мышцами, обозначения «Пройдено/Забронировано» у заголовка, а пояснение зон пульса перенесено в конец списка."],
    ar: ["السجل › الصحة يفتح الآن على الأسبوع كله بنظرة واحدة: شكلان صغيران من الأمام والخلف بجانب أهم خمس عضلات، ومفتاح تم/محجوز بجانب العنوان، وانتقلت ملاحظة مناطق النبض إلى نهاية القائمة."] } },
  { build: 24, items: {
    en: ["Weekly cards no longer show a ⛔ count. Lesson info lists the dates your plan doesn't cover at the top instead.", "My lessons has a one-line header: your name and Signed in on the left, the Auto-book switch on the right. \"Checked\" and Refresh moved to the end of the Today line, so lessons start higher.", "After you sign in for the first time, Phone setup now comes next. Before, it could be skipped and then show up again the next time the app started."],
    he: ["בכרטיסים שבועיים כבר אין מונה ⛔. במידע על השיעור מופיעים למעלה התאריכים שהמנוי לא מכסה.", "ל\"השיעורים שלי\" יש כותרת בשורה אחת: השם וסטטוס החיבור מצד אחד, מתג הרישום האוטומטי מהצד השני. \"נבדק\" ורענון עברו לסוף שורת \"היום\", כך שהשיעורים מתחילים גבוה יותר.", "אחרי הכניסה הראשונה, הגדרת הטלפון מופיעה עכשיו מיד. קודם אפשר היה לדלג עליה, והיא חזרה בפעם הבאה שהאפליקציה נפתחה."],
    uk: ["Щотижневі картки більше не показують лічильник ⛔. Натомість «Інформація про заняття» вгорі перелічує дати, які не покриває абонемент.", "«Мої заняття» мають заголовок в один рядок: ваше ім'я та стан входу з одного боку, перемикач автобронювання з іншого. «Перевірено» й оновлення перемістилися в кінець рядка «Сьогодні», тож заняття починаються вище.", "Після першого входу тепер одразу з'являється налаштування телефона. Раніше його можна було пропустити, і воно з'являлося знову під час наступного запуску."],
    ru: ["Еженедельные карточки больше не показывают счётчик ⛔. Вместо этого «Информация о занятии» вверху перечисляет даты, которые не покрывает абонемент.", "У «Моих занятий» заголовок в одну строку: ваше имя и статус входа с одной стороны, переключатель автобронирования с другой. «Проверено» и обновление переехали в конец строки «Сегодня», и занятия начинаются выше.", "После первого входа теперь сразу открывается настройка телефона. Раньше её можно было пропустить, и она появлялась снова при следующем запуске."],
    ar: ["لم تعد البطاقات الأسبوعية تعرض عداد ⛔. بدلًا من ذلك تعرض «معلومات الدرس» في أعلاها التواريخ التي لا يغطيها اشتراكك.", "لـ«دروسي» رأس من سطر واحد: اسمك وحالة الدخول في جهة، ومفتاح الحجز التلقائي في الجهة الأخرى. انتقل «فُحص» وزر التحديث إلى نهاية سطر «اليوم»، فتبدأ الدروس أعلى.", "بعد تسجيل الدخول لأول مرة، يظهر الآن إعداد الهاتف مباشرة. سابقًا كان يمكن تخطيه ثم يعود للظهور عند فتح التطبيق في المرة التالية."] } },
  { build: 23, items: {
    en: ["Agenda shows less text, so your lessons come first: one \"Checked\" line with a round Refresh, an empty day on one line, and shorter cards (no \"One time\" line, weekly cards just say Every day and time).", "Month opens at its top when you switch to it.", "Participants of a lesson the studio hasn't published yet says the list appears once it's published."],
    he: ["ביומן יש פחות טקסט, כדי שהשיעורים שלך יופיעו קודם: שורת \"נבדק\" אחת עם כפתור רענון עגול, יום ריק בשורה אחת, וכרטיסים קצרים יותר (בלי שורת \"חד-פעמי\", ובכרטיס שבועי רק היום והשעה).", "תצוגת החודש נפתחת מלמעלה כשעוברים אליה.", "המשתתפים בשיעור שהסטודיו עוד לא פרסם: מופיעה הודעה שהרשימה תופיע אחרי הפרסום."],
    uk: ["У порядку денному менше тексту, тож ваші заняття видно першими: один рядок «Перевірено» з круглою кнопкою оновлення, порожній день в один рядок і коротші картки (без рядка «Разово», щотижневі показують лише день і час).", "Місяць відкривається згори, коли ви на нього перемикаєтеся.", "Учасники заняття, яке студія ще не опублікувала: з'являється повідомлення, що список буде після публікації."],
    ru: ["В повестке меньше текста, и ваши занятия видны сразу: одна строка «Проверено» с круглой кнопкой обновления, пустой день в одну строку и карточки короче (без строки «Разово», еженедельные показывают только день и время).", "Месяц открывается сверху, когда вы на него переключаетесь.", "Участники занятия, которое студия ещё не опубликовала: появляется сообщение, что список будет после публикации."],
    ar: ["نص أقل في جدول الأعمال لتظهر دروسك أولًا: سطر «فُحص» واحد مع زر تحديث دائري، واليوم الفارغ في سطر واحد، وبطاقات أقصر (بلا سطر «مرة واحدة»، والبطاقات الأسبوعية تعرض اليوم والوقت فقط).", "عرض الشهر يُفتح من أعلاه عند الانتقال إليه.", "المشاركون في درس لم ينشره الاستوديو بعد: تظهر رسالة بأن القائمة ستظهر بعد النشر."] } },
  { build: 21, items: {
    en: ["After-lesson review: about 75 minutes after a booked lesson starts, the app asks how it went. The review follows that lesson's own plan: the weight you used and your reps for the key lifts, reps per round for max-effort ones, Didn't do it with what you did instead, then how hard it was, anything that hurt, and notes. Each exercise shows the plan's video. Later asks once more at 20:00; I wasn't there skips it. Everything stays on this phone."],
    he: ["סיכום אחרי שיעור: כ-75 דקות אחרי תחילת שיעור שנרשמת אליו, האפליקציה שואלת איך היה. הסיכום בנוי מהתוכנית של אותו שיעור: המשקל והחזרות בתרגילי המפתח, חזרות בכל סבב בתרגילי מקסימום, לא עשיתי ומה עשית במקום, ואז כמה קשה היה, אם משהו כאב, והערות. ליד כל תרגיל מופיע הסרטון מהתוכנית. אחר כך שואל שוב פעם אחת ב-20:00; לא הייתי מדלג. הכול נשמר בטלפון הזה בלבד."],
    uk: ["Підсумок після заняття: приблизно через 75 хвилин після початку заброньованого заняття застосунок питає, як усе пройшло. Підсумок іде за планом саме цього заняття: вага й повторення в ключових вправах, повторення в кожному раунді для вправ на максимум, «Не робив» і що ви робили натомість, далі наскільки було важко, чи щось боліло, і нотатки. Біля кожної вправи є відео з плану. «Пізніше» нагадає ще раз о 20:00; «Мене не було» пропускає. Усе зберігається лише на цьому телефоні."],
    ru: ["Итог после занятия: примерно через 75 минут после начала забронированного занятия приложение спрашивает, как всё прошло. Итог идёт по плану именно этого занятия: вес и повторы в ключевых упражнениях, повторы в каждом раунде для упражнений на максимум, «Не делал» и что вы делали вместо этого, затем насколько было тяжело, болело ли что-то, и заметки. У каждого упражнения есть видео из плана. «Позже» напомнит ещё раз в 20:00; «Меня не было» пропускает. Всё хранится только на этом телефоне."],
    ar: ["مراجعة بعد الدرس: بعد نحو 75 دقيقة من بدء درس محجوز، يسألك التطبيق كيف كان. تتبع المراجعة خطة ذلك الدرس نفسه: الوزن والتكرارات في التمارين الأساسية، والتكرارات في كل جولة لتمارين الحد الأقصى، ولم أفعله مع ما فعلته بدلًا منه، ثم مدى الصعوبة وهل آلمك شيء، وملاحظات. بجانب كل تمرين فيديو الخطة. لاحقًا يسأل مرة أخرى في 20:00؛ لم أحضر يتخطاه. كل شيء يبقى على هذا الهاتف فقط."] } },
  { build: 20, items: {
    en: ["Timetable changes now show only when they touch your lessons: ones you're booked into or your weekly and one-date rules book. Changes to other classes no longer appear."],
    he: ["שינויים במערכת השעות מוצגים עכשיו רק כשהם נוגעים לשיעורים שלך: שיעורים שנרשמת אליהם או שהכללים השבועיים והחד-פעמיים שלך מזמינים. שינויים בשיעורים אחרים כבר לא מופיעים."],
    uk: ["Зміни розкладу тепер показуються лише тоді, коли стосуються ваших занять: тих, на які ви записані, або тих, що бронюють ваші щотижневі й разові правила. Зміни інших занять більше не з'являються."],
    ru: ["Изменения расписания теперь показываются, только если касаются ваших занятий: тех, на которые вы записаны, или тех, что бронируют ваши еженедельные и разовые правила. Изменения других занятий больше не появляются."],
    ar: ["تغييرات جدول الحصص تظهر الآن فقط عندما تخص دروسك: الدروس المسجّل فيها أو التي تحجزها قواعدك الأسبوعية وقواعد اليوم الواحد. تغييرات الحصص الأخرى لم تعد تظهر."] } },
  { build: 19, items: {
    en: ["YouTube links in Lesson info now play in a small floating window inside the app. Drag it to any corner, tap ⤢ to enlarge, ✕ to close. Videos whose owner blocks in-app playback show an Open in YouTube button."],
    he: ["קישורי YouTube במידע על השיעור מתנגנים עכשיו בחלון צף קטן בתוך האפליקציה. אפשר לגרור אותו לכל פינה, ⤢ להגדלה, ✕ לסגירה. סרטונים שבעליהם חוסמים ניגון בתוך אפליקציות מציגים כפתור פתח ב-YouTube."],
    uk: ["Посилання YouTube в «Інформації про заняття» тепер відтворюються в маленькому плаваючому вікні в застосунку. Перетягніть його в будь-який кут, ⤢ збільшує, ✕ закриває. Для відео, власник яких забороняє вбудоване відтворення, є кнопка «Відкрити в YouTube»."],
    ru: ["Ссылки YouTube в «Информации о занятии» теперь играют в маленьком плавающем окне внутри приложения. Перетащите его в любой угол, ⤢ увеличивает, ✕ закрывает. Для видео, владелец которых запрещает встроенный показ, есть кнопка «Открыть в YouTube»."],
    ar: ["روابط YouTube في معلومات الدرس تُعرض الآن في نافذة عائمة صغيرة داخل التطبيق. اسحبها إلى أي زاوية، ⤢ للتكبير، ✕ للإغلاق. الفيديوهات التي يمنع أصحابها تشغيلها داخل التطبيقات تعرض زر فتح في YouTube."] } },
  { build: 18, items: {
    en: ["Health rows are shorter: heart rate fits on one line (♥ average · ▲ top · 🔥 minutes in the zone)."],
    he: ["שורות הבריאות קצרות יותר: הדופק נכנס בשורה אחת (♥ ממוצע · ▲ שיא · 🔥 דקות באזור)."],
    uk: ["Рядки «Здоров'я» коротші: пульс уміщується в один рядок (♥ середній · ▲ найвищий · 🔥 хвилини в зоні)."],
    ru: ["Строки «Здоровья» короче: пульс помещается в одну строку (♥ средний · ▲ максимум · 🔥 минуты в зоне)."],
    ar: ["صفوف الصحة أقصر: يظهر النبض في سطر واحد (♥ المتوسط · ▲ الأعلى · 🔥 دقائق في المنطقة)."] } },
  { build: 17, go: "history", items: {
    en: ["History › Health is easier to read: one short row per lesson, grouped by month, with heart rate on the row once Fitbit is connected.", "Lesson types are simple rows, and This week shows the top 5 muscles with Show all.", "The body figure is now set only in Settings › Fitbit Air & health."],
    he: ["היסטוריה › בריאות קלה יותר לקריאה: שורה קצרה לכל שיעור, מקובצת לפי חודש, עם דופק בשורה כש-Fitbit מחובר.", "סוגי השיעורים הם שורות פשוטות, והשבוע מציג את 5 השרירים המובילים עם הצג הכל.", "דמות הגוף נקבעת עכשיו רק בהגדרות › Fitbit Air ובריאות."],
    uk: ["Історія › Здоров'я легше читати: один короткий рядок на заняття, згруповано за місяцями, з пульсом у рядку, коли Fitbit підключено.", "Типи занять тепер прості рядки, а «Цей тиждень» показує топ-5 м'язів із кнопкою «Показати всі».", "Фігуру тіла тепер обирають лише в Налаштування › Fitbit Air і здоров'я."],
    ru: ["История › Здоровье легче читать: одна короткая строка на занятие, по месяцам, с пульсом в строке, когда Fitbit подключён.", "Типы занятий теперь простые строки, а «Эта неделя» показывает топ-5 мышц с кнопкой «Показать все».", "Фигуру тела теперь выбирают только в Настройки › Fitbit Air и здоровье."],
    ar: ["أصبح السجل › الصحة أسهل في القراءة: سطر قصير لكل درس، مجمّع حسب الشهر، مع النبض في السطر عند ربط Fitbit.", "أنواع الدروس صفوف بسيطة، ويعرض هذا الأسبوع أعلى 5 عضلات مع زر عرض الكل.", "يُحدَّد شكل الجسم الآن من الإعدادات › Fitbit Air والصحة فقط."] } },
  { build: 16, items: {
    en: ["Muscle map: new 3D turn style, pick it in Settings › Fitbit & health."],
    he: ["מפת השרירים: סגנון חדש של סיבוב בתלת-ממד, בוחרים אותו בהגדרות › Fitbit ובריאות."],
    uk: ["Карта м'язів: новий стиль з 3D-поворотом, оберіть його в Налаштування › Fitbit і здоров'я."],
    ru: ["Карта мышц: новый стиль с 3D-поворотом, выберите его в Настройки › Fitbit и здоровье."],
    ar: ["خريطة العضلات: نمط جديد بدوران ثلاثي الأبعاد، اختره من الإعدادات › Fitbit والصحة."] } },
  { build: 15, items: {
    en: ["Lesson info shows the plan text once: under the muscle map is only the studio's own description."],
    he: ["פרטי השיעור מציגים את טקסט התוכנית פעם אחת: מתחת למפת השרירים מופיע רק התיאור של הסטודיו."],
    uk: ["«Про заняття» показує текст плану один раз: під картою м'язів лише опис від студії."],
    ru: ["«О занятии» показывает текст плана один раз: под картой мышц только описание от студии."],
    ar: ["تعرض معلومات الحصة نص الخطة مرة واحدة: تحت خريطة العضلات وصف الاستوديو فقط."] } },
  { build: 14, items: {
    en: ["Lesson info shows the muscle map again: Auto-Book now reads the studio's new December plan layout."],
    he: ["פרטי השיעור מציגים שוב את מפת השרירים: Auto-Book קורא עכשיו את מבנה התוכנית החדש של הסטודיו מדצמבר."],
    uk: ["«Про заняття» знову показує карту м'язів: Auto-Book тепер читає новий грудневий формат плану студії."],
    ru: ["«О занятии» снова показывает карту мышц: Auto-Book теперь читает новый декабрьский формат плана студии."],
    ar: ["تعرض معلومات الحصة خريطة العضلات من جديد: يقرأ Auto-Book الآن تنسيق خطة الاستوديو الجديد لشهر ديسمبر."] } },
  { build: 13, items: {
    en: ["Subscription: the plan list shows each lesson's status as plain text again, so Skip is the only button.", "Month: an open lesson you book yourself now has an outlined bar, so it no longer looks booked.", "History: lesson type names are shown in full."],
    he: ["מנוי: רשימת התוכנית מציגה שוב את מצב כל שיעור כטקסט רגיל, כך שדלג הוא הכפתור היחיד.", "חודש: שיעור פתוח שאתם מזמינים בעצמכם מסומן עכשיו בפס עם מסגרת, כך שהוא כבר לא נראה מוזמן.", "היסטוריה: שמות סוגי השיעורים מוצגים במלואם."],
    uk: ["Абонемент: у плані статус кожного заняття знову звичайний текст, тож «Пропустити» — єдина кнопка.", "Місяць: відкрите заняття, яке ви бронюєте самі, тепер має смужку-контур і не виглядає заброньованим.", "Історія: назви типів занять видно повністю."],
    ru: ["Абонемент: в плане статус каждого занятия снова обычный текст, так что «Пропустить» — единственная кнопка.", "Месяц: открытое занятие, которое вы бронируете сами, теперь отмечено полоской-контуром и не выглядит забронированным.", "История: названия типов занятий видны полностью."],
    ar: ["الاشتراك: تعرض قائمة الخطة حالة كل حصة كنص عادي من جديد، فيبقى «تخطٍّ» الزر الوحيد.", "الشهر: الحصة المفتوحة التي تحجزها بنفسك لها الآن شريط بإطار فقط، فلا تبدو محجوزة.", "السجل: تظهر أسماء أنواع الحصص كاملة."] } },
  { build: 12, items: {
    en: ["Lesson cards in My lessons are shorter: time, teacher, cancel deadline and slot, then Participants, Lesson info and ⋯.", "The lesson plan opens from Lesson info. Cancel, Skip and Make weekly are under ⋯."],
    he: ["כרטיסי השיעורים בשיעורים שלי קצרים יותר: שעה, מדריך, מועד ביטול ומשבצת, ואחריהם משתתפים, פרטי השיעור ו-⋯.", "תוכנית השיעור נפתחת מפרטי השיעור. ביטול, דילוג והפיכה לשבועי נמצאים תחת ⋯."],
    uk: ["Картки занять у «Моїх заняттях» коротші: час, тренер, термін скасування і слот, далі Учасники, Про заняття і ⋯.", "План заняття відкривається з «Про заняття». Скасувати, Пропустити і Зробити щотижневим — під ⋯."],
    ru: ["Карточки занятий в «Моих занятиях» короче: время, тренер, срок отмены и слот, затем Участники, О занятии и ⋯.", "План занятия открывается из «О занятии». Отменить, Пропустить и Сделать еженедельным — под ⋯."],
    ar: ["بطاقات الدروس في «دروسي» أقصر: الوقت والمدرب وموعد الإلغاء والموعد الأسبوعي، ثم المشاركون ومعلومات الحصة و⋯.", "تُفتح خطة الحصة من معلومات الحصة. الإلغاء والتخطي وجعلها أسبوعية تحت ⋯."] } },
  { build: 11, items: {
    en: ["Settings finds a new test build within 10 minutes instead of an hour."],
    he: ["ההגדרות מוצאות גרסת ניסיון חדשה תוך 10 דקות במקום שעה."],
    uk: ["Налаштування знаходять нову тестову збірку за 10 хвилин, а не за годину."],
    ru: ["Настройки находят новую тестовую сборку за 10 минут, а не за час."],
    ar: ["تجد الإعدادات نسخة تجريبية جديدة خلال 10 دقائق بدلًا من ساعة."] } },
  { build: 10, items: {
    en: ["Settings › Fitbit Air & health now shows the age you saved, and your fitted max heart rate once there is one."],
    he: ["הגדרות › Fitbit Air ובריאות מציג עכשיו את הגיל ששמרת, ואת הדופק המרבי המותאם שלך כשיש כזה."],
    uk: ["Налаштування › Fitbit Air і здоров'я тепер показує збережений вік і ваш підібраний максимальний пульс, коли він є."],
    ru: ["Настройки › Fitbit Air и здоровье теперь показывает сохранённый возраст и ваш подобранный максимальный пульс, когда он есть."],
    ar: ["تعرض الإعدادات › Fitbit Air والصحة الآن العمر الذي حفظته، وأقصى نبض مُعايَر لك عند توفره."] } },
  { build: 9, items: {
    en: ["The phone now books by itself, at the second registration opens, even with the screen off.", "Your laptop can keep running too: both check whether you're already booked first.", "Finish Settings › Phone setup so Android wakes Auto-Book on time."],
    he: ["הטלפון רושם עכשיו לבד, ברגע שההרשמה נפתחת, גם כשהמסך כבוי.", "המחשב יכול להמשיך לפעול: שניהם בודקים קודם אם כבר נרשמתם.", "השלימו את הגדרות › הגדרת הטלפון כדי שאנדרואיד יעיר את Auto-Book בזמן."],
    uk: ["Телефон тепер записує сам, щойно відкривається запис, навіть з вимкненим екраном.", "Ноутбук може працювати далі: обидва спершу перевіряють, чи ви вже записані.", "Завершіть Налаштування › Налаштування телефона, щоб Android будив Auto-Book вчасно."],
    ru: ["Телефон теперь записывает сам, как только открывается запись, даже с выключенным экраном.", "Ноутбук может работать дальше: оба сначала проверяют, записаны ли вы уже.", "Завершите Настройки › Настройка телефона, чтобы Android будил Auto-Book вовремя."],
    ar: ["يحجز الهاتف الآن بنفسه، لحظة فتح التسجيل، حتى والشاشة مطفأة.", "يمكن للحاسوب أن يستمر أيضًا: كلاهما يتحقق أولًا مما إذا كنت محجوزًا.", "أكمل الإعدادات › إعداد الهاتف ليوقظ أندرويد Auto-Book في الوقت."] } },
  { build: 7, items: {
    en: ["Lessons that are over leave My lessons. The Month view marks them Finished, then shows what History recorded.", "A lesson that has already started can only be added as weekly, not once."],
    he: ["שיעורים שהסתיימו יוצאים מהשיעורים שלי. בתצוגת החודש הם מסומנים כהסתיימו, ואחר כך מוצג מה שנרשם בהיסטוריה.", "שיעור שכבר התחיל אפשר להוסיף רק כשבועי, לא חד-פעמי."],
    uk: ["Завершені заняття зникають із «Моїх занять». У Місяці вони позначені «Завершено», а потім показано, що записала Історія.", "Заняття, яке вже почалося, можна додати лише щотижневим, не разовим."],
    ru: ["Закончившиеся занятия уходят из «Моих занятий». В Месяце они отмечены «Завершено», а потом показано, что записала История.", "Занятие, которое уже началось, можно добавить только еженедельным, не разовым."],
    ar: ["تخرج الدروس المنتهية من «دروسي». يعلّمها عرض الشهر بـ«انتهى»، ثم يعرض ما سجّله السجل.", "الدرس الذي بدأ بالفعل يمكن إضافته أسبوعيًا فقط، لا لمرة واحدة."] } },
  { build: 5, go: "history", items: {
    en: ["History opens on Health: what each lesson worked and your heart rate.", "Stats compares this month with last month. Your monthly story is a card at the top.", "Help in the app: questions and answers, and a form to report a problem.", "A short tour for new members. Replay it in Settings › Help."],
    he: ["ההיסטוריה נפתחת בבריאות: מה כל שיעור עבד והדופק שלך.", "הסטטיסטיקה משווה את החודש לחודש שעבר. הסיפור החודשי שלך הוא כרטיס בראש המסך.", "עזרה בתוך האפליקציה: שאלות ותשובות, וטופס לדיווח על בעיה.", "סיור קצר לחברים חדשים. אפשר להפעיל שוב בהגדרות › עזרה."],
    uk: ["Історія відкривається на «Здоров'ї»: що опрацювало кожне заняття і ваш пульс.", "Статистика порівнює цей місяць із минулим. Ваша історія місяця тепер картка вгорі.", "Допомога в застосунку: питання й відповіді та форма, щоб повідомити про проблему.", "Короткий тур для нових учасників. Повторити: Налаштування › Допомога."],
    ru: ["История открывается на «Здоровье»: что проработало каждое занятие и ваш пульс.", "Статистика сравнивает этот месяц с прошлым. Ваша история месяца теперь карточка сверху.", "Помощь в приложении: вопросы и ответы и форма, чтобы сообщить о проблеме.", "Короткий тур для новых участников. Повторить: Настройки › Помощь."],
    ar: ["يفتح السجل على الصحة: ما الذي عمل عليه كل درس ونبض قلبك.", "تقارن الإحصاءات هذا الشهر بالشهر الماضي. قصتك الشهرية بطاقة في الأعلى.", "مساعدة داخل التطبيق: أسئلة وأجوبة، ونموذج للإبلاغ عن مشكلة.", "جولة قصيرة للأعضاء الجدد. أعدها من الإعدادات › مساعدة."] } },
  { build: 3, items: {
    en: ["Tabs in a new order: My lessons, Subscription, History, Settings.", "One Add lesson button, just above the tabs. Dates in the Add lesson list.", "The lesson sheet shows the number of participants and the studio's own description."],
    he: ["סדר לשוניות חדש: השיעורים שלי, מנוי, היסטוריה, הגדרות.", "כפתור אחד להוספת שיעור, ממש מעל הלשוניות. תאריכים ברשימת הוספת השיעור.", "דף השיעור מציג את מספר המשתתפים ואת התיאור של הסטודיו."],
    uk: ["Новий порядок вкладок: Мої заняття, Абонемент, Історія, Налаштування.", "Одна кнопка «Додати заняття», просто над вкладками. Дати в списку додавання.", "Картка заняття показує кількість учасників і опис від студії."],
    ru: ["Новый порядок вкладок: Мои занятия, Абонемент, История, Настройки.", "Одна кнопка «Добавить занятие», прямо над вкладками. Даты в списке добавления.", "Карточка занятия показывает число участников и описание от студии."],
    ar: ["ترتيب جديد للتبويبات: دروسي، الاشتراك، السجل، الإعدادات.", "زر واحد لإضافة درس، فوق التبويبات مباشرة. التواريخ في قائمة إضافة الدروس.", "تعرض بطاقة الدرس عدد المشاركين ووصف الاستوديو."] } },
  { build: 2, items: {
    en: ["Bigger text that also follows Android's font size.", "Month view with bars and a day list.", "The lesson plan for every lesson open to book."],
    he: ["טקסט גדול יותר שגם עוקב אחרי גודל הגופן של אנדרואיד.", "תצוגת חודש עם פסים ורשימת יום.", "תוכנית השיעור לכל שיעור שפתוח להרשמה."],
    uk: ["Більший текст, що враховує розмір шрифту Android.", "Місяць зі смужками і списком дня.", "План заняття для кожного заняття, відкритого для запису."],
    ru: ["Крупнее текст, учитывающий размер шрифта Android.", "Месяц с полосками и списком дня.", "План занятия для каждого занятия, открытого для записи."],
    ar: ["نص أكبر يتبع أيضًا حجم خط أندرويد.", "عرض الشهر بأشرطة وقائمة لليوم.", "خطة الدرس لكل درس مفتوح للحجز."] } },
  { build: 1, items: null }   // first phone build: the whatsNewStage1 text
];
function newsItems(e) { return e.items ? (e.items[LANG] || e.items.en) : t("whatsNewStage1").split("\n").map(x => x.replace(/^•\s*/, "")).filter(Boolean); }

function openWhatsNew(sinceBuild) {
  const mine = (S.app && S.app.build) || 0;
  const list = WHATS_NEW.filter(e => sinceBuild == null ? true : e.build > sinceBuild && (!mine || e.build <= mine));
  if (!list.length) return null;
  const u = S.update;
  const go = sinceBuild != null ? (list.find(e => e.go) || {}).go : null;
  const el = h(`<div><div class="sh-t"><b>${esc(t("whatsNew"))}</b></div>
    ${sinceBuild != null ? `<div class="sh-sub">${esc(t("wn_updated", { n: mine }))}</div>` : ""}
    ${list.map(e => `${sinceBuild == null || list.length > 1 ? `<div class="sect">${esc(t("buildN", { n: e.build }))}</div>` : ""}<ul class="wn-list">${newsItems(e).map(x => `<li>${esc(x)}</li>`).join("")}</ul>`).join("")}
    ${sinceBuild == null && u && u.notes && u.build > mine ? `<div class="sect">${esc(t("latestBuild", { n: u.build }))}</div><div class="note" style="white-space:pre-line">${esc(u.notes)}</div>` : ""}
    ${sinceBuild != null ? `<div class="wn-btns"><button class="btn big soft" data-a="ok">${esc(t("wn_gotIt"))}</button>${go ? `<button class="btn big primary" data-a="show">${esc(t("wn_show"))}</button>` : ""}</div>` : ""}</div>`);
  const sh = openSheet(el);
  on(el, "[data-a]", "click", (e, b) => { sh.close(); if (b.dataset.a === "show" && go) { if (go === "help") openHelp("faq"); else showTab(go); } });
  return sh;
}
// After an update: show what's new once. A fresh install starts at its own build.
function maybeWhatsNew() {
  const mine = (S.app && S.app.build) || 0;
  if (!mine) return;
  const seen = ls.get("seenBuild", 0);
  ls.set("seenBuild", Math.max(seen, mine));
  if (seen && seen < mine) openWhatsNew(seen);
}

// ---------------------------------------------------------------------------- first-run cards
// Card 1 of 3 before the sign-in screen (card 2) and phone setup (card 3).
function onbDots(i) { return `<div class="onb-dots" aria-label="${esc(t("onb_step", { i: i + 1, n: 3 }))}">${[0, 1, 2].map(k => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>`; }
function renderIntro() {
  S.screen = "intro";
  const app = $("#app"); app.innerHTML = "";
  const el = h(`<div class="screen anim-lift">
    <div class="onb-skip"><button class="btn soft small" data-a="skip">${esc(t("onb_skip"))}</button></div>
    <div class="welcome">${logo("xl")}<h1>${esc(t("onb1_t"))}</h1>
      <p style="font-size:calc(16px * var(--fs));color:var(--text2)">${esc(t("onb1_b"))}</p>
      <ul class="onb-points"><li>${esc(t("onb1_p1"))}</li><li>${esc(t("onb1_p2"))}</li><li>${esc(t("onb1_p3"))}</li></ul></div>
    <div class="foot">${onbDots(0)}<button class="btn big primary" data-a="next">${esc(t("next"))}</button></div></div>`);
  app.appendChild(el);
  on(el, "[data-a]", "click", () => { ls.set("introSeen", Date.now()); renderWelcome(); });
}

// ---------------------------------------------------------------------------- spotlight tour
const TOUR = [
  { sel: "#fab", t: "tour1_t", b: "tour1_b" },
  { sel: ".tabpage:not([hidden]) .seg", t: "tour2_t", b: "tour2_b" },
  { sel: "nav.bar", t: "tour3_t", b: "tour3_b" }
];
function startTour() {
  if (S.screen !== "main") return;
  if (S.tab !== "lessons") showTab("lessons");
  let i = 0, closed = false;
  const el = h(`<div class="tour" role="dialog" aria-modal="true"><div class="tour-hole"></div><div class="tour-tip"></div></div>`);
  document.body.appendChild(el);
  const layer = { kind: "tour", el, close() { if (closed) return; closed = true; const k = stack.indexOf(layer); if (k >= 0) stack.splice(k, 1); syncBack(); el.remove(); ls.set("tourDone", Date.now()); } };
  stack.push(layer); syncBack();
  const show = () => {
    const step = TOUR[i];
    const target = document.querySelector(step.sel);
    if (!target) { if (++i < TOUR.length) show(); else layer.close(); return; }
    const r = target.getBoundingClientRect(), pad = 6, hole = $(".tour-hole", el), tip = $(".tour-tip", el);
    Object.assign(hole.style, { top: (r.top - pad) + "px", left: (r.left - pad) + "px", width: (r.width + pad * 2) + "px", height: (r.height + pad * 2) + "px" });
    tip.innerHTML = `<div class="lbl">${esc(t(step.t))}</div><div class="why" style="margin:4px 0 12px">${esc(t(step.b))}</div>
      <div class="tour-row"><span class="muted small">${esc(t("onb_step", { i: i + 1, n: TOUR.length }))}</span><span class="grow"></span>
      ${i < TOUR.length - 1 ? `<button class="btn soft small" data-a="skip">${esc(t("onb_skip"))}</button>` : ""}
      <button class="btn primary small" data-a="next">${esc(t(i === TOUR.length - 1 ? "done" : "next"))}</button></div>`;
    tip.style.top = tip.style.bottom = "";
    if (r.top < window.innerHeight / 2) tip.style.top = (r.bottom + pad + 14) + "px";
    else tip.style.bottom = (window.innerHeight - r.top + pad + 14) + "px";
    tip.classList.remove("anim-lift"); void tip.offsetWidth; tip.classList.add("anim-lift");
  };
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]"); if (!b) return;
    if (b.dataset.a === "skip" || ++i >= TOUR.length) layer.close(); else show();
  });
  show();
}
// Called when the main screens are up: the tour once on a new phone, otherwise What's new.
function afterMainStart() {
  // Phones set up before the tour existed (build 4 and earlier) get What's new, not the tour.
  if (!ls.get("tourDone", 0) && !ls.get("introSeen", 0) && ls.get("setupDone", 0) && !ls.get("seenBuild", 0)) {
    ls.set("tourDone", Date.now()); ls.set("seenBuild", 3);
  }
  if (!ls.get("tourDone", 0)) {
    const mine = (S.app && S.app.build) || 0;
    if (mine) ls.set("seenBuild", Math.max(ls.get("seenBuild", 0), mine));
    setTimeout(() => { if (!document.querySelector(".sheet, .push, .tour")) startTour(); }, 900);
    return;
  }
  setTimeout(() => { if (!document.querySelector(".sheet, .push, .tour")) maybeWhatsNew(); }, 700);
}

// ---------------------------------------------------------------------------- Help
const FAQ = {
  en: [
    ["Does the phone book my lessons?", "Yes. At the second registration opens, Auto-Book books your weekly and one-off lessons, even with the screen off. Keep Auto-book on, and finish Settings › Phone setup so Android lets it wake up on time."],
    ["Will the phone and the laptop book the same lesson twice?", "No. Both check whether you're already booked before they try."],
    ["Why does Android ask about notifications, alarms and battery?", "So Auto-Book can wake up the moment registration opens, even with the screen off, and tell you what happened. Settings › Phone setup shows what's still missing."],
    ["Why was I signed out?", "BoostApp ends a sign-in after a long break, or when the app's data is cleared. Sign in again from Settings; your lessons and settings stay."],
    ["Where is my data kept?", "On this phone only. Auto-Book talks to BoostApp with your own account and has no server of its own."],
    ["What is the lesson plan?", "The description your studio posts with every lesson that's open to book. If it carries another day's date, the app says so, because studios sometimes post a plan days ahead."],
    ["How do I move my lessons from the extension?", "In the extension's settings, use \"Move to the phone app\" to save one file with your lessons, history and saved plans. Send it to the phone, then open Settings › Import here and pick the file. An older backup file works too, with lessons and settings only."],
    ["How do I connect Fitbit Air?", "Settings › Fitbit Air & health. You need your own Google Cloud client ID; the screen shows the address to add to it."],
    ["How do I update the app?", "The app checks for new test builds and shows Install in Settings. Android asks you to confirm the update."],
    ["How do I report a problem?", "Settings › Help › Report a problem. Diagnostic info is included unless you turn it off, and you can read it before you send."]
  ],
  he: [
    ["האם הטלפון רושם אותי לשיעורים?", "כן. ברגע שההרשמה נפתחת, Auto-Book רושם אתכם לשיעורים השבועיים והחד-פעמיים, גם כשהמסך כבוי. השאירו את הרישום האוטומטי פעיל, והשלימו את הגדרות › הגדרת הטלפון כדי שאנדרואיד יאפשר לו להתעורר בזמן."],
    ["האם הטלפון והמחשב ירשמו לאותו שיעור פעמיים?", "לא. שניהם בודקים אם כבר נרשמתם לפני שהם מנסים."],
    ["למה אנדרואיד מבקש הרשאות להתראות, שעונים מעוררים וסוללה?", "כדי ש-Auto-Book יתעורר ברגע שההרשמה נפתחת, גם כשהמסך כבוי, ויספר לכם מה קרה. בהגדרות › הגדרת הטלפון רואים מה עוד חסר."],
    ["למה נותקתי מהחשבון?", "BoostApp מנתקת אחרי הפסקה ארוכה, או כשנתוני האפליקציה נמחקים. התחברו שוב מההגדרות; השיעורים וההגדרות נשמרים."],
    ["איפה נשמרים הנתונים שלי?", "רק בטלפון הזה. Auto-Book מדבר עם BoostApp דרך החשבון שלכם ואין לו שרת משלו."],
    ["מה זו תוכנית השיעור?", "התיאור שהסטודיו מפרסם עם כל שיעור שפתוח להרשמה. אם מופיע בו תאריך של יום אחר, האפליקציה מציינת זאת, כי סטודיו מפרסם לפעמים תוכנית כמה ימים מראש."],
    ["איך מעבירים את השיעורים מהתוסף?", "בהגדרות התוסף, השתמשו ב\"מעבר לאפליקציה בטלפון\" כדי לשמור קובץ אחד עם השיעורים, ההיסטוריה והתוכניות השמורות. שלחו אותו לטלפון, ואז כאן פתחו הגדרות › ייבוא ובחרו את הקובץ. גם קובץ גיבוי ישן עובד, עם שיעורים והגדרות בלבד."],
    ["איך מחברים Fitbit Air?", "הגדרות › Fitbit Air ובריאות. צריך מזהה לקוח משלכם ב-Google Cloud; המסך מראה את הכתובת שיש להוסיף לו."],
    ["איך מעדכנים את האפליקציה?", "האפליקציה בודקת אם יש גרסת בדיקה חדשה ומציגה \"התקנה\" בהגדרות. אנדרואיד יבקש לאשר את העדכון."],
    ["איך מדווחים על בעיה?", "הגדרות › עזרה › דיווח על בעיה. מידע אבחוני מצורף אלא אם מכבים אותו, ואפשר לקרוא אותו לפני השליחה."]
  ],
  uk: [
    ["Телефон записує мене на заняття?", "Так. Щойно відкривається запис, Auto-Book записує вас на щотижневі й разові заняття, навіть з вимкненим екраном. Тримайте автозапис увімкненим і завершіть Налаштування › Налаштування телефона, щоб Android дозволив прокидатися вчасно."],
    ["Чи не запишуть телефон і ноутбук на те саме заняття двічі?", "Ні. Обидва перевіряють, чи ви вже записані, перш ніж пробувати."],
    ["Чому Android питає про сповіщення, будильники й батарею?", "Щоб Auto-Book прокидався саме тоді, коли відкривається запис, навіть з вимкненим екраном, і повідомляв, що сталося. Налаштування › Налаштування телефона показує, чого ще бракує."],
    ["Чому мене вийшло з акаунта?", "BoostApp завершує вхід після довгої перерви або коли дані застосунку очищено. Увійдіть знову в Налаштуваннях; заняття й налаштування залишаться."],
    ["Де зберігаються мої дані?", "Лише на цьому телефоні. Auto-Book працює з BoostApp через ваш акаунт і не має власного сервера."],
    ["Що таке план заняття?", "Опис, який студія публікує з кожним заняттям, відкритим для запису. Якщо в ньому дата іншого дня, застосунок про це скаже: студії іноді публікують план на кілька днів наперед."],
    ["Як перенести заняття з розширення?", "У налаштуваннях розширення скористайтеся «Перенесення в застосунок на телефоні», щоб зберегти один файл із заняттями, історією й планами. Надішліть його на телефон і відкрийте тут Налаштування › Імпорт. Старий файл резервної копії теж підійде, але лише із заняттями й налаштуваннями."],
    ["Як підключити Fitbit Air?", "Налаштування › Fitbit Air і здоров'я. Потрібен власний client ID у Google Cloud; екран покаже адресу, яку туди треба додати."],
    ["Як оновити застосунок?", "Застосунок перевіряє нові тестові збірки й показує «Встановити» в Налаштуваннях. Android попросить підтвердити оновлення."],
    ["Як повідомити про проблему?", "Налаштування › Допомога › Повідомити про проблему. Діагностика додається, якщо ви її не вимкнете, і її можна прочитати перед надсиланням."]
  ],
  ru: [
    ["Телефон записывает меня на занятия?", "Да. Как только открывается запись, Auto-Book записывает вас на еженедельные и разовые занятия, даже с выключенным экраном. Держите автозапись включённой и завершите Настройки › Настройка телефона, чтобы Android разрешил просыпаться вовремя."],
    ["Не запишут ли телефон и ноутбук на одно занятие дважды?", "Нет. Оба проверяют, записаны ли вы уже, прежде чем пробовать."],
    ["Почему Android спрашивает про уведомления, будильники и батарею?", "Чтобы Auto-Book просыпался ровно в момент открытия записи, даже с выключенным экраном, и сообщал, что произошло. Настройки › Настройка телефона показывает, чего ещё не хватает."],
    ["Почему я вышел из аккаунта?", "BoostApp завершает вход после долгого перерыва или когда данные приложения очищены. Войдите снова в Настройках; занятия и настройки сохранятся."],
    ["Где хранятся мои данные?", "Только на этом телефоне. Auto-Book работает с BoostApp через ваш аккаунт и не имеет своего сервера."],
    ["Что такое план занятия?", "Описание, которое студия публикует с каждым занятием, открытым для записи. Если в нём дата другого дня, приложение об этом скажет: студии иногда публикуют план на несколько дней вперёд."],
    ["Как перенести занятия из расширения?", "В настройках расширения используйте «Перенос в приложение на телефоне», чтобы сохранить один файл с занятиями, историей и планами. Отправьте его на телефон и откройте здесь Настройки › Импорт. Старый файл резервной копии тоже подойдёт, но только с занятиями и настройками."],
    ["Как подключить Fitbit Air?", "Настройки › Fitbit Air и здоровье. Нужен свой client ID в Google Cloud; экран покажет адрес, который туда нужно добавить."],
    ["Как обновить приложение?", "Приложение проверяет новые тестовые сборки и показывает «Установить» в Настройках. Android попросит подтвердить обновление."],
    ["Как сообщить о проблеме?", "Настройки › Помощь › Сообщить о проблеме. Диагностика прикладывается, если вы её не выключите, и её можно прочитать перед отправкой."]
  ],
  ar: [
    ["هل يحجز الهاتف دروسي؟", "نعم. لحظة فتح التسجيل يحجز Auto-Book دروسك الأسبوعية ولمرة واحدة، حتى والشاشة مطفأة. أبقِ الحجز التلقائي مفعّلًا، وأكمل الإعدادات › إعداد الهاتف ليسمح أندرويد له بالاستيقاظ في الوقت."],
    ["هل سيحجز الهاتف والحاسوب الدرس نفسه مرتين؟", "لا. كلاهما يتحقق مما إذا كنت محجوزًا قبل المحاولة."],
    ["لماذا يطلب أندرويد أذونات الإشعارات والمنبهات والبطارية؟", "لكي يستيقظ Auto-Book لحظة فتح التسجيل، حتى والشاشة مطفأة، ويخبرك بما حدث. تعرض الإعدادات › إعداد الهاتف ما تبقى."],
    ["لماذا خرجت من حسابي؟", "ينهي BoostApp تسجيل الدخول بعد انقطاع طويل أو عند مسح بيانات التطبيق. سجّل الدخول مجددًا من الإعدادات؛ تبقى دروسك وإعداداتك."],
    ["أين تُحفظ بياناتي؟", "على هذا الهاتف فقط. يتواصل Auto-Book مع BoostApp بحسابك وليس له خادم خاص."],
    ["ما خطة الدرس؟", "الوصف الذي ينشره الاستوديو مع كل درس مفتوح للحجز. إذا حمل تاريخ يوم آخر، ينبهك التطبيق، لأن الاستوديو ينشر الخطة أحيانًا قبل أيام."],
    ["كيف أنقل دروسي من الإضافة؟", "في إعدادات الإضافة، استخدم «الانتقال إلى تطبيق الهاتف» لحفظ ملف واحد فيه دروسك وسجلك وخططك المحفوظة. أرسله إلى الهاتف، ثم افتح هنا الإعدادات › استيراد واختر الملف. يعمل ملف النسخة الاحتياطية القديم أيضًا، بالدروس والإعدادات فقط."],
    ["كيف أوصل Fitbit Air؟", "الإعدادات › Fitbit Air والصحة. تحتاج معرّف عميل خاصًا بك في Google Cloud؛ تعرض الشاشة العنوان الذي تضيفه إليه."],
    ["كيف أحدّث التطبيق؟", "يتحقق التطبيق من النسخ التجريبية الجديدة ويعرض «تثبيت» في الإعدادات. يطلب أندرويد تأكيد التحديث."],
    ["كيف أبلغ عن مشكلة؟", "الإعدادات › مساعدة › الإبلاغ عن مشكلة. تُرفق معلومات التشخيص ما لم توقفها، ويمكنك قراءتها قبل الإرسال."]
  ]
};
const WEB3FORMS_KEY = "724b4878-3555-4ed7-b9cc-4f4f9fc4147a";   // public form key, same as the site's feedback form

function diagText(d) {
  const a = S.app || {};
  const L = [`Auto-Book for Android, test build ${a.build || "?"} (${a.version || "?"})`, `Android ${a.android || "?"} · ${a.device || "?"} · ${LANG}`];
  if (d) {
    L.push(`Studio ${d.studio || "?"} · ${d.signedIn ? "signed in" : "signed out"} · auto-book ${d.autoBook ? "on" : "off"}`);
    L.push(`${d.weekly} weekly, ${d.oneOff} one-off · ${d.booked} booked`);
    if (d.lastSync) L.push(`Last check ${new Date(d.lastSync.at).toLocaleString("en-GB")} (${d.lastSync.reason}): ${["home", "schedule"].map(k => k + " " + (d.lastSync[k] === true || (d.lastSync[k] && typeof d.lastSync[k] === "object") ? "ok" : String(d.lastSync[k] || "?"))).join(", ")}`);
    if (d.log && d.log.length) L.push("", "Recent log:", ...d.log);
  }
  return L.join("\n");
}

function openHelp(view) {
  let cur = view || "faq", q = "", diagOn = true, peek = false, sending = false, sent = false, diag = null, draft = "", mail = "";
  send({ cmd: "diagInfo" }).then(d => { diag = d; if (peek) draw(); }).catch(() => {});
  let host;
  const faqHtml = () => {
    const list = (FAQ[LANG] || FAQ.en).filter(([qq, a]) => !q || (qq + " " + a).toLowerCase().includes(q.toLowerCase()));
    return `<input class="inp" id="faqQ" type="search" placeholder="${esc(t("faq_search"))}" value="${esc(q)}" aria-label="${esc(t("faq_search"))}">
      <div class="list faq">${list.map(([qq, a]) => `<details><summary>${esc(qq)}</summary><p>${esc(a)}</p></details>`).join("") || `<p class="muted" style="padding:12px 0">${esc(t("faq_none"))}</p>`}</div>`;
  };
  const formHtml = () => sent ? `<div class="box2" style="text-align:center;padding:26px 14px"><div class="ok-tick" style="justify-content:center;font-size:calc(28px * var(--fs))">${ICON.check}</div>
      <div class="lbl" style="margin:8px 0 4px">${esc(t("rp_sentT"))}</div><div class="why">${esc(t(mail ? "rp_sentMail" : "rp_sentB"))}</div>
      <button class="btn soft" style="margin-top:14px" data-a="again">${esc(t("rp_again"))}</button></div>` :
    `<div class="box2 rp">
      <label class="lbl" for="rpWhat">${esc(t("rp_what"))}</label>
      <textarea class="inp" id="rpWhat" rows="5" placeholder="${esc(t("rp_whatPh"))}">${esc(draft)}</textarea>
      <button class="rp-row" data-a="diag" role="switch" aria-checked="${diagOn}"><span class="grow"><span class="lbl">${esc(t("rp_diag"))}</span><span class="why">${esc(t("rp_diagWhy"))}</span></span><span class="switch ${diagOn ? "on" : ""}"><span class="track"></span></span></button>
      ${diagOn ? `<button class="linkbtn" data-a="peek">${esc(t(peek ? "rp_hide" : "rp_see"))}</button>` : ""}
      ${diagOn && peek ? `<pre class="diag">${esc(diagText(diag))}</pre>` : ""}
      <label class="lbl" for="rpMail">${esc(t("rp_mail"))} <span class="muted">${esc(t("optional"))}</span></label>
      <input class="inp" id="rpMail" type="email" inputmode="email" autocomplete="email" value="${esc(mail)}" placeholder="name@example.com">
      <div class="rp-err muted small" id="rpErr" role="status"></div>
      <button class="btn big primary" data-a="send" ${sending ? "disabled" : ""}>${esc(t(sending ? "rp_sending" : "rp_send"))}</button></div>`;
  const keep = () => { const w = $("#rpWhat", host), m = $("#rpMail", host); if (w) draft = w.value; if (m) mail = m.value.trim(); };
  const draw = () => {
    if (!host) return;
    keep();
    host.innerHTML = `<div class="seg hx-seg" role="tablist"><button role="tab" data-v="faq" class="${cur === "faq" ? "on" : ""}">${esc(t("faq_tab"))}</button><button role="tab" data-v="form" class="${cur === "form" ? "on" : ""}">${esc(t("feedback"))}</button></div>
      ${cur === "faq" ? faqHtml() : formHtml()}
      ${cur === "faq" ? `<button class="li-btn" data-a="tour">${esc(t("tour_replay"))}</button>` : ""}`;
    const qi = $("#faqQ", host);
    if (qi) qi.addEventListener("input", () => { q = qi.value; const pos = qi.selectionStart; draw(); const n = $("#faqQ", host); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} });
  };
  const layer = openPush(t("help"), t("tab_settings"), (el) => {
    host = el;
    el.addEventListener("click", async (e) => {
      const v = e.target.closest("[data-v]"); if (v) { keep(); cur = v.dataset.v; draw(); return; }
      const b = e.target.closest("[data-a]"); if (!b) return;
      const a = b.dataset.a;
      if (a === "diag") { diagOn = !diagOn; draw(); }
      else if (a === "peek") { peek = !peek; draw(); }
      else if (a === "again") { sent = false; draft = ""; draw(); }
      else if (a === "tour") { layer.close(); showTab("lessons"); setTimeout(startTour, reduced() ? 50 : 350); }
      else if (a === "send") {
        keep();
        const err = $("#rpErr", host);
        if (!draft.trim()) { err.textContent = t("rp_empty"); $("#rpWhat", host).focus(); return; }
        sending = true; draw();
        if (diagOn && !diag) { try { diag = await send({ cmd: "diagInfo" }); } catch (x) {} }
        try {
          const r = await fetch("https://api.web3forms.com/submit", {
            method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
            body: JSON.stringify({
              access_key: WEB3FORMS_KEY,
              subject: `Auto-Book Android report (test build ${(S.app && S.app.build) || "?"})`,
              from_name: "Auto-Book for Android",
              email: mail || undefined,
              message: draft.trim(),
              diagnostic: diagOn ? diagText(diag) : "not included",
              app_language: LANG
            })
          });
          const data = await r.json().catch(() => ({}));
          if (!data.success) throw new Error("not sent");
          sending = false; sent = true; draft = ""; draw();
        } catch (x) {
          sending = false; draw();
          const e2 = $("#rpErr", host); if (e2) e2.textContent = t("rp_fail");
        }
      }
    });
    draw();
  });
  return layer;
}
