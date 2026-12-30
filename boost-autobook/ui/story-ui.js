/*
 * Auto-Book: the training story on the screens (signed 23 Dec 2026). GPL-3.0-or-later.
 *
 * Which pages a story has is decided in ../story.js (AbStory) from the period's
 * own numbers. Here: the words in five languages, the drawings (an athlete and
 * equipment made of circles, thick lines and flat colour), the full-screen
 * player, the period buttons and tiles in History › Stats, and the coral
 * balloon on My lessons in the first week of a month.
 */
/* global S, LANG, LOCALE, t, esc, $, h, send, toast, stack, syncBack, reduced, K, ls, todayStr, studioParts, showTab, pages, renderTab,
   renderCurrentTab, loadHistory, setHView, typeName, monthName, shortName, weightHtml, repsHtml, kbName, KB_HEX, fmtW, ltr, rp, WX, renderWorkouts */
"use strict";

// ---------------------------------------------------------------- words
// {lessons}, {days}, {weeks} are counted phrases (each language's own plurals).
// Exercise names stay as the coach wrote them, in their own direction.
const STY_I18N = {
  en: {
    lessons: { one: "1 lesson", other: "{n} lessons" }, days: { one: "1 day", other: "{n} days" }, weeks: { one: "1 week", other: "{n} weeks" },
    d30: "Last 30 days", d90: "Last 90 days", your: "Your {m} story", yourD30: "Your last 30 days", yourD90: "Your last 90 days",
    ready: "Your {m} story is ready", play: "Play", close: "Close", prev: "Previous page", next: "Next page", pause: "Pause", resume: "Continue", kept: "It stays in History › Stats.",
    openM: "Your {m}", openLift: "{lessons}, and a new best: {ex} {by} kg.", openBell: "{lessons}, and a heavier kettlebell: {kg} kg.", openPlain: "{lessons}. Here is how it went.",
    more: "{d} more than in the period before.", less: "{d} fewer than in the period before.", same: "The same as in the period before.", streak: "{weeks} in a row with at least one lesson.",
    quietT: "A quieter time", quietGap: "{lessons}. You came back after {days} off, and that is the hard part.", quiet: "{lessons}, and every one of them counts.",
    peak: "Busiest month: {m}", monthsT: "Month by month", monthsS: "{lessons} since {date}.",
    liftT: "{ex}: {by} kg", liftClean: "From {from} to {to} kg, every rep done.", lift: "From {from} to {to} kg.", since: "Counted since {date}, when your weights log begins.",
    easierT: "Heavier, and it feels easier", easier: "Your average effort went from {from} to {to} out of 10 while the weights went up.",
    bellT: "Hello, {c} kettlebell", bellT0: "A heavier kettlebell", bell: "{ex}: from {from} to {to} kg.",
    trendT: "{ex} fought back", trend: "Some reps were missed. Your rounds still went from {from} to {to}.",
    beatenT: "{ex}: second round to you", beaten: "Reps were missed at {kg} kg. On {date} you did them all.",
    backT: "{ex} was tough", back: "Some reps were missed. {days} later you were back in class.",
    steadyT: "{ex} stayed at {kg} kg", steady: "Every rep done, {n} logs in a row. That is what the next step is built on.",
    swapT: "{ex} was too heavy that day", swap: "You did {sub} instead. Adjusting is part of training.",
    repsT: "{ex}: more reps", reps: "From {from} to {to}.",
    heartT: "A calmer heart", heart: "Average heart rate in {cls} went from {from} to {to}.",
    toughT: "The hardest lesson", toughHr: "Heart rate up to {max}.", toughEff: "Effort {e} of 10.", toughBack: "{days} later you were back.",
    legs: "Legs worked the most", arms: "Arms and shoulders worked the most", torso: "Chest and back worked the most", core: "Core worked the most",
    muscles: "In {n} of the {of} lessons with a plan.", lLegs: "Legs got the least.", lArms: "Arms and shoulders got the least.", lTorso: "Chest and back got the least.", lCore: "Core got the least.",
    nextT: "Next up: {cls}", next: "{date} at {time}.", nextLight: "It is a light week in the plan. You earned it.", endT: "On to the next one", end: "Every lesson from here goes into your next story.",
    logStarts: "Your weights log begins on {date}, so later stories know what you lifted.",
    seeLift: "See this exercise", seeHealth: "See it in Health", seeMap: "Open the muscle map", seeStats: "See the months", save: "Save as a picture", saved: "Picture saved", period: "Period",
    tLessons: "Lessons", tStreak: "Weeks in a row", tStreakS: "At the end of the period", tGain: "Biggest gain", tBefore: "Period before: {n}", tFav: "Favourite class", kg: "kg"
  },
  he: {
    lessons: { one: "שיעור אחד", two: "שני שיעורים", other: "{n} שיעורים" }, days: { one: "יום אחד", two: "יומיים", other: "{n} ימים" }, weeks: { one: "שבוע אחד", two: "שבועיים", other: "{n} שבועות" },
    d30: "30 הימים האחרונים", d90: "90 הימים האחרונים", your: "הסיפור שלכם: {m}", yourD30: "30 הימים האחרונים שלכם", yourD90: "90 הימים האחרונים שלכם",
    ready: "הסיפור של {m} מוכן", play: "הפעלה", close: "סגירה", prev: "העמוד הקודם", next: "העמוד הבא", pause: "השהיה", resume: "המשך", kept: "הסיפור נשאר בהיסטוריה › סטטיסטיקה.",
    openM: "ה{m} שלכם", openLift: "{lessons}, ושיא חדש: {ex} {by} ק\"ג.", openBell: "{lessons}, וקטלבל כבד יותר: {kg} ק\"ג.", openPlain: "{lessons}. ככה זה נראה.",
    more: "{d} יותר מהתקופה הקודמת.", less: "{d} פחות מהתקופה הקודמת.", same: "בדיוק כמו בתקופה הקודמת.", streak: "{weeks} ברצף עם שיעור אחד לפחות.",
    quietT: "תקופה רגועה יותר", quietGap: "{lessons}. חזרתם אחרי הפסקה של {days}, וזה החלק הקשה.", quiet: "{lessons}, וכל אחד מהם נחשב.",
    peak: "החודש העמוס ביותר: {m}", monthsT: "חודש אחרי חודש", monthsS: "{lessons} מאז {date}.",
    liftT: "{ex}: {by} ק\"ג", liftClean: "מ-{from} ל-{to} ק\"ג, כל החזרות בוצעו.", lift: "מ-{from} ל-{to} ק\"ג.", since: "נספר מ-{date}, אז מתחיל יומן המשקלים שלכם.",
    easierT: "כבד יותר, ומרגיש קל יותר", easier: "המאמץ הממוצע ירד מ-{from} ל-{to} מתוך 10, והמשקלים עלו.",
    bellT: "שלום, קטלבל {c}", bellT0: "קטלבל כבד יותר", bell: "{ex}: מ-{from} ל-{to} ק\"ג.",
    trendT: "{ex} לא ויתר בקלות", trend: "חלק מהחזרות לא הושלמו. ובכל זאת הסבבים עלו מ-{from} ל-{to}.",
    beatenT: "{ex}: הסיבוב השני שלכם", beaten: "ב-{kg} ק\"ג חסרו חזרות. ב-{date} עשיתם את כולן.",
    backT: "{ex} היה קשה", back: "חלק מהחזרות לא הושלמו. אחרי {days} כבר חזרתם לשיעור.",
    steadyT: "{ex} נשאר על {kg} ק\"ג", steady: "כל החזרות בוצעו, {n} רישומים ברצף. על זה נבנה הצעד הבא.",
    swapT: "{ex} היה כבד מדי באותו יום", swap: "במקום זה עשיתם {sub}. גם התאמה היא חלק מהאימון.",
    repsT: "{ex}: יותר חזרות", reps: "מ-{from} ל-{to}.",
    heartT: "דופק רגוע יותר", heart: "הדופק הממוצע ב-{cls} ירד מ-{from} ל-{to}.",
    toughT: "השיעור הכי קשה", toughHr: "דופק עד {max}.", toughEff: "מאמץ {e} מתוך 10.", toughBack: "אחרי {days} כבר חזרתם.",
    legs: "הרגליים עבדו הכי הרבה", arms: "הידיים והכתפיים עבדו הכי הרבה", torso: "החזה והגב עבדו הכי הרבה", core: "הבטן עבדה הכי הרבה",
    muscles: "ב-{n} מתוך {of} שיעורים עם תוכנית.", lLegs: "הרגליים עבדו הכי מעט.", lArms: "הידיים והכתפיים עבדו הכי מעט.", lTorso: "החזה והגב עבדו הכי מעט.", lCore: "הבטן עבדה הכי מעט.",
    nextT: "השיעור הבא: {cls}", next: "{date} בשעה {time}.", nextLight: "בתוכנית זה שבוע קל. מגיע לכם.", endT: "ממשיכים הלאה", end: "כל שיעור מעכשיו נכנס לסיפור הבא.",
    logStarts: "יומן המשקלים שלכם מתחיל ב-{date}, כך שהסיפורים הבאים כבר יידעו מה הרמתם.",
    seeLift: "לתרגיל הזה", seeHealth: "לצפייה בבריאות", seeMap: "למפת השרירים", seeStats: "לצפייה בחודשים", save: "שמירה כתמונה", saved: "התמונה נשמרה", period: "תקופה",
    tLessons: "שיעורים", tStreak: "שבועות ברצף", tStreakS: "בסוף התקופה", tGain: "השיפור הגדול", tBefore: "בתקופה הקודמת: {n}", tFav: "השיעור האהוב", kg: "ק\"ג"
  },
  ru: {
    lessons: { one: "{n} занятие", few: "{n} занятия", other: "{n} занятий" }, days: { one: "{n} день", few: "{n} дня", other: "{n} дней" }, weeks: { one: "{n} неделя", few: "{n} недели", other: "{n} недель" },
    d30: "30 дней", d90: "90 дней", your: "Ваша история: {m}", yourD30: "Ваши последние 30 дней", yourD90: "Ваши последние 90 дней",
    ready: "Ваша история готова: {m}", play: "Смотреть", close: "Закрыть", prev: "Предыдущая страница", next: "Следующая страница", pause: "Пауза", resume: "Продолжить", kept: "История остаётся в разделе «История › Статистика».",
    openM: "Ваш {m}", openLift: "{lessons} и новый рекорд: {ex} {by} кг.", openBell: "{lessons} и гиря тяжелее: {kg} кг.", openPlain: "{lessons}. Вот как это было.",
    more: "На {d} больше, чем за прошлый период.", less: "На {d} меньше, чем за прошлый период.", same: "Столько же, сколько за прошлый период.", streak: "Подряд хотя бы с одним занятием: {weeks}.",
    quietT: "Время поспокойнее", quietGap: "{lessons}. Перерыв: {days}, и вы вернулись. Это и есть самое трудное.", quiet: "{lessons}, и каждое в счёт.",
    peak: "Самый активный месяц: {m}", monthsT: "Месяц за месяцем", monthsS: "{lessons} с {date}.",
    liftT: "{ex}: {by} кг", liftClean: "С {from} до {to} кг, все повторения сделаны.", lift: "С {from} до {to} кг.", since: "Считаем с {date}, когда начинается ваш журнал весов.",
    easierT: "Тяжелее, а ощущается легче", easier: "Средняя нагрузка по ощущениям: с {from} до {to} из 10, а веса выросли.",
    bellT: "Привет, {c} гиря", bellT0: "Гиря тяжелее", bell: "{ex}: с {from} до {to} кг.",
    trendT: "{ex}: было непросто", trend: "Часть повторений не вышла. И всё же раунды выросли с {from} до {to}.",
    beatenT: "{ex}: второй раунд за вами", beaten: "На {kg} кг не хватило повторений. {date} вы сделали все.",
    backT: "{ex}: было тяжело", back: "Часть повторений не вышла. Уже через {days} вы снова были на занятии.",
    steadyT: "{ex}: стабильно {kg} кг", steady: "Все повторения сделаны, записей подряд: {n}. На этом и строится следующий шаг.",
    swapT: "{ex}: в тот день слишком тяжело", swap: "Вместо этого вы сделали {sub}. Подстраиваться тоже часть тренировки.",
    repsT: "{ex}: больше повторений", reps: "С {from} до {to}.",
    heartT: "Пульс спокойнее", heart: "Средний пульс на {cls}: с {from} до {to}.",
    toughT: "Самое трудное занятие", toughHr: "Пульс до {max}.", toughEff: "Нагрузка {e} из 10.", toughBack: "Уже через {days} вы вернулись.",
    legs: "Больше всего работали ноги", arms: "Больше всего работали руки и плечи", torso: "Больше всего работали грудь и спина", core: "Больше всего работал пресс",
    muscles: "Занятий с планом: {of}, из них с этой нагрузкой: {n}.", lLegs: "Меньше всего досталось ногам.", lArms: "Меньше всего досталось рукам и плечам.", lTorso: "Меньше всего досталось груди и спине.", lCore: "Меньше всего досталось прессу.",
    nextT: "Дальше: {cls}", next: "{date}, {time}.", nextLight: "По плану это лёгкая неделя. Вы её заслужили.", endT: "Идём дальше", end: "Каждое занятие отсюда попадёт в следующую историю.",
    logStarts: "Ваш журнал весов начинается с {date}, так что следующие истории будут знать, что вы поднимали.",
    seeLift: "К упражнению", seeHealth: "Открыть в «Здоровье»", seeMap: "Открыть карту мышц", seeStats: "Посмотреть месяцы", save: "Сохранить картинку", saved: "Картинка сохранена", period: "Период",
    tLessons: "Занятия", tStreak: "Недель подряд", tStreakS: "На конец периода", tGain: "Лучший прирост", tBefore: "Период до этого: {n}", tFav: "Любимое занятие", kg: "кг"
  },
  uk: {
    lessons: { one: "{n} заняття", few: "{n} заняття", other: "{n} занять" }, days: { one: "{n} день", few: "{n} дні", other: "{n} днів" }, weeks: { one: "{n} тиждень", few: "{n} тижні", other: "{n} тижнів" },
    d30: "30 днів", d90: "90 днів", your: "Ваша історія: {m}", yourD30: "Ваші останні 30 днів", yourD90: "Ваші останні 90 днів",
    ready: "Ваша історія готова: {m}", play: "Дивитися", close: "Закрити", prev: "Попередня сторінка", next: "Наступна сторінка", pause: "Пауза", resume: "Продовжити", kept: "Історія лишається в розділі «Історія › Статистика».",
    openM: "Ваш {m}", openLift: "{lessons} і новий рекорд: {ex} {by} кг.", openBell: "{lessons} і важча гиря: {kg} кг.", openPlain: "{lessons}. Ось як це було.",
    more: "На {d} більше, ніж за попередній період.", less: "На {d} менше, ніж за попередній період.", same: "Стільки ж, як за попередній період.", streak: "Поспіль хоча б з одним заняттям: {weeks}.",
    quietT: "Спокійніший час", quietGap: "{lessons}. Перерва: {days}, і ви повернулися. Це і є найважче.", quiet: "{lessons}, і кожне має значення.",
    peak: "Найактивніший місяць: {m}", monthsT: "Місяць за місяцем", monthsS: "{lessons} з {date}.",
    liftT: "{ex}: {by} кг", liftClean: "Від {from} до {to} кг, усі повторення зроблено.", lift: "Від {from} до {to} кг.", since: "Рахуємо з {date}, коли починається ваш журнал ваг.",
    easierT: "Важче, а відчувається легше", easier: "Середнє зусилля за відчуттями: від {from} до {to} з 10, а ваги зросли.",
    bellT: "Привіт, {c} гиря", bellT0: "Важча гиря", bell: "{ex}: від {from} до {to} кг.",
    trendT: "{ex}: було непросто", trend: "Частина повторень не вийшла. І все ж раунди зросли від {from} до {to}.",
    beatenT: "{ex}: другий раунд за вами", beaten: "На {kg} кг забракло повторень. {date} ви зробили всі.",
    backT: "{ex}: було важко", back: "Частина повторень не вийшла. Уже через {days} ви знову були на занятті.",
    steadyT: "{ex}: стабільно {kg} кг", steady: "Усі повторення зроблено, записів поспіль: {n}. На цьому й будується наступний крок.",
    swapT: "{ex}: того дня занадто важко", swap: "Натомість ви зробили {sub}. Підлаштовуватися теж частина тренування.",
    repsT: "{ex}: більше повторень", reps: "Від {from} до {to}.",
    heartT: "Пульс спокійніший", heart: "Середній пульс на {cls}: від {from} до {to}.",
    toughT: "Найважче заняття", toughHr: "Пульс до {max}.", toughEff: "Зусилля {e} з 10.", toughBack: "Уже через {days} ви повернулися.",
    legs: "Найбільше працювали ноги", arms: "Найбільше працювали руки й плечі", torso: "Найбільше працювали груди й спина", core: "Найбільше працював прес",
    muscles: "Занять із планом: {of}, з них із цим навантаженням: {n}.", lLegs: "Найменше дісталося ногам.", lArms: "Найменше дісталося рукам і плечам.", lTorso: "Найменше дісталося грудям і спині.", lCore: "Найменше дісталося пресу.",
    nextT: "Далі: {cls}", next: "{date}, {time}.", nextLight: "За планом це легкий тиждень. Ви його заслужили.", endT: "Рухаємося далі", end: "Кожне заняття відтепер потрапить у наступну історію.",
    logStarts: "Ваш журнал ваг починається з {date}, тож наступні історії знатимуть, що ви піднімали.",
    seeLift: "До вправи", seeHealth: "Відкрити в «Здоров'ї»", seeMap: "Відкрити карту м'язів", seeStats: "Переглянути місяці", save: "Зберегти картинку", saved: "Картинку збережено", period: "Період",
    tLessons: "Заняття", tStreak: "Тижнів поспіль", tStreakS: "На кінець періоду", tGain: "Найбільший приріст", tBefore: "Період до цього: {n}", tFav: "Улюблене заняття", kg: "кг"
  },
  ar: {
    lessons: { one: "درس واحد", two: "درسان", few: "{n} دروس", many: "{n} درسًا", other: "{n} درس" }, days: { one: "يوم واحد", two: "يومين", few: "{n} أيام", many: "{n} يومًا", other: "{n} يوم" }, weeks: { one: "أسبوع واحد", two: "أسبوعان", few: "{n} أسابيع", many: "{n} أسبوعًا", other: "{n} أسبوع" },
    d30: "آخر 30 يومًا", d90: "آخر 90 يومًا", your: "قصتكم: {m}", yourD30: "آخر 30 يومًا لكم", yourD90: "آخر 90 يومًا لكم",
    ready: "قصتكم جاهزة: {m}", play: "تشغيل", close: "إغلاق", prev: "الصفحة السابقة", next: "الصفحة التالية", pause: "إيقاف مؤقت", resume: "متابعة", kept: "تبقى القصة في السجلّ › الإحصاءات.",
    openM: "شهركم: {m}", openLift: "{lessons}، ورقم جديد: {ex} {by} كغ.", openBell: "{lessons}، وكيتلبل أثقل: {kg} كغ.", openPlain: "{lessons}. هكذا كانت الفترة.",
    more: "أكثر بـ{d} من الفترة السابقة.", less: "أقل بـ{d} من الفترة السابقة.", same: "مثل الفترة السابقة تمامًا.", streak: "على التوالي بدرس واحد على الأقل: {weeks}.",
    quietT: "فترة أهدأ", quietGap: "{lessons}. عدتم بعد انقطاع {days}، وهذا هو الجزء الصعب.", quiet: "{lessons}، وكل درس له قيمته.",
    peak: "الشهر الأكثر نشاطًا: {m}", monthsT: "شهرًا بعد شهر", monthsS: "{lessons} منذ {date}.",
    liftT: "{ex}: {by} كغ", liftClean: "من {from} إلى {to} كغ، مع إكمال كل التكرارات.", lift: "من {from} إلى {to} كغ.", since: "محسوب منذ {date}، حين يبدأ سجلّ أوزانكم.",
    easierT: "أثقل، ويبدو أسهل", easier: "متوسط الجهد انخفض من {from} إلى {to} من 10 بينما ارتفعت الأوزان.",
    bellT: "مرحبًا، كيتلبل {c}", bellT0: "كيتلبل أثقل", bell: "{ex}: من {from} إلى {to} كغ.",
    trendT: "{ex}: لم يكن سهلًا", trend: "بعض التكرارات لم تكتمل. ومع ذلك ارتفعت الجولات من {from} إلى {to}.",
    beatenT: "{ex}: الجولة الثانية لكم", beaten: "عند {kg} كغ نقصت تكرارات. في {date} أكملتموها كلها.",
    backT: "{ex}: كان صعبًا", back: "بعض التكرارات لم تكتمل. وعدتم إلى الدرس بعد {days}.",
    steadyT: "{ex}: ثبات عند {kg} كغ", steady: "كل التكرارات مكتملة، تسجيلات متتالية: {n}. على هذا تُبنى الخطوة التالية.",
    swapT: "{ex}: كان ثقيلًا جدًا ذلك اليوم", swap: "بدلًا منه أدّيتم {sub}. التعديل جزء من التدريب.",
    repsT: "{ex}: تكرارات أكثر", reps: "من {from} إلى {to}.",
    heartT: "نبض أهدأ", heart: "متوسط النبض في {cls}: من {from} إلى {to}.",
    toughT: "أصعب درس", toughHr: "النبض حتى {max}.", toughEff: "الجهد {e} من 10.", toughBack: "وعدتم بعد {days}.",
    legs: "الساقان عملتا أكثر", arms: "الذراعان والكتفان الأكثر عملًا", torso: "الصدر والظهر الأكثر عملًا", core: "عضلات البطن الأكثر عملًا",
    muscles: "في {n} من أصل {of} من الدروس ذات الخطة.", lLegs: "الأقل عملًا: الساقان.", lArms: "الأقل عملًا: الذراعان والكتفان.", lTorso: "الأقل عملًا: الصدر والظهر.", lCore: "الأقل عملًا: عضلات البطن.",
    nextT: "التالي: {cls}", next: "{date}، الساعة {time}.", nextLight: "إنه أسبوع خفيف في الخطة. تستحقونه.", endT: "إلى ما بعد", end: "كل درس من الآن يدخل في قصتكم التالية.",
    logStarts: "يبدأ سجلّ أوزانكم في {date}، لذا ستعرف القصص القادمة ما رفعتم.",
    seeLift: "إلى هذا التمرين", seeHealth: "عرض في الصحة", seeMap: "فتح خريطة العضلات", seeStats: "عرض الأشهر", save: "حفظ كصورة", saved: "تم حفظ الصورة", period: "الفترة",
    tLessons: "الدروس", tStreak: "أسابيع متتالية", tStreakS: "في نهاية الفترة", tGain: "أكبر تقدّم", tBefore: "الفترة السابقة: {n}", tFav: "الدرس المفضّل", kg: "كغ"
  }
};
// Plain text; values are filled as they are. sty() is for text, styH() for HTML with values already escaped.
function sty(k, v) {
  const s = (STY_I18N[LANG] || STY_I18N.en)[k] || STY_I18N.en[k] || k;
  return s.replace(/\{(\w+)\}/g, (m, x) => (v && v[x] != null ? v[x] : m));
}
const styH = (k, v) => esc(sty(k)).replace(/\{(\w+)\}/g, (m, x) => (v && v[x] != null ? v[x] : m));
function styN(k, n) {
  const f = (STY_I18N[LANG] || STY_I18N.en)[k];
  const c = new Intl.PluralRules(LANG).select(n);
  return (f[c] || f.other).replace("{n}", n);
}
const styDate = (d, o) => new Date(d + "T12:00:00").toLocaleDateString(LOCALE(), o || { day: "numeric", month: "long" });
function stySpan(R) {
  const f = new Intl.DateTimeFormat(LOCALE(), { day: "numeric", month: "long" }), a = new Date(R.from + "T12:00:00"), b = new Date(R.to + "T12:00:00");
  return R.from === R.to ? f.format(a) : f.formatRange(a, b);
}
const styTitle = (id) => id === "d30" ? sty("yourD30") : id === "d90" ? sty("yourD90") : sty("your", { m: monthName(id) });

// ---------------------------------------------------------------- drawings
// Limbs are thick round lines, so a new exercise is a new set of points.
const STY_PAL = {
  mint: { bg: "#6ae0a8", ink: "#063a2b", a: "#93edc2", f: "#2fb981" }, sun: { bg: "#ffd35c", ink: "#352600", a: "#ffe59a", f: "#e9ac2c" },
  coral: { bg: "#ff8a66", ink: "#2b0f06", a: "#ffb199", f: "#dd6240" }, sky: { bg: "#a7d8ff", ink: "#0a2a45", a: "#d2ebff", f: "#5fa9df" },
  lilac: { bg: "#c9b6f5", ink: "#26124f", a: "#e2d6ff", f: "#9a7fdc" }, night: { bg: "#0c2b24", ink: "#eafff5", a: "#17493c", f: "#051a15", dark: true },
  cream: { bg: "#f4ecdd", ink: "#2b2318", a: "#fffaf0", f: "#d6c4a2" }
};
const STY_ART = (() => {
  const P = (pts, w, c) => `<polyline points="${pts.map(p => p.join()).join(" ")}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const O = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const B = (x, y, w, hh, r, c) => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${r}" fill="${c}"/>`;
  const T = (x, y, s, c, z = 20) => `<text x="${x}" y="${y}" fill="${c}" font-family="system-ui,sans-serif" font-weight="700" font-size="${z}" text-anchor="middle" direction="ltr">${esc(String(s))}</text>`;
  const SKIN = "#f3c9a5", SKIN_B = "#dba980", INK = "#14231d", BAR = "#c9d4d0", WOOD = "#dc9c57";
  // p: head, torso [neck, hip], arms and legs as [back, front] (or [left, right]).
  function man(p, c = {}) {
    const top = c.top || "#00a87a", low = c.low || INK, lowB = c.lowB || "#2a3f37", skin = c.skin || SKIN, skB = c.skinB || SKIN_B, w = p.w || 1, shin = c.shin || skin;
    const leg = (l, k, s) => P([l[1], l[2]], 23 * w, s) + P([l[0], l[1]], 33 * w, k) + P([l[2], [l[2][0] + (l[3] || 0), l[2][1] + (l[4] || 0)]], 19 * w, c.shoe || "#fff");
    const arm = (a, k, s) => P(a, 19 * w, s) + P([a[0], [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]], 25 * w, k);
    const front = !p.side;
    return (p.pre || "") + leg(p.legs[0], front ? low : lowB, front ? shin : skB) + (front ? leg(p.legs[1], low, shin) : arm(p.arms[0], c.topB || top, skB))
      + P([p.torso[0], p.head], 18 * w, skB) + P(p.torso, 56 * w, top) + (c.belly ? P([[p.torso[0][0], (p.torso[0][1] + p.torso[1][1]) / 2], p.torso[1]], 56 * w, c.belly) : "") + (front ? "" : leg(p.legs[1], low, shin))
      + O(p.head[0], p.head[1], 25 * w, shin) + (front ? arm(p.arms[0], c.arm || top, skin) : "") + (p.mid || "") + arm(p.arms[1], c.arm || top, skin) + (p.post || "");
  }
  const bell = (x, y, c) => `<path d="M${x - 15} ${y - 20}q-3-28 15-28t15 28" fill="none" stroke="${c}" stroke-width="9"/>` + O(x, y, 28, c) + `<path d="M${x + 6} ${y - 27}a28 28 0 0 1 0 54a34 34 0 0 0 0-54" fill="#0003"/>`;
  const barb = (y) => P([[14, y], [346, y]], 7, BAR) + B(24, y - 46, 15, 92, 6, "#e2504a") + B(42, y - 33, 11, 66, 5, "#f5d32a") + B(321, y - 46, 15, 92, 6, "#e2504a") + B(307, y - 33, 11, 66, 5, "#f5d32a");
  const plateSide = (x, y) => O(x, y, 46, "#e2504a") + O(x, y, 31, "#c93f3a") + O(x, y, 8, BAR);
  const db = (x, y) => B(x - 27, y - 16, 14, 32, 4, INK) + B(x + 13, y - 16, 14, 32, 4, INK) + P([[x - 13, y], [x + 13, y]], 7, BAR);
  const scene = (c, x = 180, y = 210) => O(x, y, 150, c.a) + B(-900, 372, 2200, 700, 0, c.f);
  const PLUM = { top: "#7b4fc4", topB: "#5f3aa0" }, BLUE = { top: "#2f6fd6", topB: "#2457ab" }, RED = { top: "#e2504a", topB: "#b93c37" }, ORANGE = { top: "#e8743b", topB: "#c65c28" };
  return {
    kit: { P, O, B, T, man, bell, barb, INK },   // for the What's new drawings (whatsnew.js)
    press: c => scene(c) + man({ head: [180, 142], torso: [[180, 190], [180, 248]], arms: [[[156, 184], [116, 142], [118, 74]], [[204, 184], [244, 142], [242, 74]]], legs: [[[168, 268], [150, 316], [146, 360], -14], [[192, 268], [210, 316], [214, 360], 14]], post: barb(70) }),
    squat: c => scene(c, 180, 215) + man({ head: [180, 140], torso: [[180, 192], [180, 250]], arms: [[[152, 186], [112, 214], [108, 172]], [[208, 186], [248, 214], [252, 172]]], legs: [[[166, 268], [98, 288], [116, 358], -16], [[194, 268], [262, 288], [244, 358], 16]], pre: barb(172) }),
    deadlift: c => scene(c, 190, 205) + man({ side: true, head: [232, 118], torso: [[204, 158], [132, 214]], arms: [[[208, 164], [210, 226], [208, 292]], [[200, 166], [202, 228], [200, 292]]], legs: [[[126, 232], [178, 278], [158, 358], 18], [[120, 234], [172, 282], [150, 358], 18]], post: plateSide(206, 326) }, RED),
    swing: (c, o) => scene(c, 190, 200) + man({ side: true, head: [164, 96], torso: [[160, 146], [150, 214]], arms: [[[164, 150], [216, 160], [262, 166]], [[158, 152], [212, 168], [262, 172]]], legs: [[[146, 232], [168, 292], [156, 358], 18], [[140, 232], [160, 294], [146, 358], 18]], post: `<g transform="rotate(-90 270 170)">${bell(270, 218, o.bell)}</g>` }, PLUM),
    lunge: (c, o) => scene(c, 190, 200) + man({ side: true, head: [172, 96], torso: [[172, 146], [172, 214]], arms: [[[176, 146], [212, 186], [222, 142]], [[170, 148], [204, 196], [216, 146]]], legs: [[[166, 232], [140, 330], [66, 358], -6], [[180, 232], [262, 262], [262, 358], 20]], post: bell(238, 140, o.bell) }, PLUM),
    bench: c => scene(c, 190, 200) + B(62, 268, 230, 20, 9, INK) + B(92, 284, 12, 88, 4, INK) + B(240, 284, 12, 88, 4, INK)
      + man({ side: true, head: [76, 226], torso: [[124, 238], [198, 240]], arms: [[[134, 228], [140, 170], [138, 112]], [[128, 230], [132, 172], [132, 112]]], legs: [[[214, 244], [282, 250], [290, 358], 20], [[210, 248], [270, 258], [272, 358], 20]], post: plateSide(134, 104) }, BLUE),
    dumbbell: c => scene(c) + man({ head: [180, 90], torso: [[180, 140], [180, 206]], arms: [[[152, 136], [128, 190], [116, 142]], [[208, 136], [232, 190], [244, 142]]], legs: [[[168, 226], [156, 290], [152, 358], -14], [[192, 226], [204, 290], [208, 358], 14]], post: db(112, 132) + db(248, 132) }, ORANGE),
    pushup: c => scene(c, 180, 200) + man({ side: true, head: [276, 206], torso: [[232, 230], [152, 268]], arms: [[[238, 238], [250, 296], [246, 356]], [[228, 240], [238, 298], [232, 358]]], legs: [[[136, 276], [84, 312], [34, 344], 0, 12], [[134, 280], [82, 316], [30, 350], 0, 10]] }, BLUE),
    hang: c => scene(c) + B(40, 10, 14, 370, 6, INK) + B(306, 10, 14, 370, 6, INK) + P([[40, 30], [320, 30]], 12, INK) + man({ head: [180, 96], torso: [[180, 148], [180, 212]], arms: [[[154, 144], [116, 100], [128, 32]], [[206, 144], [244, 100], [232, 32]]], legs: [[[168, 230], [158, 288], [172, 340], -8], [[192, 230], [204, 288], [194, 340], 8]] }, BLUE)
      + `<g fill="#7fc8ff"><path d="M226 74q12 16 0 22q-12-6 0-22"/><path d="M140 70q9 13 0 18q-9-5 0-18"/></g>`,
    row: c => scene(c, 180, 200) + P([[-20, 96], [70, 96], [92, 62], [116, 142], [140, 34], [164, 118], [182, 96], [380, 96]], 8, "#ff6b57") + P([[30, 346], [300, 330]], 12, "#3d574e") + P([[60, 346], [60, 372]], 10, "#3d574e") + O(302, 304, 40, "#3d574e") + O(302, 304, 26, "#52605a") + O(302, 304, 8, BAR) + B(74, 318, 54, 14, 7, "#e2504a") + P([[208, 232], [290, 292]], 4, BAR)
      + man({ side: true, head: [84, 166], torso: [[92, 214], [104, 280]], arms: [[[100, 216], [150, 238], [206, 232]], [[94, 220], [146, 246], [206, 234]]], legs: [[[110, 296], [188, 270], [250, 320], 8], [[106, 298], [184, 280], [246, 326], 8]] }, Object.assign({ low: "#2f6fd6", lowB: "#2457ab" }, ORANGE)) + P([[206, 220], [206, 246]], 8, BAR),
    plates: (c, o) => {
      const n = Math.min(o.n, 48), per = Math.max(5, Math.ceil(n / 3)), step = Math.min(28, 300 / per), col = ["#e2504a", "#2f6fd6", "#f5d32a", "#2e9b4e"];
      let s = scene(c, 180, 190);
      for (let r = 0; r < 3; r++) {
        const k = Math.max(0, Math.min(per, n - r * per)), y = 296 - r * 88, x = 180 - k * step / 2;
        s += P([[20, y], [340, y]], 8, BAR);
        for (let i = 0; i < k; i++) s += `<g class="sty-pop" style="animation-delay:${((r * per + i) * .04).toFixed(2)}s">${B(x + i * step + 1.5, y - 36, step - 3, 72, Math.min(8, step / 3), col[(i + r) % 4])}</g>`;
      }
      return s + B(8, 90, 14, 290, 6, INK) + B(338, 90, 14, 290, 6, INK);
    },
    months: (c, o) => {
      const m = LANG === "he" || LANG === "ar" ? o.months.slice().reverse() : o.months, w = Math.min(104, 344 / m.length), x0 = 180 - w * m.length / 2, max = Math.max(...m.map(x => x[1]));
      const top = m.reduce((b, x, i) => (x[1] >= m[b][1] ? i : b), 0), y = (v) => 372 - Math.max(56, Math.round(190 * v / max)), cx = x0 + w * top + w / 2, by = y(max);
      return scene(c, 180, 190) + m.map((x, i) => { const yy = y(x[1]), xx = x0 + i * w; return B(xx, yy, w - 4, 376 - yy, 8, i === top ? "#efb06a" : WOOD) + B(xx, yy, w - 4, 12, 6, "#fff5") + T(xx + w / 2 - 2, yy + 36, x[1], "#3a2208", 24) + T(xx + w / 2 - 2, yy + 53, monthName(x[0], { month: "short" }), "#3a2208", 13); }).join("")
        + `<g transform="translate(${cx - 182} ${by - 182})">` + man({ w: .7, head: [180, 46], torso: [[180, 80], [180, 116]], arms: [[[164, 78], [142, 52], [134, 18]], [[196, 78], [218, 52], [226, 18]]], legs: [[[172, 128], [164, 152], [162, 174], -8], [[188, 128], [196, 152], [198, 174], 8]] }, RED) + "</g>";
    },
    body: (c, o) => {
      const hot = "#ff5b3a", cold = "#b9c9c1", r = o.lead, is = (k) => (r === k ? hot : cold);
      return scene(c, 180, 200) + man({ w: 1.1, head: [180, 58], torso: [[180, 112], [180, 184]], arms: [[[150, 106], [112, 160], [100, 216]], [[210, 106], [248, 160], [260, 216]]], legs: [[[164, 204], [152, 280], [150, 356], -12], [[196, 204], [208, 280], [210, 356], 12]] },
        { top: is("torso"), belly: r === "core" ? hot : null, arm: r === "arms" ? hot : "#a9bbb2", low: r === "legs" ? hot : "#a9bbb2", skin: r === "arms" ? "#ff9a80" : cold, skinB: cold, shin: cold, shoe: INK });
    },
    rest: (c, o) => scene(c, 180, 190) + B(84, 282, 130, 92, 10, WOOD) + B(84, 282, 130, 14, 7, "#fff5") + man({ side: true, head: [154, 122], torso: [[150, 172], [148, 246]], arms: [[[156, 174], [190, 216], [222, 236]], [[148, 176], [186, 190], [190, 136]]], legs: [[[150, 264], [222, 268], [230, 358], 14], [[148, 266], [208, 272], [210, 358], 16]], post: B(178, 88, 20, 46, 7, "#2f6fd6") + B(182, 78, 12, 12, 3, "#fff") }) + bell(292, 344, o.bell),
    // Three weights over a lift, each a step higher than the last (in reading order).
    pills: (c, list) => { const l = LANG === "he" || LANG === "ar" ? list.slice().reverse() : list; const n = l.length;
      return l.map((s, i) => { const k = l === list ? i : n - 1 - i, x = 180 + (i - (n - 1) / 2) * 108, last = k === n - 1; return B(x - 48, -2 - k * 16, 96, 34, 17, last ? INK : "#fff9") + T(x, 21 - k * 16, s, last ? "#fff" : INK, 18); }).join(""); }
  };
})();
// The pose that shows an exercise, from its name and equipment.
function styPose(name, eq) {
  const n = String(name || "").toLowerCase();
  if (/push[\s-]?up|\bdips?\b|plank|burpee/.test(n)) return "pushup";
  if (/bench|floor press|chest press|\bfly/.test(n)) return "bench";
  if (/lunge|split squat|step[\s-]?up|bulgarian/.test(n)) return eq === "kettlebell" ? "lunge" : "squat";
  if (/pull[\s-]?up|chin[\s-]?up|hang|toes[\s-]?to|muscle[\s-]?up|pulldown|ring row/.test(n)) return "hang";
  if (eq === "kettlebell") return "swing";
  if (/deadlift|\brdl\b|good morning|hinge|\bclean\b|snatch|\brows?\b|high pull/.test(n)) return "deadlift";
  if (eq === "dumbbell") return "dumbbell";
  if (/squat|thruster|leg press|wall ball|hip thrust/.test(n)) return "squat";
  if (/press|jerk|overhead/.test(n)) return "press";
  return eq === "barbell" || eq === "free" ? "deadlift" : eq === "cardio" ? "row" : "dumbbell";
}
const styBell = (kg) => (KB_HEX[kg] || KB_HEX[16])[0];
const stySvg = (inner) => `<svg class="sty-art" viewBox="0 -40 360 440" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${inner}</svg>`;

// ---------------------------------------------------------------- pages: words + drawing
// { pal, art, title, text } as HTML; go: where the button leads.
function styPage(p, st, colors) {
  const R = st.range, name = (n) => `<bdi>${esc(shortName(n))}</bdi>`, num = (v) => ltr(esc(fmtW(v))), plus = (v) => ltr("+" + esc(fmtW(v))), rep = (r) => repsHtml(r), day = (d) => esc(styDate(d));
  const art = (k, pal, o) => STY_ART[k](STY_PAL[pal], o || {});
  const lift = (n, eq, pal, kg) => art(styPose(n, eq), pal, { bell: styBell(kg) });
  const pg = (pal, a, title, text, go) => ({ pal, art: a, title, text: text.filter(Boolean).join(" "), go });
  switch (p.type) {
    case "open": {
      const g = p.gain, L = esc(styN("lessons", p.n));
      return pg("mint", art("press", "mint"), esc(R.kind === "month" ? sty("openM", { m: monthName(R.id) }) : styTitle(R.id)),
        [!g ? styH("openPlain", { lessons: L }) : g.type === "lift" ? styH("openLift", { lessons: L, ex: name(g.name), by: plus(g.by) }) : styH("openBell", { lessons: L, kg: num(g.to) })]);
    }
    case "count": {
      if (p.quiet) return pg("sky", art("rest", "sky", { bell: styBell(16) }), styH("quietT"), [p.gap ? styH("quietGap", { lessons: esc(styN("lessons", p.n)), days: esc(styN("days", p.gap)) }) : styH("quiet", { lessons: esc(styN("lessons", p.n)) })]);
      const d = p.prevN == null ? null : p.n - p.prevN;
      return pg("sun", art("plates", "sun", { n: p.n }), esc(styN("lessons", p.n)), [d == null ? "" : styH(d > 0 ? "more" : d < 0 ? "less" : "same", { d: Math.abs(d) }), p.streak ? styH("streak", { weeks: esc(styN("weeks", p.streak)) }) : ""]);
    }
    case "months": return pg("sun", art("months", "sun", { months: p.months }), p.peak ? styH("peak", { m: esc(monthName(p.peak)) }) : styH("monthsT"), [styH("monthsS", { lessons: esc(styN("lessons", st.n)), date: day(R.from) })], { to: "stats", label: sty("seeStats") });
    case "lift": return pg("coral", lift(p.name, p.eq, "coral") + STY_ART.pills(STY_PAL.coral, p.steps.map(fmtW)), styH("liftT", { ex: name(p.name), by: plus(p.by) }),
      [styH(p.clean ? "liftClean" : "lift", { from: num(p.from), to: num(p.to) }), p.since ? styH("since", { date: day(p.since) }) : ""], { to: "workouts", ex: p.ex, label: sty("seeLift") });
    case "easier": return pg("lilac", art("dumbbell", "lilac"), styH("easierT"), [styH("easier", { from: num(p.from), to: num(p.to) })], { to: "workouts", label: rp("h_tab") });
    case "bell": { const c = colors && kbName(p.to);
      return pg("lilac", lift(p.name, "kettlebell", "lilac", p.to), c ? styH("bellT", { c: esc(c) }) : styH("bellT0"), [styH("bell", { ex: name(p.name), from: num(p.from), to: num(p.to) })], { to: "workouts", ex: p.ex, label: sty("seeLift") }); }
    case "hard": {
      const v = { ex: name(p.name), kg: num(p.kg), days: p.days ? esc(styN("days", p.days)) : "", n: p.n, date: p.date ? day(p.date) : "", sub: p.sub ? name(p.sub) : "", from: p.from ? rep(p.from) : "", to: p.to ? rep(p.to) : "" };
      return pg("sky", lift(p.name, p.eq, "sky", p.kg), styH(p.why + "T", v), [styH(p.why, v)], { to: "workouts", ex: p.why === "swap" ? null : p.ex, label: sty("seeLift") });
    }
    case "reps": return pg("mint", lift(p.name, p.eq, "mint"), styH("repsT", { ex: name(p.name) }), [styH("reps", { from: rep(p.from), to: rep(p.to) })], { to: "workouts", ex: p.ex, label: sty("seeLift") });
    case "heart": return pg("cream", art("row", "cream"), styH("heartT"), [styH("heart", { cls: `<bdi>${esc(p.className)}</bdi>`, from: num(p.from), to: num(p.to) })], { to: "health", label: sty("seeHealth") });
    case "tough": return pg("night", art("row", "night"), styH("toughT"),
      [`${esc(styDate(p.date, { weekday: "long", day: "numeric", month: "long" }))}, <bdi>${esc(p.className)}</bdi>.`, p.max ? styH("toughHr", { max: num(p.max) }) : "", p.effort ? styH("toughEff", { e: p.effort }) : "", p.back ? styH("toughBack", { days: esc(styN("days", p.back)) }) : ""],
      p.max ? { to: "health", label: sty("seeHealth") } : { to: "workouts", label: rp("h_tab") });
    case "muscles": return pg("cream", art("body", "cream", { lead: p.lead }), styH(p.lead), [styH("muscles", { n: p.n, of: p.of }), p.least ? styH("l" + p.least[0].toUpperCase() + p.least.slice(1)) : ""], { to: "health", label: sty("seeMap") });
    default: {
      const x = p.next;
      return pg("mint", art("rest", "mint", { bell: styBell(16) }), x ? styH("nextT", { cls: `<bdi>${esc(x.className)}</bdi>` }) : styH("endT"),
        [x ? styH("next", { date: esc(styDate(x.date, { weekday: "long", day: "numeric", month: "long" })), time: ltr(esc(x.time)) }) : styH("end"), x && x.light ? styH("nextLight") : "", p.logStarts ? styH("logStarts", { date: day(p.logStarts) }) : ""], { end: true });
    }
  }
}

// ---------------------------------------------------------------- data
const STY = { data: null, at: 0, muscles: new Map(), range: null, seq: 0 };
// Pretend "today" for the screen checks, like the seasonal themes have.
const styToday = () => ls.get("storyAt", null) || todayStr();
async function styLoad() {
  if (STY.data && Date.now() - STY.at < 20e3) return STY.data;
  const today = styToday(), none = () => null;
  const [w, hl, mu] = await Promise.all([send({ cmd: "workoutHistory" }).catch(none), send({ cmd: "getLessonHealth", fill: false }).catch(none), send({ cmd: "getMuscleLessons", since: AbStory.addDays(today, -92) }).catch(none)]);
  const scores = {}, plans = new Map();
  ((mu && mu.lessons) || []).forEach(l => {
    const k = `${l.date} ${l.time} ${l.className}`, ck = k + "|" + (l.text || "").length;
    if (!STY.muscles.has(ck)) { const L = MusclePanel.parse(l.text, l.date); STY.muscles.set(ck, L ? { score: MuscleMap.score(L.all), light: /deload/i.test((L.plan.header && L.plan.header.phase) || "") } : null); }
    const v = STY.muscles.get(ck);
    if (v) { scores[k] = v.score; plans.set(k, v); }
  });
  const booked = ((S.st && S.st.registrations && S.st.registrations.items) || []).filter(r => r.startAt > Date.now()).sort((a, b) => a.startAt - b.startAt)[0];
  let next = null;
  if (booked) { const sp = studioParts(booked.startAt), v = plans.get(`${sp.date} ${sp.time} ${booked.className}`); next = { date: sp.date, time: sp.time, className: booked.className, light: !!(v && v.light) }; }
  STY.at = Date.now();
  return (STY.data = { log: (w && w.list) || [], colors: !w || w.kbColors !== false, health: (hl && hl.health) || {}, scores, next });
}
async function styBuild(id) {
  const d = await styLoad();
  return AbStory.build({ id, today: styToday(), records: S.history || [], log: d.log, health: d.health, scores: d.scores, next: d.next, canon: typeName });
}

// ---------------------------------------------------------------- player
let styOpening = false;
async function openTrainingStory(id) {
  if (styOpening || stack.some(l => l.kind === "tstory")) return;
  styOpening = true;
  let st = null, colors = true;
  try { if (!S.history) await loadHistory(); st = await styBuild(id); colors = STY.data.colors; } finally { styOpening = false; }
  if (!st) return;
  const list = st.pages.map(p => styPage(p, st, colors)), back = document.activeElement;
  let i = 0, paused = false, closed = false;
  const el = h(`<div class="sty" role="dialog" aria-modal="true" aria-label="${esc(styTitle(id))}" tabindex="-1"></div>`);
  if (reduced()) el.classList.add("still");       // no auto-advance either: tap to turn the page
  const onHide = () => el.classList.toggle("hold", document.hidden || paused);
  const layer = { kind: "tstory", el, close() {
    if (closed) return; closed = true;
    const k = stack.indexOf(layer); if (k >= 0) stack.splice(k, 1); syncBack();
    document.removeEventListener("visibilitychange", onHide); document.removeEventListener("keydown", onKey);
    if (K && K.statusBarLight) K.statusBarLight(document.documentElement.dataset.theme !== "dark");
    Motion.leave(layer); if (back && back.isConnected) back.focus({ preventScroll: true });
  } };
  const step = (d) => { const n = i + d; if (n >= list.length) return; i = Math.max(0, n); draw(); };
  const onKey = (e) => { if (stack[stack.length - 1] !== layer) return; const rtl = document.documentElement.dir === "rtl"; if (e.key === "ArrowRight") step(rtl ? -1 : 1); else if (e.key === "ArrowLeft") step(rtl ? 1 : -1); };
  function draw() {
    const p = list[i], c = STY_PAL[p.pal], end = p.go && p.go.end;
    el.classList.remove("press"); el.classList.toggle("hold", paused);
    el.style.cssText = `background:${c.bg};color:${c.ink};--fl:${c.f}`;
    el.classList.toggle("has-lk", !!p.go); el.classList.toggle("is-end", !!end);
    el.innerHTML = `<div class="sty-prog" aria-hidden="true">${list.map((_, k) => `<i class="${k < i ? "d" : k === i ? (end ? "d" : "n") : ""}"></i>`).join("")}</div>
      <div class="sty-bar"><span>${esc(stySpan(st.range))}</span>${end || reduced() ? "" : `<button data-sp aria-label="${esc(sty(paused ? "resume" : "pause"))}">${styIcon(paused)}</button>`}<button data-sx aria-label="${esc(sty("close"))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
      <div class="sty-cap sty-in" aria-live="polite"><h2>${p.title}</h2><p>${p.text}</p></div>${stySvg(p.art)}
      <button class="sty-z prev" aria-label="${esc(sty("prev"))}"></button>${end ? "" : `<button class="sty-z next" aria-label="${esc(sty("next"))}"></button>`}
      ${end ? `<div class="sty-lk"><button class="w" data-save>${esc(sty("save"))}</button><button data-go="workouts">${esc(rp("h_tab"))}</button><button data-go="health">${esc(t("h_health"))}</button><button data-go="stats">${esc(t("h_stats"))}</button></div>`
        : p.go ? `<div class="sty-lk"><button data-go="${p.go.to}"${p.go.ex ? ` data-ex="${esc(p.go.ex)}"` : ""}>${esc(p.go.label)}</button></div>` : ""}`;
    if (K && K.statusBarLight) K.statusBarLight(!c.dark);
    const now = $(".sty-prog .n", el);
    if (now) now.addEventListener("animationend", () => step(1));
    // Hold anywhere to pause; a short tap turns the page.
    el.querySelectorAll(".sty-z").forEach(z => {
      let at = 0, long = false;
      z.onpointerdown = () => { at = Date.now(); long = false; el.classList.add("hold"); };
      z.onpointerup = z.onpointercancel = z.onpointerleave = () => { if (!at) return; long = Date.now() - at > 350; at = 0; if (!paused) el.classList.remove("hold"); };
      z.oncontextmenu = (e) => e.preventDefault();
      z.onclick = () => { if (long) { long = false; return; } step(z.classList.contains("prev") ? -1 : 1); };
    });
  }
  el.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if ("sx" in b.dataset) layer.close();
    else if ("sp" in b.dataset) { paused = !paused; onHide(); b.innerHTML = styIcon(paused); b.setAttribute("aria-label", sty(paused ? "resume" : "pause")); }
    else if ("save" in b.dataset) stySave(st);
    else if (b.dataset.go) { layer.close(); styGo(b.dataset.go, b.dataset.ex, id); }
  });
  document.addEventListener("visibilitychange", onHide); document.addEventListener("keydown", onKey);
  document.body.appendChild(el); stack.push(layer); syncBack(); draw(); Motion.layerIn(layer, true); el.focus({ preventScroll: true });
}
const styIcon = (paused) => `<svg viewBox="0 0 24 24">${paused ? '<path d="M8 5l11 7-11 7Z" fill="currentColor"/>' : '<path d="M9 6v12M15 6v12"/>'}</svg>`;
// From a page into History: the same exercise, the same period.
function styGo(view, ex, id) {
  if (ex) WX.ex = ex;
  if (view === "stats") STY.range = id;
  const built = pages.history && $("#hxStats", pages.history);
  if (!built) S.hview = view;
  if (S.tab !== "history") showTab("history");
  const p = pages.history;
  if (S.hview !== view) setHView(p, view);
  else if (built && view === "workouts") renderWorkouts($("#hxWorkouts", p));
  else if (built && view === "stats") renderStats(p);
}

// One picture of the period: lessons and weeks in a row. No weights and no heart rate in it.
async function stySave(st) {
  const c = STY_PAL.coral, count = st.pages.find(p => p.type === "count") || {}, rtl = document.documentElement.dir === "rtl", x = rtl ? 324 : 36;
  const line = (y, s, z, w) => `<text x="${x}" y="${y}" font-size="${z}" font-weight="${w}" fill="${c.ink}" font-family="system-ui,sans-serif" direction="${rtl ? "rtl" : "ltr"}">${esc(s)}</text>`;
  const title = styTitle(st.range.id), size = Math.min(34, Math.floor(540 / title.length));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 360 640"><rect width="360" height="640" fill="${c.bg}"/><g transform="translate(0 200)">${STY_ART.press(c)}</g>
    ${line(74, title, size, 800)}${line(104, stySpan(st.range), 15, 500)}${line(152, styN("lessons", st.n), 28, 800)}${count.streak ? line(180, sty("streak", { weeks: styN("weeks", count.streak) }), 13, 500) : ""}
    <text x="180" y="618" font-size="15" font-weight="700" fill="${c.ink}" text-anchor="middle" font-family="system-ui,sans-serif">Auto-Book</text></svg>`;
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
    const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920;
    cv.getContext("2d").drawImage(img, 0, 0, 1080, 1920);
    const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = `auto-book-story-${st.range.id}.png`; a.dataset.done = sty("saved");
    document.body.appendChild(a); a.click(); a.remove();
  } catch (e) { toast(t("exportCancelled")); }
}

// ---------------------------------------------------------------- History › Stats: card, period buttons, tiles
function styRange() {
  const c = AbStory.choices(S.history || [], styToday());
  if (!STY.range || !c.ids.includes(STY.range)) STY.range = c.first;
  return { ids: c.ids, id: STY.range };
}
// The part of Stats that follows the chosen period. Returns HTML; wireStoryStats() makes it work.
async function storyStatsHtml() {
  const { ids, id } = styRange(), st = await styBuild(id), chip = (x) => x === "d30" || x === "d90" ? sty(x) : monthName(x);
  const chips = `<div class="sty-rng" role="group" aria-label="${esc(sty("period"))}">${ids.map(x => `<button data-srng="${x}" aria-pressed="${x === id}">${esc(chip(x))}</button>`).join("")}</div>`;
  if (!st) return `${chips}<div class="box2 muted">${esc(t("st_emptyT"))}</div>`;
  const g = st.gain, bell = g && g.type === "bell";
  const tile = (l, v, s, cls = "") => `<div class="st-tile ${cls}"><div class="st-l">${esc(l)}</div><div class="st-v1${cls ? " st-txt" : ""}">${v}</div>${s ? `<div class="st-d same">${s}</div>` : ""}</div>`;
  return `<button class="sty-card" id="hxStory"><span class="sty-ct"><b>${esc(styTitle(id))}</b><span>${esc(styN("lessons", st.n))}</span><span class="sty-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8Z"/></svg>${esc(sty("play"))}</span></span>${stySvg(STY_ART.press({ a: "#ffb199", f: "#dd6240" }))}</button>
    ${chips}
    <div class="st-grid sty-tiles">
      ${tile(sty("tLessons"), st.n, st.prevN == null ? "" : esc(sty("tBefore", { n: st.prevN })))}
      ${tile(sty("tStreak"), st.streak, esc(sty("tStreakS")))}
      ${g ? tile(sty("tGain"), bell ? weightHtml(g.to, "kettlebell", STY.data.colors) : ltr("+" + esc(fmtW(g.by))) + " " + esc(sty("kg")), `<bdi>${esc(shortName(g.name))}</bdi>`) : ""}
      ${tile(t("st_missed"), st.missed, "")}
      ${tile(sty("tFav"), `<bdi>${esc(st.fav || "–")}</bdi>`, "", g ? "wide" : "fav")}
    </div>`;
}
function wireStoryStats(p, box) {
  const card = $("#hxStory", box);
  if (card) card.onclick = () => openTrainingStory(STY.range);
  const row = $(".sty-rng", box), on_ = $("[aria-pressed=true]", row);
  if (on_ && row.scrollWidth > row.clientWidth) on_.scrollIntoView({ block: "nearest", inline: "center" });
  row.querySelectorAll("[data-srng]").forEach(b => { b.onclick = async () => { STY.range = b.dataset.srng; await renderStats(p); const n = $(`[data-srng="${STY.range}"]`, box); if (n) n.focus({ preventScroll: true }); }; });
}

// ---------------------------------------------------------------- balloon on My lessons
function storyBalloon() { return S.history ? AbStory.balloon(S.history, styToday(), ls.get("storySeen", null)) : null; }
function storyFloatHtml() {
  const b = storyBalloon(); if (!b) return "";
  const title = sty("ready", { m: monthName(b.id) });
  return `<div class="rvf rvf-story anim-lift" role="region" aria-label="${esc(title)}">${stySvg(STY_ART.press({ a: "#0000", f: "#0000" }))}
    <span class="rvf-tx"><b>${esc(title)}</b><span class="rvf-s">${esc(styN("lessons", b.n))}</span></span>
    <button class="rvf-go" data-stplay="${b.id}">${esc(sty("play"))}</button>
    <button class="rvf-x" data-stx="${b.id}" aria-label="${esc(sty("close"))}"><span><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></span></button></div>`;
}
function wireStoryFloat(p) {
  const play = $("[data-stplay]", p), x = $("[data-stx]", p);
  const seen = (id) => { ls.set("storySeen", id); STY.range = id; renderCurrentTab(); };
  if (play) play.onclick = async () => { const id = play.dataset.stplay; await openTrainingStory(id); seen(id); };
  if (x) x.onclick = () => { seen(x.dataset.stx); toast(sty("kept")); };
}
// App start: only in the first week of a month is the history needed on My lessons.
function storyStart() {
  const today = styToday();
  if (Number(today.slice(8)) > AbStory.BALLOON_DAYS || (ls.get("storySeen", null) || "") >= AbStory.prevMonth(today.slice(0, 7))) return;
  loadHistory().then(() => { if (storyBalloon() && S.tab === "lessons") renderTab("lessons"); });
}
