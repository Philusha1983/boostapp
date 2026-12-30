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

/* Auto-Book — History dashboard (past events analytics + "Wrapped" story) */

function send(msg) { return new Promise(res => chrome.runtime.sendMessage(msg, res)); }
function pad(n) { return String(n).padStart(2, "0"); }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

const RTL_LANGS = ["he", "ar"];
const WDSHORT = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  he: ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "שבת"],
  ru: ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"],
  uk: ["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"],
  ar: ["أحد", "إثن", "ثلا", "أرب", "خمي", "جمع", "سبت"]
};
const WDFULL = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  he: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"],
  ru: ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"],
  uk: ["Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "П'ятниця", "Субота"],
  ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
};
const MONTHNAME = {
  en: ["January","February","March","April","May","June","July","August","September","October","November","December"],
  he: ["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"],
  ru: ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"],
  uk: ["Січень","Лютий","Березень","Квітень","Травень","Червень","Липень","Серпень","Вересень","Жовтень","Листопад","Грудень"],
  ar: ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"]
};

const I18N = {
  en: {
    sync_checking: "Checking for new lessons…", sync_new1: "1 new lesson added", sync_newN: "{n} new lessons added", sync_failed: "Couldn't check for new lessons. Showing saved history.", new_badge: "New",
    title: "Past Events", refresh: "↻ Refresh", refreshing: "↻ Refreshing…",
    resync: "Resync all history", resyncing: "Resyncing…",
    loading: "Loading your class history…",
    empty: "No class history found yet.", emptyHint: "Open BoostApp Home once to sync, then refresh this page.",
    emptyAuth: "Couldn't confirm you're signed in while syncing.", emptyAuthHint: "Keep a BoostApp tab open and signed in, then click Resync all history.",
    emptyNetwork: "Syncing kept timing out.", emptyNetworkHint: "Check your connection, keep a BoostApp tab open, then click Resync all history.",
    viewDashboard: "Dashboard", viewStory: "Story", viewCompare: "Compare",
    viewHealth: "Health",
    health_type: "Lesson types · 90 days", health_recent: "Each lesson",
    health_tCount1: "1 lesson", health_openHintTap: "Tap a lesson to see its heart-rate curve.", health_tCount: "{n} lessons", health_tPlans: "{n} with a plan", health_noPlanShort: "no plan", health_betaPhone: "Heart rate per lesson (Fitbit) comes in a later beta.", health_connectPhone: "Connect Fitbit in Settings › Fitbit Air & health to see heart rate for every lesson.", health_effort: "Effort {n}",
    health_col_lessons: "Lessons", health_col_avg: "Avg heart rate", health_col_peak: "Highest heart rate", health_col_zoneMin: "Time in the zone", health_col_azm: "Effort score",
    health_zoneMinTip: "Average minutes per lesson with your heart rate raised (Fitbit's fat-burn, cardio or peak zones).",
    health_azmTip: "Fitbit's Active Zone Minutes, averaged per lesson: 1 point per minute in fat-burn, 2 per minute in cardio or peak. The same number the Google Health app shows — it can be higher than the lesson length.",
    health_notConnected: "Heart rate per lesson comes from Fitbit sync.", health_notConnectedHint: "Connect it in the extension popup → Settings → Fitbit sync, then come back here.",
    health_col_withPlan: "With a plan", health_col_worksMost: "Works most",
    health_noPlan: "No plan saved", health_openHintPlan: "Open a lesson to see the muscles it worked.",
    health_noPlansYet: "Workout plans are saved from the day of each lesson onward — the studio replaces them daily, so past ones can't be fetched. Muscles will appear here after your next lesson.",
    health_connectInvite: "Connect a tracker in the extension popup → Settings to add heart rate, zones and steps to every lesson here.",
    health_loading: "Getting your tracker's numbers for recent lessons…", health_more: "Load {n} older lessons",
    health_noData: "Tracker wasn't recording", health_pending: "Not loaded yet", health_empty: "No attended lessons in the last 90 days.",
    health_avg: "♥ {n} bpm avg", health_peak: "▲ {n} bpm top", health_zone: "🔥 {n} min in the zone", health_steps: "👣 {n} steps",
    health_zoneTip: "Minutes your heart rate was raised: {f} fat-burn · {c} cardio · {p} peak",
    health_minUnit: "min",
    health_note: "Measured by your tracker over each lesson's {m} minutes. Stored only in this browser — never included in share images, CSV or the shareable history.",
    health_openHint: "Click a lesson to see its heart-rate curve.",
    health_z_light: "Light", health_z_moderate: "Moderate", health_z_vigorous: "Vigorous", health_z_peak: "Peak",
    health_traceLoading: "Loading heart rate…", health_traceNone: "No heart-rate readings for this lesson.", health_traceErr: "Couldn't load the heart rate: {e}",
    health_ageBasis: "Zones use age {a} and your resting heart rate from Google Health.", health_ageChange: "Change",
    health_agePrompt: "Add your age to colour the curve by heart-rate zone (stays in this browser):", health_ageSave: "Save", health_agePh: "Age",
    health_restNote: "Resting {r} bpm", health_zoneTime: "{z} {n} min",
    parts_warm: "Warm-up", parts_exp: "Experimental", parts_est: "Parts are estimated from your heart rate — drag an edge to where it really was.", parts_fixed: "Parts placed by you.", parts_reset: "Back to estimate", parts_plan: "Workout plan", parts_between: "between parts", parts_round: "round {r}", parts_work: "work", parts_rest: "rest", parts_self: "self-paced", parts_clock: "clock-driven",
    health_calBasis: "Zones are matched to your Fitbit zones (max heart rate ≈ {m} bpm, fitted from {n} lessons) and that day\u2019s resting heart rate.",
    shareImg: "🖼️ Share image", exportCsv: "⬇️ Export CSV",
    stat_total: "Classes attended", stat_thisMonth: "This month",
    stats_thisSelection: "Showing", stats_allTime: "All-time records",
    stat_currentStreak: "Current streak", stat_longestStreak: "Longest streak",
    stat_lateCancelRate: "Late-cancel rate", stat_months: "Months of history",
    stat_avgWeek: "Avg. classes / week", stat_bestMonth: "Best month ever",
    stat_avgGap: "Avg. days between classes", stat_variety: "Class types tried",
    stat_hours: "Est. hours trained", weeks: "{n} wk", days: "{n}d",
    section_weekday: "Most active day of week", section_type: "By class type",
    section_teacher: "By teacher", section_trend: "Classes per month", section_heatmap: "Attendance calendar",
    section_punchcard: "By hour & day", section_growth: "Your journey (cumulative)",
    section_consistency: "Consistency", section_consistency_hint: "Share of weeks with at least one class since your first",
    section_breakdown: "Your training breakdown", growth_caption: "{n} classes since {since} — averaging {avg} a week.",
    shareTpl_wrapped: "Summary card", shareTpl_streak: "Streak card", shareTpl_badges: "Badges card", shareTpl_weekday: "Weekday card",
    section_badges: "Achievements", section_insights: "For you", section_filters: "Filter",
    noTeacher: "(no teacher listed)", backfillNote: "Still gathering older months in the background — refresh in a bit for the full picture.",
    memberSince: "Training with us since {m}",
    filter_all: "All time", filter_year: "This year", filter_3m: "Last 3 months", filter_month: "This month",
    filter_rangeLabel: "Range", filter_typeLabel: "Class type", filter_teacherLabel: "Teacher",
    badge_tapDetails: "Tap for details", badge_status_earned: "🎉 Unlocked!", badge_status_progress: "{pct}% of the way there",
    insight_addSuggest: "You've attended <b>{cls}</b> with {teacher} on {day}s at {time} {n} times, but it isn't on your watchlist.",
    insight_addBtn: "+ Add to watchlist", insight_added: "✓ Added",
    insight_balance: "You still have <b>{r}</b> session(s) left on {name} this month — don't let them go to waste.",
    insight_lateCancel: "You've late-cancelled <b>{cls}</b> {day}s at {time} {n} times ({p}% of the time).",
    insight_pauseBtn: "Pause this slot", insight_paused: "✓ Paused",
    insight_none: "You're all caught up — nothing needs your attention right now. 🎉",
    highlight_signature: "<b>{cls}</b> {day}s at {time} with {teacher} is basically your signature session — {n} times and counting.",
    highlight_momentumUp: "You're on a roll — averaging <b>{pct}%</b> more classes than usual lately. 🔥",
    highlight_momentumDown: "Pace has eased off a bit lately — about {pct}% below your usual average. No worries, life happens.",
    highlight_momentumSteady: "Right on pace — you're keeping your usual rhythm of about <b>{avg}</b> classes a week.",
    highlight_milestone: "Just <b>{n}</b> more class(es) to unlock \"{badge}\".",
    highlight_milestoneRatio: "You're <b>{pct}%</b> of the way to unlocking \"{badge}\".",
    highlight_allBadges: "You've unlocked every achievement so far — incredible consistency! 🏆",
    highlight_planUsage: "You've got <b>{r}</b> session(s) left on {name} this month.",
    highlight_streak: "You're on a <b>{n}</b>-week streak right now — your best ever is {best}.",
    highlight_bestStreak: "Your personal best is a <b>{best}</b>-week streak — time to beat it?",
    highlight_getStarted: "Your training story is just getting started — keep showing up and the stats will follow. 👋",
    badge_streak4_t: "4-Week Streak", badge_streak4_d: "Attend at least once a week for 4 weeks straight",
    badge_streak8_t: "8-Week Streak", badge_streak8_d: "Keep it up for 8 weeks straight",
    badge_streak16_t: "16-Week Streak", badge_streak16_d: "Four months, every single week",
    badge_c25_t: "25 Classes", badge_c25_d: "Attend 25 classes",
    badge_c50_t: "50 Classes", badge_c50_d: "Attend 50 classes",
    badge_c100_t: "Century Club", badge_c100_d: "Attend 100 classes",
    badge_early_t: "Early Bird", badge_early_d: "10 classes before 8:00",
    badge_night_t: "Night Owl", badge_night_d: "10 classes at 19:00 or later",
    badge_variety_t: "Variety Seeker", badge_variety_d: "Try 3 different class types",
    badge_consistency_t: "Consistency Champion", badge_consistency_d: "Attend in 75% of weeks since your first class",
    persona_regular: "The {day} Regular", persona_devotee: "The {day} {type} Devotee",
    persona_tier0: "Just getting started", persona_tier1: "Building momentum",
    persona_tier2: "Seriously consistent", persona_tier3: "Absolute machine",
    compare_period: "Period", compare_thisMonth: "This month", compare_lastMonth: "Last month",
    compare_thisYear: "This year", compare_lastYear: "Last year",
    compare_classes: "Classes attended", compare_lateCancelRate: "Late-cancel rate",
    compare_avgWeek: "Avg / week", compare_topType: "Top class type", compare_topTeacher: "Top teacher",
    story_welcome: "Hey {name} 👋", story_welcome_sub: "Let's look back at your training journey.",
    story_total: "{n} classes attended", story_total_sub: "That's about {h} hours on the floor (estimated).",
    story_day: "{day} is your day", story_day_sub: "{n} classes — more than any other day of the week.",
    story_teacher_eyebrow: "You trained the most with", story_teacher_sub: "{n} sessions together.",
    story_streak: "{n}-week streak", story_streak_sub: "Your longest run without missing a week.",
    story_persona_eyebrow: "Your training persona", story_badges: "{n}/{total} achievements unlocked",
    story_share_title: "Thanks for training with us!", story_share_sub: "Download a card to remember this by.",
    story_next: "Next →", story_prev: "← Back", story_done: "Done", story_close: "✕",
    noData: "Not enough data yet for this view."
  },
  he: {
    sync_checking: "בודק אם יש שיעורים חדשים…", sync_new1: "נוסף שיעור חדש", sync_newN: "נוספו {n} שיעורים חדשים", sync_failed: "לא הצלחנו לבדוק שיעורים חדשים. מוצגת ההיסטוריה השמורה.", new_badge: "חדש",
    title: "שיעורים קודמים", refresh: "↻ רענן", refreshing: "↻ מרענן…",
    resync: "סנכרן מחדש היסטוריה", resyncing: "מסנכרן…",
    loading: "טוען היסטוריית שיעורים…",
    empty: "לא נמצאה היסטוריית שיעורים.", emptyHint: "פתח את דף הבית של BoostApp לסנכרון, ואז רענן דף זה.",
    emptyAuth: "לא הצלחנו לוודא שאתם מחוברים במהלך הסנכרון.", emptyAuthHint: "השאירו כרטיסייה של BoostApp פתוחה כשאתם מחוברים, ואז לחצו על סנכרון מלא מחדש.",
    emptyNetwork: "הסנכרון נתקל שוב ושוב בזמן המתנה שפג.", emptyNetworkHint: "בדקו את החיבור לאינטרנט, השאירו כרטיסייה של BoostApp פתוחה, ואז לחצו על סנכרון מלא מחדש.",
    viewDashboard: "לוח בקרה", viewStory: "סיפור", viewCompare: "השוואה",
    viewHealth: "בריאות",
    health_type: "סוגי שיעורים · 90 יום", health_recent: "כל שיעור",
    health_tCount1: "שיעור 1", health_openHintTap: "הקישו על שיעור כדי לראות את גרף הדופק שלו.", health_tCount: "{n} שיעורים", health_tPlans: "{n} עם תוכנית", health_noPlanShort: "אין תוכנית", health_betaPhone: "דופק לכל שיעור (Fitbit) יגיע בבטא מאוחרת יותר.", health_connectPhone: "חברו את Fitbit בהגדרות › Fitbit Air ובריאות כדי לראות דופק לכל שיעור.", health_effort: "מאמץ {n}",
    health_col_lessons: "שיעורים", health_col_avg: "דופק ממוצע", health_col_peak: "דופק הכי גבוה", health_col_zoneMin: "זמן באזור המאמץ", health_col_azm: "ציון מאמץ",
    health_zoneMinTip: "ממוצע הדקות בשיעור שבהן הדופק היה מוגבר (אזורי שריפת שומן, קרדיו או שיא של Fitbit).",
    health_azmTip: "דקות אזור פעיל של Fitbit, ממוצע לשיעור: נקודה לכל דקה בשריפת שומן, 2 לכל דקה בקרדיו או בשיא. אותו מספר שמופיע באפליקציית Google Health — הוא יכול להיות גבוה מאורך השיעור.",
    health_notConnected: "הדופק לכל שיעור מגיע מסנכרון Fitbit.", health_notConnectedHint: "חברו אותו בחלון התוסף ← הגדרות ← סנכרון Fitbit, וחזרו לכאן.",
    health_col_withPlan: "עם תוכנית", health_col_worksMost: "הכי מפעיל",
    health_noPlan: "לא נשמרה תוכנית", health_openHintPlan: "פתחו שיעור כדי לראות אילו שרירים הוא הפעיל.",
    health_noPlansYet: "תוכניות אימון נשמרות מיום השיעור והלאה — הסטודיו מחליף אותן כל יום, ולכן אי אפשר למשוך תוכניות ישנות. השרירים יופיעו כאן אחרי השיעור הבא שלכם.",
    health_connectInvite: "חברו מד כושר בחלון התוסף ← הגדרות כדי להוסיף כאן דופק, אזורי מאמץ וצעדים לכל שיעור.",
    health_loading: "מביא את נתוני הצמיד לשיעורים האחרונים…", health_more: "טען עוד {n} שיעורים קודמים",
    health_noData: "הצמיד לא מדד", health_pending: "עוד לא נטען", health_empty: "אין שיעורים שהשתתפתם בהם ב‑90 הימים האחרונים.",
    health_avg: "♥ {n} דופק ממוצע", health_peak: "▲ {n} דופק שיא", health_zone: "🔥 {n} דק׳ באזור המאמץ", health_steps: "👣 {n} צעדים",
    health_zoneTip: "דקות עם דופק מוגבר: {f} שריפת שומן · {c} קרדיו · {p} שיא",
    health_minUnit: "דק׳",
    health_note: "נמדד על ידי הצמיד לאורך {m} הדקות של כל שיעור. נשמר רק בדפדפן הזה — לא נכלל בתמונות שיתוף, ב‑CSV או בהיסטוריה המשותפת.",
    health_openHint: "לחצו על שיעור כדי לראות את גרף הדופק שלו.",
    health_z_light: "קל", health_z_moderate: "בינוני", health_z_vigorous: "מאומץ", health_z_peak: "שיא",
    health_traceLoading: "טוען דופק…", health_traceNone: "אין מדידות דופק לשיעור הזה.", health_traceErr: "לא ניתן לטעון את הדופק: {e}",
    health_ageBasis: "האזורים מחושבים לפי גיל {a} והדופק במנוחה שלך מ‑Google Health.", health_ageChange: "שינוי",
    health_agePrompt: "הוסיפו את הגיל כדי לצבוע את הגרף לפי אזורי דופק (נשמר רק בדפדפן הזה):", health_ageSave: "שמירה", health_agePh: "גיל",
    health_restNote: "במנוחה {r}", health_zoneTime: "{z} {n} דק׳",
    parts_warm: "חימום", parts_exp: "ניסיוני", parts_est: "החלקים מוערכים לפי הדופק — גררו קצה למקום האמיתי.", parts_fixed: "החלקים מוקמו על ידך.", parts_reset: "חזרה להערכה", parts_plan: "תוכנית האימון", parts_between: "בין חלקים", parts_round: "סבב {r}", parts_work: "עבודה", parts_rest: "מנוחה", parts_self: "בקצב אישי", parts_clock: "לפי שעון",
    health_calBasis: "האזורים מותאמים לאזורי ה‑Fitbit שלך (דופק מרבי ≈ {m}, מחושב מ‑{n} שיעורים) ולדופק במנוחה של אותו יום.",
    shareImg: "🖼️ שתף תמונה", exportCsv: "⬇️ ייצוא CSV",
    stat_total: "שיעורים שהגעת אליהם", stat_thisMonth: "החודש",
    stats_thisSelection: "מציג נתונים עבור", stats_allTime: "שיאים כלליים",
    stat_currentStreak: "רצף נוכחי", stat_longestStreak: "הרצף הארוך ביותר",
    stat_lateCancelRate: "אחוז ביטולים מאוחרים", stat_months: "חודשי היסטוריה",
    stat_avgWeek: "ממוצע שיעורים לשבוע", stat_bestMonth: "החודש הכי פעיל",
    stat_avgGap: "ממוצע ימים בין שיעורים", stat_variety: "סוגי שיעורים שניסית",
    stat_hours: "שעות אימון משוערות", weeks: "{n} שב'", days: "{n} ימ'",
    section_weekday: "היום הפעיל ביותר בשבוע", section_type: "לפי סוג שיעור",
    section_teacher: "לפי מדריך/ה", section_trend: "שיעורים לחודש", section_heatmap: "לוח נוכחות",
    section_punchcard: "לפי שעה ויום", section_growth: "המסע שלך (מצטבר)",
    section_consistency: "עקביות", section_consistency_hint: "אחוז השבועות עם לפחות שיעור אחד מאז השיעור הראשון",
    section_breakdown: "פירוט האימונים שלך", growth_caption: "{n} שיעורים מאז {since} — בממוצע {avg} בשבוע.",
    shareTpl_wrapped: "כרטיס סיכום", shareTpl_streak: "כרטיס רצף", shareTpl_badges: "כרטיס הישגים", shareTpl_weekday: "כרטיס יום בשבוע",
    section_badges: "הישגים", section_insights: "בשבילך", section_filters: "סינון",
    noTeacher: "(לא צוין מדריך)", backfillNote: "עדיין אוסף חודשים ישנים יותר ברקע — רענן בעוד רגע לתמונה מלאה.",
    memberSince: "מתאמן/ת איתנו מאז {m}",
    filter_all: "כל הזמן", filter_year: "השנה", filter_3m: "3 חודשים אחרונים", filter_month: "החודש",
    filter_rangeLabel: "טווח", filter_typeLabel: "סוג שיעור", filter_teacherLabel: "מדריך/ה",
    badge_tapDetails: "הקש/י לפרטים", badge_status_earned: "🎉 נפתח!", badge_status_progress: "{pct}% בדרך להשגה",
    insight_addSuggest: "הגעת ל-<b>{cls}</b> עם {teacher} בימי {day} בשעה {time} {n} פעמים, אך זה לא ברשימת המעקב שלך.",
    insight_addBtn: "+ הוסף למעקב", insight_added: "✓ נוסף",
    insight_balance: "נשארו לך <b>{r}</b> שיעור/ים במנוי {name} החודש — כדאי לנצל.",
    insight_lateCancel: "ביטלת באיחור את <b>{cls}</b> בימי {day} בשעה {time} {n} פעמים ({p}% מהפעמים).",
    insight_pauseBtn: "השהה משבצת זו", insight_paused: "✓ הושהה",
    insight_none: "הכל מסודר — אין כרגע דבר שדורש תשומת לב. 🎉",
    highlight_signature: "<b>{cls}</b> בימי {day} בשעה {time} עם {teacher} הפך כמעט למפגש קבוע שלך — {n} פעמים עד כה.",
    highlight_momentumUp: "אתם בתנופה — בממוצע <b>{pct}%</b> יותר שיעורים מהרגיל לאחרונה. 🔥",
    highlight_momentumDown: "הקצב ירד קצת לאחרונה — בערך {pct}% מתחת לממוצע הרגיל שלכם. לא נורא, קורה.",
    highlight_momentumSteady: "בדיוק בקצב — אתם שומרים על השגרה הרגילה של כ-<b>{avg}</b> שיעורים בשבוע.",
    highlight_milestone: "עוד <b>{n}</b> שיעור/ים ותפתחו את \"{badge}\".",
    highlight_milestoneRatio: "עברתם <b>{pct}%</b> מהדרך לפתיחת \"{badge}\".",
    highlight_allBadges: "פתחתם את כל ההישגים עד כה — עקביות מדהימה! 🏆",
    highlight_planUsage: "נשארו לכם <b>{r}</b> שיעור/ים במנוי {name} החודש.",
    highlight_streak: "אתם ברצף של <b>{n}</b> שבועות כרגע — השיא שלכם הוא {best}.",
    highlight_bestStreak: "השיא האישי שלכם הוא רצף של <b>{best}</b> שבועות — הזמן לשבור אותו?",
    highlight_getStarted: "המסע שלכם רק מתחיל — המשיכו להגיע והנתונים יבואו. 👋",
    badge_streak4_t: "רצף 4 שבועות", badge_streak4_d: "הגעה לפחות פעם בשבוע במשך 4 שבועות רצופים",
    badge_streak8_t: "רצף 8 שבועות", badge_streak8_d: "המשך כך במשך 8 שבועות רצופים",
    badge_streak16_t: "רצף 16 שבועות", badge_streak16_d: "ארבעה חודשים, כל שבוע",
    badge_c25_t: "25 שיעורים", badge_c25_d: "הגעה ל-25 שיעורים",
    badge_c50_t: "50 שיעורים", badge_c50_d: "הגעה ל-50 שיעורים",
    badge_c100_t: "מועדון המאה", badge_c100_d: "הגעה ל-100 שיעורים",
    badge_early_t: "ציפור מוקדמת", badge_early_d: "10 שיעורים לפני השעה 8:00",
    badge_night_t: "ינשוף לילה", badge_night_d: "10 שיעורים בשעה 19:00 או אחריה",
    badge_variety_t: "מחפש/ת גיוון", badge_variety_d: "נסה/י 3 סוגי שיעורים שונים",
    badge_consistency_t: "אלוף/ת עקביות", badge_consistency_d: "הגעה ב-75% מהשבועות מאז השיעור הראשון",
    persona_regular: "הקבוע/ה של יום {day}", persona_devotee: "חסיד/ת {type} של יום {day}",
    persona_tier0: "רק מתחיל/ה", persona_tier1: "בונה תאוצה",
    persona_tier2: "עקבי/ת ברצינות", persona_tier3: "מכונה של ממש",
    compare_period: "תקופה", compare_thisMonth: "החודש", compare_lastMonth: "החודש שעבר",
    compare_thisYear: "השנה", compare_lastYear: "השנה שעברה",
    compare_classes: "שיעורים שנוצלו", compare_lateCancelRate: "אחוז ביטולים מאוחרים",
    compare_avgWeek: "ממוצע לשבוע", compare_topType: "סוג השיעור המוביל", compare_topTeacher: "המדריך/ה המוביל/ה",
    story_welcome: "היי {name} 👋", story_welcome_sub: "בואו נסתכל אחורה על מסע האימונים שלך.",
    story_total: "{n} שיעורים הושלמו", story_total_sub: "זה בערך {h} שעות אימון (משוער).",
    story_day: "יום {day} הוא היום שלך", story_day_sub: "{n} שיעורים — יותר מכל יום אחר בשבוע.",
    story_teacher_eyebrow: "התאמנת הכי הרבה עם", story_teacher_sub: "{n} מפגשים משותפים.",
    story_streak: "רצף של {n} שבועות", story_streak_sub: "הרצף הארוך ביותר שלך ללא החמצת שבוע.",
    story_persona_eyebrow: "פרופיל האימונים שלך", story_badges: "{n}/{total} הישגים נפתחו",
    story_share_title: "תודה שהתאמנת איתנו!", story_share_sub: "הורד/י כרטיס לזיכרון.",
    story_next: "הבא ←", story_prev: "→ הקודם", story_done: "סיום", story_close: "✕",
    noData: "אין עדיין מספיק נתונים לתצוגה זו."
  },
  ru: {
    sync_checking: "Проверяем новые занятия…", sync_new1: "Добавлено 1 новое занятие", sync_newN: "Новых занятий: {n}", sync_failed: "Не удалось проверить новые занятия. Показана сохранённая история.", new_badge: "Новое",
    title: "Прошедшие занятия", refresh: "↻ Обновить", refreshing: "↻ Обновление…",
    resync: "Пересинхронизировать историю", resyncing: "Синхронизация…",
    loading: "Загрузка истории занятий…",
    empty: "История занятий пока не найдена.", emptyHint: "Откройте главную страницу BoostApp для синхронизации, затем обновите страницу.",
    emptyAuth: "Не удалось подтвердить вход в аккаунт во время синхронизации.", emptyAuthHint: "Оставьте вкладку BoostApp открытой и войдите в аккаунт, затем нажмите «Пересинхронизировать историю».",
    emptyNetwork: "Синхронизация постоянно превышала время ожидания.", emptyNetworkHint: "Проверьте соединение, оставьте вкладку BoostApp открытой, затем нажмите «Пересинхронизировать историю».",
    viewDashboard: "Дашборд", viewStory: "История", viewCompare: "Сравнение",
    viewHealth: "Здоровье",
    health_type: "Типы занятий · 90 дней", health_recent: "Каждое занятие",
    health_tCount1: "1 занятие", health_openHintTap: "Нажмите на занятие, чтобы увидеть график пульса.", health_tCount: "занятий: {n}", health_tPlans: "с планом: {n}", health_noPlanShort: "нет плана", health_betaPhone: "Пульс по каждому занятию (Fitbit) появится в следующей бете.", health_connectPhone: "Подключите Fitbit в Настройки › Fitbit Air и здоровье, чтобы видеть пульс каждого занятия.", health_effort: "Нагрузка {n}",
    health_col_lessons: "Занятия", health_col_avg: "Средний пульс", health_col_peak: "Самый высокий пульс", health_col_zoneMin: "Время в зоне", health_col_azm: "Баллы нагрузки",
    health_zoneMinTip: "Сколько минут за занятие в среднем пульс был повышен (зоны Fitbit: жиросжигание, кардио, пик).",
    health_azmTip: "Минуты в активных зонах Fitbit в среднем за занятие: 1 балл за минуту жиросжигания, 2 — за минуту кардио или пика. То же число, что в приложении Google Health; может быть больше длительности занятия.",
    health_notConnected: "Пульс по занятиям берётся из синхронизации с Fitbit.", health_notConnectedHint: "Подключите её в окне расширения → Настройки → Синхронизация с Fitbit и вернитесь сюда.",
    health_col_withPlan: "С планом", health_col_worksMost: "Больше всего работает",
    health_noPlan: "План не сохранён", health_openHintPlan: "Откройте занятие, чтобы увидеть, какие мышцы оно нагрузило.",
    health_noPlansYet: "Планы тренировок сохраняются начиная со дня занятия — студия заменяет их каждый день, поэтому прошлые получить нельзя. Мышцы появятся здесь после вашего следующего занятия.",
    health_connectInvite: "Подключите трекер в окне расширения → Настройки, чтобы добавить сюда пульс, зоны и шаги для каждого занятия.",
    health_loading: "Получаем данные трекера для недавних занятий…", health_more: "Загрузить ещё {n} прошлых занятий",
    health_noData: "Трекер не записывал", health_pending: "Ещё не загружено", health_empty: "За последние 90 дней посещённых занятий нет.",
    health_avg: "♥ {n} уд/мин в среднем", health_peak: "▲ {n} уд/мин макс.", health_zone: "🔥 {n} мин в зоне", health_steps: "👣 {n} шагов",
    health_zoneTip: "Минуты с повышенным пульсом: {f} жиросжигание · {c} кардио · {p} пик",
    health_minUnit: "мин",
    health_note: "Измерено трекером за {m} минут каждого занятия. Хранится только в этом браузере — не попадает в картинки для публикации, CSV и общую историю.",
    health_openHint: "Нажмите на занятие, чтобы увидеть график пульса.",
    health_z_light: "Лёгкая", health_z_moderate: "Умеренная", health_z_vigorous: "Интенсивная", health_z_peak: "Пик",
    health_traceLoading: "Загружаем пульс…", health_traceNone: "Для этого занятия нет данных пульса.", health_traceErr: "Не удалось загрузить пульс: {e}",
    health_ageBasis: "Зоны рассчитаны по возрасту {a} и вашему пульсу в покое из Google Health.", health_ageChange: "Изменить",
    health_agePrompt: "Укажите возраст, чтобы раскрасить график по пульсовым зонам (хранится только в этом браузере):", health_ageSave: "Сохранить", health_agePh: "Возраст",
    health_restNote: "В покое {r}", health_zoneTime: "{z} {n} мин",
    parts_warm: "Разминка", parts_exp: "Эксперимент", parts_est: "Части оценены по пульсу — перетащите край туда, где он был на самом деле.", parts_fixed: "Части расставлены вами.", parts_reset: "Вернуть оценку", parts_plan: "План тренировки", parts_between: "между частями", parts_round: "раунд {r}", parts_work: "работа", parts_rest: "отдых", parts_self: "в своём темпе", parts_clock: "по таймеру",
    health_calBasis: "Зоны подогнаны под ваши зоны Fitbit (макс. пульс ≈ {m}, по {n} занятиям) и пульс в покое в тот день.",
    shareImg: "🖼️ Поделиться", exportCsv: "⬇️ Экспорт CSV",
    stat_total: "Посещено занятий", stat_thisMonth: "В этом месяце",
    stats_thisSelection: "Показано за", stats_allTime: "Общие показатели",
    stat_currentStreak: "Текущая серия", stat_longestStreak: "Самая длинная серия",
    stat_lateCancelRate: "Доля поздних отмен", stat_months: "Месяцев истории",
    stat_avgWeek: "Среднее в неделю", stat_bestMonth: "Лучший месяц",
    stat_avgGap: "Средний интервал (дней)", stat_variety: "Испробовано типов занятий",
    stat_hours: "Оценка часов тренировок", weeks: "{n} нед.", days: "{n} дн.",
    section_weekday: "Самый активный день недели", section_type: "По типу занятия",
    section_teacher: "По тренеру", section_trend: "Занятий в месяц", section_heatmap: "Календарь посещений",
    section_punchcard: "По часу и дню", section_growth: "Ваш путь (накопительно)",
    section_consistency: "Постоянство", section_consistency_hint: "Доля недель хотя бы с одним занятием с первого раза",
    section_breakdown: "Разбивка тренировок", growth_caption: "{n} занятий с {since} — в среднем {avg} в неделю.",
    shareTpl_wrapped: "Карточка сводки", shareTpl_streak: "Карточка серии", shareTpl_badges: "Карточка достижений", shareTpl_weekday: "Карточка дня недели",
    section_badges: "Достижения", section_insights: "Для вас", section_filters: "Фильтр",
    noTeacher: "(тренер не указан)", backfillNote: "Всё ещё собираем более старые месяцы в фоне — обновите позже.",
    memberSince: "С нами с {m}",
    filter_all: "Всё время", filter_year: "Этот год", filter_3m: "Последние 3 месяца", filter_month: "Этот месяц",
    filter_rangeLabel: "Период", filter_typeLabel: "Тип занятия", filter_teacherLabel: "Тренер",
    badge_tapDetails: "Нажмите для деталей", badge_status_earned: "🎉 Открыто!", badge_status_progress: "Пройдено {pct}%",
    insight_addSuggest: "Вы посещали <b>{cls}</b> с {teacher} по {day}м в {time} {n} раз, но этого нет в списке отслеживания.",
    insight_addBtn: "+ Добавить", insight_added: "✓ Добавлено",
    insight_balance: "У вас осталось <b>{r}</b> занятий по абонементу {name} в этом месяце.",
    insight_lateCancel: "Вы поздно отменяли <b>{cls}</b> по {day}м в {time} {n} раз ({p}%).",
    insight_pauseBtn: "Приостановить", insight_paused: "✓ Приостановлено",
    insight_none: "Всё в порядке — сейчас ничего не требует внимания. 🎉",
    highlight_signature: "<b>{cls}</b> по {day}м в {time} с {teacher} стало вашим коронным занятием — уже {n} раз.",
    highlight_momentumUp: "Вы набираете обороты — в среднем на <b>{pct}%</b> больше занятий, чем обычно. 🔥",
    highlight_momentumDown: "Темп немного снизился — примерно на {pct}% ниже обычного среднего. Ничего страшного.",
    highlight_momentumSteady: "Ровный темп — вы держите свой обычный ритм примерно <b>{avg}</b> занятий в неделю.",
    highlight_milestone: "Ещё <b>{n}</b> занятие(й) до открытия \"{badge}\".",
    highlight_milestoneRatio: "Вы прошли <b>{pct}%</b> пути к открытию \"{badge}\".",
    highlight_allBadges: "Вы открыли все достижения — невероятная стабильность! 🏆",
    highlight_planUsage: "У вас осталось <b>{r}</b> занятий по абонементу {name} в этом месяце.",
    highlight_streak: "Сейчас у вас серия <b>{n}</b> недель — ваш рекорд {best}.",
    highlight_bestStreak: "Ваш личный рекорд — серия из <b>{best}</b> недель — пора его побить?",
    highlight_getStarted: "Ваша история тренировок только начинается — продолжайте, и статистика появится. 👋",
    badge_streak4_t: "Серия 4 недели", badge_streak4_d: "Посещайте минимум раз в неделю 4 недели подряд",
    badge_streak8_t: "Серия 8 недель", badge_streak8_d: "Продолжайте 8 недель подряд",
    badge_streak16_t: "Серия 16 недель", badge_streak16_d: "Четыре месяца, каждую неделю",
    badge_c25_t: "25 занятий", badge_c25_d: "Посетите 25 занятий",
    badge_c50_t: "50 занятий", badge_c50_d: "Посетите 50 занятий",
    badge_c100_t: "Клуб сотни", badge_c100_d: "Посетите 100 занятий",
    badge_early_t: "Ранняя пташка", badge_early_d: "10 занятий до 8:00",
    badge_night_t: "Полуночник", badge_night_d: "10 занятий в 19:00 или позже",
    badge_variety_t: "Искатель разнообразия", badge_variety_d: "Попробуйте 3 разных типа занятий",
    badge_consistency_t: "Чемпион постоянства", badge_consistency_d: "Посещайте 75% недель с первого занятия",
    persona_regular: "Завсегдатай {day}", persona_devotee: "Преданный поклонник {type} по {day}м",
    persona_tier0: "Только начало", persona_tier1: "Набираете обороты",
    persona_tier2: "Серьёзно стабильны", persona_tier3: "Настоящая машина",
    compare_period: "Период", compare_thisMonth: "Этот месяц", compare_lastMonth: "Прошлый месяц",
    compare_thisYear: "Этот год", compare_lastYear: "Прошлый год",
    compare_classes: "Посещено занятий", compare_lateCancelRate: "Доля поздних отмен",
    compare_avgWeek: "Среднее в неделю", compare_topType: "Топ тип занятия", compare_topTeacher: "Топ тренер",
    story_welcome: "Привет, {name} 👋", story_welcome_sub: "Давайте оглянемся на ваш путь тренировок.",
    story_total: "{n} занятий посещено", story_total_sub: "Это около {h} часов тренировок (оценочно).",
    story_day: "{day} — ваш день", story_day_sub: "{n} занятий — больше, чем в любой другой день.",
    story_teacher_eyebrow: "Больше всего вы тренировались с", story_teacher_sub: "{n} совместных занятий.",
    story_streak: "Серия {n} недель", story_streak_sub: "Ваша самая длинная серия без пропуска недели.",
    story_persona_eyebrow: "Ваш тип тренирующегося", story_badges: "{n}/{total} достижений открыто",
    story_share_title: "Спасибо, что тренируетесь с нами!", story_share_sub: "Скачайте карточку на память.",
    story_next: "Далее →", story_prev: "← Назад", story_done: "Готово", story_close: "✕",
    noData: "Пока недостаточно данных для этого вида."
  },
  uk: {
    sync_checking: "Перевіряємо нові заняття…", sync_new1: "Додано 1 нове заняття", sync_newN: "Нових занять: {n}", sync_failed: "Не вдалося перевірити нові заняття. Показано збережену історію.", new_badge: "Нове",
    title: "Минулі заняття", refresh: "↻ Оновити", refreshing: "↻ Оновлення…",
    resync: "Пересинхронізувати історію", resyncing: "Синхронізація…",
    loading: "Завантаження історії занять…",
    empty: "Історію занять поки не знайдено.", emptyHint: "Відкрийте головну сторінку BoostApp для синхронізації, потім оновіть сторінку.",
    emptyAuth: "Не вдалося підтвердити вхід в акаунт під час синхронізації.", emptyAuthHint: "Залиште вкладку BoostApp відкритою та увійдіть в акаунт, потім натисніть «Пересинхронізувати історію».",
    emptyNetwork: "Синхронізація постійно перевищувала час очікування.", emptyNetworkHint: "Перевірте з'єднання, залиште вкладку BoostApp відкритою, потім натисніть «Пересинхронізувати історію».",
    viewDashboard: "Дашборд", viewStory: "Історія", viewCompare: "Порівняння",
    viewHealth: "Здоров'я",
    health_type: "Типи занять · 90 днів", health_recent: "Кожне заняття",
    health_tCount1: "1 заняття", health_openHintTap: "Натисніть на заняття, щоб побачити графік пульсу.", health_tCount: "занять: {n}", health_tPlans: "з планом: {n}", health_noPlanShort: "немає плану", health_betaPhone: "Пульс для кожного заняття (Fitbit) з'явиться в наступній беті.", health_connectPhone: "Підключіть Fitbit у Налаштування › Fitbit Air і здоров'я, щоб бачити пульс кожного заняття.", health_effort: "Навантаження {n}",
    health_col_lessons: "Заняття", health_col_avg: "Середній пульс", health_col_peak: "Найвищий пульс", health_col_zoneMin: "Час у зоні", health_col_azm: "Бали навантаження",
    health_zoneMinTip: "Скільки хвилин за заняття в середньому пульс був підвищений (зони Fitbit: спалювання жиру, кардіо, пік).",
    health_azmTip: "Хвилини в активних зонах Fitbit у середньому за заняття: 1 бал за хвилину спалювання жиру, 2 — за хвилину кардіо або піку. Те саме число, що в застосунку Google Health; може перевищувати тривалість заняття.",
    health_notConnected: "Пульс за заняттями береться із синхронізації з Fitbit.", health_notConnectedHint: "Підключіть її у вікні розширення → Налаштування → Синхронізація з Fitbit і поверніться сюди.",
    health_col_withPlan: "З планом", health_col_worksMost: "Найбільше працює",
    health_noPlan: "План не збережено", health_openHintPlan: "Відкрийте заняття, щоб побачити, які м'язи воно навантажило.",
    health_noPlansYet: "Плани тренувань зберігаються починаючи з дня заняття — студія замінює їх щодня, тож минулі отримати не можна. М'язи з'являться тут після вашого наступного заняття.",
    health_connectInvite: "Підключіть трекер у вікні розширення → Налаштування, щоб додати сюди пульс, зони та кроки для кожного заняття.",
    health_loading: "Отримуємо дані трекера для нещодавніх занять…", health_more: "Завантажити ще {n} минулих занять",
    health_noData: "Трекер не записував", health_pending: "Ще не завантажено", health_empty: "За останні 90 днів відвіданих занять немає.",
    health_avg: "♥ {n} уд/хв у середньому", health_peak: "▲ {n} уд/хв макс.", health_zone: "🔥 {n} хв у зоні", health_steps: "👣 {n} кроків",
    health_zoneTip: "Хвилини з підвищеним пульсом: {f} спалювання жиру · {c} кардіо · {p} пік",
    health_minUnit: "хв",
    health_note: "Виміряно трекером за {m} хвилин кожного заняття. Зберігається лише в цьому браузері — не потрапляє в картинки для поширення, CSV і спільну історію.",
    health_openHint: "Натисніть на заняття, щоб побачити графік пульсу.",
    health_z_light: "Легка", health_z_moderate: "Помірна", health_z_vigorous: "Інтенсивна", health_z_peak: "Пік",
    health_traceLoading: "Завантажуємо пульс…", health_traceNone: "Для цього заняття немає даних пульсу.", health_traceErr: "Не вдалося завантажити пульс: {e}",
    health_ageBasis: "Зони розраховано за віком {a} і вашим пульсом у спокої з Google Health.", health_ageChange: "Змінити",
    health_agePrompt: "Вкажіть вік, щоб розфарбувати графік за пульсовими зонами (зберігається лише в цьому браузері):", health_ageSave: "Зберегти", health_agePh: "Вік",
    health_restNote: "У спокої {r}", health_zoneTime: "{z} {n} хв",
    parts_warm: "Розминка", parts_exp: "Експеримент", parts_est: "Частини оцінено за пульсом — перетягніть край туди, де він був насправді.", parts_fixed: "Частини розставлено вами.", parts_reset: "Повернути оцінку", parts_plan: "План тренування", parts_between: "між частинами", parts_round: "раунд {r}", parts_work: "робота", parts_rest: "відпочинок", parts_self: "у своєму темпі", parts_clock: "за таймером",
    health_calBasis: "Зони підлаштовано під ваші зони Fitbit (макс. пульс ≈ {m}, за {n} заняттями) і пульс у спокої того дня.",
    shareImg: "🖼️ Поділитися", exportCsv: "⬇️ Експорт CSV",
    stat_total: "Відвідано занять", stat_thisMonth: "Цього місяця",
    stats_thisSelection: "Показано за", stats_allTime: "Загальні показники",
    stat_currentStreak: "Поточна серія", stat_longestStreak: "Найдовша серія",
    stat_lateCancelRate: "Частка пізніх скасувань", stat_months: "Місяців історії",
    stat_avgWeek: "Середнє на тиждень", stat_bestMonth: "Найкращий місяць",
    stat_avgGap: "Середній інтервал (днів)", stat_variety: "Випробувано типів занять",
    stat_hours: "Оцінка годин тренувань", weeks: "{n} тиж.", days: "{n} дн.",
    section_weekday: "Найактивніший день тижня", section_type: "За типом заняття",
    section_teacher: "За тренером", section_trend: "Занять на місяць", section_heatmap: "Календар відвідувань",
    section_punchcard: "За годиною і днем", section_growth: "Ваша подорож (накопичувально)",
    section_consistency: "Сталість", section_consistency_hint: "Частка тижнів з хоча б одним заняттям від першого разу",
    section_breakdown: "Розбивка тренувань", growth_caption: "{n} занять з {since} — у середньому {avg} на тиждень.",
    shareTpl_wrapped: "Картка підсумку", shareTpl_streak: "Картка серії", shareTpl_badges: "Картка досягнень", shareTpl_weekday: "Картка дня тижня",
    section_badges: "Досягнення", section_insights: "Для вас", section_filters: "Фільтр",
    noTeacher: "(тренера не вказано)", backfillNote: "Ще збираємо старіші місяці у фоні — оновіть трохи пізніше.",
    memberSince: "З нами з {m}",
    filter_all: "Весь час", filter_year: "Цей рік", filter_3m: "Останні 3 місяці", filter_month: "Цей місяць",
    filter_rangeLabel: "Період", filter_typeLabel: "Тип заняття", filter_teacherLabel: "Тренер",
    badge_tapDetails: "Натисніть для деталей", badge_status_earned: "🎉 Відкрито!", badge_status_progress: "Пройдено {pct}%",
    insight_addSuggest: "Ви відвідували <b>{cls}</b> з {teacher} по {day}ах о {time} {n} разів, але цього немає у списку відстеження.",
    insight_addBtn: "+ Додати", insight_added: "✓ Додано",
    insight_balance: "У вас залишилось <b>{r}</b> занять за абонементом {name} цього місяця.",
    insight_lateCancel: "Ви пізно скасовували <b>{cls}</b> по {day}ах о {time} {n} разів ({p}%).",
    insight_pauseBtn: "Призупинити", insight_paused: "✓ Призупинено",
    insight_none: "Все гаразд — зараз нічого не потребує уваги. 🎉",
    highlight_signature: "<b>{cls}</b> по {day}ах о {time} з {teacher} стало вашим фірмовим заняттям — вже {n} разів.",
    highlight_momentumUp: "Ви набираєте обертів — у середньому на <b>{pct}%</b> більше занять, ніж зазвичай. 🔥",
    highlight_momentumDown: "Темп трохи знизився останнім часом — приблизно на {pct}% нижче звичайного. Нічого страшного.",
    highlight_momentumSteady: "Рівний темп — ви тримаєте свій звичний ритм приблизно <b>{avg}</b> занять на тиждень.",
    highlight_milestone: "Ще <b>{n}</b> занять(тя) до відкриття \"{badge}\".",
    highlight_milestoneRatio: "Ви пройшли <b>{pct}%</b> шляху до відкриття \"{badge}\".",
    highlight_allBadges: "Ви відкрили всі досягнення — неймовірна стабільність! 🏆",
    highlight_planUsage: "У вас залишилось <b>{r}</b> занять за абонементом {name} цього місяця.",
    highlight_streak: "Зараз у вас серія <b>{n}</b> тижнів — ваш рекорд {best}.",
    highlight_bestStreak: "Ваш особистий рекорд — серія з <b>{best}</b> тижнів — час його побити?",
    highlight_getStarted: "Ваша тренувальна історія тільки починається — продовжуйте, і статистика з'явиться. 👋",
    badge_streak4_t: "Серія 4 тижні", badge_streak4_d: "Відвідуйте мінімум раз на тиждень 4 тижні поспіль",
    badge_streak8_t: "Серія 8 тижнів", badge_streak8_d: "Продовжуйте 8 тижнів поспіль",
    badge_streak16_t: "Серія 16 тижнів", badge_streak16_d: "Чотири місяці, кожен тиждень",
    badge_c25_t: "25 занять", badge_c25_d: "Відвідайте 25 занять",
    badge_c50_t: "50 занять", badge_c50_d: "Відвідайте 50 занять",
    badge_c100_t: "Клуб сотні", badge_c100_d: "Відвідайте 100 занять",
    badge_early_t: "Рання пташка", badge_early_d: "10 занять до 8:00",
    badge_night_t: "Нічна сова", badge_night_d: "10 занять о 19:00 або пізніше",
    badge_variety_t: "Шукач різноманіття", badge_variety_d: "Спробуйте 3 різних типи занять",
    badge_consistency_t: "Чемпіон сталості", badge_consistency_d: "Відвідуйте 75% тижнів з першого заняття",
    persona_regular: "Завсідник {day}", persona_devotee: "Відданий шанувальник {type} по {day}ах",
    persona_tier0: "Тільки початок", persona_tier1: "Набираєте оберти",
    persona_tier2: "Серйозно стабільні", persona_tier3: "Справжня машина",
    compare_period: "Період", compare_thisMonth: "Цей місяць", compare_lastMonth: "Минулий місяць",
    compare_thisYear: "Цей рік", compare_lastYear: "Минулий рік",
    compare_classes: "Відвідано занять", compare_lateCancelRate: "Частка пізніх скасувань",
    compare_avgWeek: "Середнє на тиждень", compare_topType: "Топ тип заняття", compare_topTeacher: "Топ тренер",
    story_welcome: "Привіт, {name} 👋", story_welcome_sub: "Погляньмо на вашу тренувальну подорож.",
    story_total: "{n} занять відвідано", story_total_sub: "Це приблизно {h} годин тренувань (орієнтовно).",
    story_day: "{day} — ваш день", story_day_sub: "{n} занять — більше, ніж будь-якого іншого дня.",
    story_teacher_eyebrow: "Найбільше ви тренувались з", story_teacher_sub: "{n} спільних занять.",
    story_streak: "Серія {n} тижнів", story_streak_sub: "Ваша найдовша серія без пропуску тижня.",
    story_persona_eyebrow: "Ваш тип тренувань", story_badges: "{n}/{total} досягнень відкрито",
    story_share_title: "Дякуємо, що тренуєтесь з нами!", story_share_sub: "Завантажте картку на пам'ять.",
    story_next: "Далі →", story_prev: "← Назад", story_done: "Готово", story_close: "✕",
    noData: "Поки що недостатньо даних для цього вигляду."
  },
  ar: {
    sync_checking: "جارٍ البحث عن حصص جديدة…", sync_new1: "أُضيفت حصة جديدة", sync_newN: "أُضيفت {n} حصص جديدة", sync_failed: "تعذّر البحث عن حصص جديدة. يُعرض السجل المحفوظ.", new_badge: "جديد",
    title: "الحصص السابقة", refresh: "↻ تحديث", refreshing: "↻ جارٍ التحديث…",
    resync: "إعادة مزامنة السجل بالكامل", resyncing: "جارٍ المزامنة…",
    loading: "جارٍ تحميل سجل الحصص…",
    empty: "لم يتم العثور على سجل حصص بعد.", emptyHint: "افتح الصفحة الرئيسية لـ BoostApp للمزامنة، ثم أعد تحميل هذه الصفحة.",
    emptyAuth: "تعذّر التأكد من تسجيل دخولك أثناء المزامنة.", emptyAuthHint: "أبقِ تبويب BoostApp مفتوحًا ومسجّلاً للدخول، ثم اضغط على إعادة مزامنة السجل بالكامل.",
    emptyNetwork: "استمرت المزامنة في تجاوز مهلة الانتظار.", emptyNetworkHint: "تحقق من اتصالك بالإنترنت، أبقِ تبويب BoostApp مفتوحًا، ثم اضغط على إعادة مزامنة السجل بالكامل.",
    viewDashboard: "لوحة التحكم", viewStory: "القصة", viewCompare: "مقارنة",
    viewHealth: "الصحة",
    health_type: "أنواع الدروس · 90 يومًا", health_recent: "كل درس",
    health_tCount1: "درس واحد", health_openHintTap: "اضغط على درس لرؤية منحنى نبضه.", health_tCount: "دروس: {n}", health_tPlans: "مع خطة: {n}", health_noPlanShort: "بلا خطة", health_betaPhone: "النبض لكل درس (Fitbit) سيأتي في إصدار بيتا لاحق.", health_connectPhone: "اربط Fitbit من الإعدادات › Fitbit Air والصحة لترى النبض لكل درس.", health_effort: "الجهد {n}",
    health_col_lessons: "الدروس", health_col_avg: "متوسط النبض", health_col_peak: "أعلى نبض", health_col_zoneMin: "الوقت في المنطقة", health_col_azm: "نقاط الجهد",
    health_zoneMinTip: "متوسط الدقائق في كل درس التي كان فيها نبضك مرتفعًا (مناطق Fitbit: حرق الدهون، القلب، الذروة).",
    health_azmTip: "دقائق المنطقة النشطة من Fitbit، بالمتوسط لكل درس: نقطة لكل دقيقة في حرق الدهون، ونقطتان لكل دقيقة في القلب أو الذروة. نفس الرقم في تطبيق Google Health — وقد يتجاوز مدة الدرس.",
    health_notConnected: "نبض القلب لكل درس يأتي من مزامنة Fitbit.", health_notConnectedHint: "فعّلها من نافذة الإضافة ← الإعدادات ← مزامنة Fitbit، ثم عد إلى هنا.",
    health_col_withPlan: "مع خطة", health_col_worksMost: "الأكثر عملًا",
    health_noPlan: "لم تُحفظ خطة", health_openHintPlan: "افتح درسًا لترى العضلات التي عمل عليها.",
    health_noPlansYet: "تُحفظ خطط التمرين ابتداءً من يوم الدرس — النادي يستبدلها يوميًا، لذا لا يمكن جلب الخطط السابقة. ستظهر العضلات هنا بعد درسك القادم.",
    health_connectInvite: "اربط جهاز تتبع من نافذة الإضافة ← الإعدادات لإضافة النبض والمناطق والخطوات لكل درس هنا.",
    health_loading: "جارٍ جلب بيانات السوار للدروس الأخيرة…", health_more: "تحميل {n} دروس سابقة",
    health_noData: "السوار لم يكن يسجّل", health_pending: "لم يُحمَّل بعد", health_empty: "لا دروس حضرتها في آخر 90 يومًا.",
    health_avg: "♥ {n} نبضة متوسط", health_peak: "▲ {n} نبضة أعلى", health_zone: "🔥 {n} دقيقة في المنطقة", health_steps: "👣 {n} خطوة",
    health_zoneTip: "دقائق بنبض مرتفع: {f} حرق دهون · {c} قلب · {p} ذروة",
    health_minUnit: "د",
    health_note: "قاسه السوار خلال {m} دقيقة من كل درس. يُحفظ في هذا المتصفح فقط — لا يدخل في صور المشاركة أو CSV أو السجل المشترك.",
    health_openHint: "انقر على درس لرؤية منحنى نبضه.",
    health_z_light: "خفيف", health_z_moderate: "معتدل", health_z_vigorous: "مكثف", health_z_peak: "ذروة",
    health_traceLoading: "جارٍ تحميل النبض…", health_traceNone: "لا قراءات نبض لهذا الدرس.", health_traceErr: "تعذّر تحميل النبض: {e}",
    health_ageBasis: "المناطق محسوبة حسب العمر {a} ونبضك أثناء الراحة من Google Health.", health_ageChange: "تغيير",
    health_agePrompt: "أضف عمرك لتلوين المنحنى حسب مناطق النبض (يُحفظ في هذا المتصفح فقط):", health_ageSave: "حفظ", health_agePh: "العمر",
    health_restNote: "راحة {r}", health_zoneTime: "{z} {n} د",
    parts_warm: "إحماء", parts_exp: "تجريبي", parts_est: "الأجزاء مُقدّرة من النبض — اسحب الحافة إلى مكانها الفعلي.", parts_fixed: "الأجزاء حددتها أنت.", parts_reset: "العودة للتقدير", parts_plan: "خطة التمرين", parts_between: "بين الأجزاء", parts_round: "جولة {r}", parts_work: "عمل", parts_rest: "راحة", parts_self: "بإيقاعك", parts_clock: "بالمؤقت",
    health_calBasis: "المناطق مطابقة لمناطق Fitbit لديك (أقصى نبض ≈ {m}، محسوب من {n} دروس) ونبض الراحة في ذلك اليوم.",
    shareImg: "🖼️ مشاركة صورة", exportCsv: "⬇️ تصدير CSV",
    stat_total: "الحصص التي حضرتها", stat_thisMonth: "هذا الشهر",
    stats_thisSelection: "يعرض", stats_allTime: "أرقام قياسية شاملة",
    stat_currentStreak: "التتابع الحالي", stat_longestStreak: "أطول تتابع",
    stat_lateCancelRate: "نسبة الإلغاء المتأخر", stat_months: "أشهر السجل",
    stat_avgWeek: "متوسط الحصص أسبوعيًا", stat_bestMonth: "أفضل شهر",
    stat_avgGap: "متوسط الأيام بين الحصص", stat_variety: "أنواع الحصص المجرّبة",
    stat_hours: "ساعات تدريب مقدّرة", weeks: "{n} أسبوع", days: "{n} يوم",
    section_weekday: "أكثر يوم نشاطًا بالأسبوع", section_type: "حسب نوع الحصة",
    section_teacher: "حسب المدرب", section_trend: "الحصص شهريًا", section_heatmap: "تقويم الحضور",
    section_punchcard: "حسب الساعة واليوم", section_growth: "رحلتك (تراكمي)",
    section_consistency: "الثبات", section_consistency_hint: "نسبة الأسابيع التي بها حصة واحدة على الأقل منذ أول حصة",
    section_breakdown: "تفصيل تدريباتك", growth_caption: "{n} حصة منذ {since} — بمعدل {avg} أسبوعيًا.",
    shareTpl_wrapped: "بطاقة الملخص", shareTpl_streak: "بطاقة التتابع", shareTpl_badges: "بطاقة الإنجازات", shareTpl_weekday: "بطاقة اليوم",
    section_badges: "الإنجازات", section_insights: "لك", section_filters: "تصفية",
    noTeacher: "(لم يُذكر مدرب)", backfillNote: "لا يزال يجمع أشهرًا أقدم في الخلفية — أعد التحديث بعد قليل.",
    memberSince: "تتدرب معنا منذ {m}",
    filter_all: "كل الوقت", filter_year: "هذا العام", filter_3m: "آخر 3 أشهر", filter_month: "هذا الشهر",
    filter_rangeLabel: "النطاق", filter_typeLabel: "نوع الحصة", filter_teacherLabel: "المدرب",
    badge_tapDetails: "اضغط للتفاصيل", badge_status_earned: "🎉 تم الفتح!", badge_status_progress: "{pct}% في الطريق",
    insight_addSuggest: "حضرت <b>{cls}</b> مع {teacher} أيام {day} الساعة {time} {n} مرات، لكنها ليست في قائمة المتابعة.",
    insight_addBtn: "+ إضافة للمتابعة", insight_added: "✓ تمت الإضافة",
    insight_balance: "لا يزال لديك <b>{r}</b> حصة/حصص في اشتراك {name} هذا الشهر.",
    insight_lateCancel: "ألغيت <b>{cls}</b> متأخرًا أيام {day} الساعة {time} {n} مرات ({p}%).",
    insight_pauseBtn: "إيقاف هذه الحصة مؤقتًا", insight_paused: "✓ متوقف",
    insight_none: "كل شيء تمام — لا يوجد ما يحتاج انتباهك الآن. 🎉",
    highlight_signature: "أصبحت <b>{cls}</b> أيام {day} الساعة {time} مع {teacher} حصتك المميزة — {n} مرة حتى الآن.",
    highlight_momentumUp: "أنت في تقدم — بمعدل <b>{pct}%</b> حصص أكثر من المعتاد مؤخرًا. 🔥",
    highlight_momentumDown: "تباطأت الوتيرة قليلًا مؤخرًا — أقل بحوالي {pct}% من متوسطك المعتاد. لا بأس بذلك.",
    highlight_momentumSteady: "بنفس الوتيرة — تحافظ على إيقاعك المعتاد بحوالي <b>{avg}</b> حصص أسبوعيًا.",
    highlight_milestone: "بقي <b>{n}</b> حصة/حصص لفتح \"{badge}\".",
    highlight_milestoneRatio: "أنجزت <b>{pct}%</b> من الطريق لفتح \"{badge}\".",
    highlight_allBadges: "لقد فتحت جميع الإنجازات حتى الآن — ثبات مذهل! 🏆",
    highlight_planUsage: "لا يزال لديك <b>{r}</b> حصة/حصص في اشتراك {name} هذا الشهر.",
    highlight_streak: "أنت في تتابع <b>{n}</b> أسبوعًا الآن — رقمك القياسي هو {best}.",
    highlight_bestStreak: "رقمك القياسي هو تتابع <b>{best}</b> أسبوعًا — حان وقت كسره؟",
    highlight_getStarted: "قصتك التدريبية بدأت للتو — استمر في الحضور وستظهر الإحصائيات. 👋",
    badge_streak4_t: "تتابع 4 أسابيع", badge_streak4_d: "احضر مرة أسبوعيًا على الأقل لمدة 4 أسابيع",
    badge_streak8_t: "تتابع 8 أسابيع", badge_streak8_d: "استمر 8 أسابيع متتالية",
    badge_streak16_t: "تتابع 16 أسبوعًا", badge_streak16_d: "أربعة أشهر، كل أسبوع",
    badge_c25_t: "25 حصة", badge_c25_d: "احضر 25 حصة",
    badge_c50_t: "50 حصة", badge_c50_d: "احضر 50 حصة",
    badge_c100_t: "نادي المئة", badge_c100_d: "احضر 100 حصة",
    badge_early_t: "الطائر المبكر", badge_early_d: "10 حصص قبل الساعة 8:00",
    badge_night_t: "بومة الليل", badge_night_d: "10 حصص الساعة 19:00 أو بعدها",
    badge_variety_t: "الباحث عن التنوع", badge_variety_d: "جرّب 3 أنواع مختلفة من الحصص",
    badge_consistency_t: "بطل الثبات", badge_consistency_d: "احضر في 75% من الأسابيع منذ أول حصة",
    persona_regular: "مواظب يوم {day}", persona_devotee: "عاشق {type} يوم {day}",
    persona_tier0: "بداية الطريق", persona_tier1: "يكتسب الزخم",
    persona_tier2: "ثابت بجدية", persona_tier3: "آلة حقيقية",
    compare_period: "الفترة", compare_thisMonth: "هذا الشهر", compare_lastMonth: "الشهر الماضي",
    compare_thisYear: "هذا العام", compare_lastYear: "العام الماضي",
    compare_classes: "الحصص المحضورة", compare_lateCancelRate: "نسبة الإلغاء المتأخر",
    compare_avgWeek: "المتوسط أسبوعيًا", compare_topType: "أكثر نوع حصة", compare_topTeacher: "أكثر مدرب",
    story_welcome: "أهلًا {name} 👋", story_welcome_sub: "لنُلقِ نظرة على رحلتك التدريبية.",
    story_total: "{n} حصة تم حضورها", story_total_sub: "هذا حوالي {h} ساعة تدريب (تقديرًا).",
    story_day: "{day} هو يومك", story_day_sub: "{n} حصة — أكثر من أي يوم آخر بالأسبوع.",
    story_teacher_eyebrow: "تدربت أكثر مع", story_teacher_sub: "{n} حصة مشتركة.",
    story_streak: "تتابع {n} أسبوعًا", story_streak_sub: "أطول تتابع لك دون تفويت أسبوع.",
    story_persona_eyebrow: "شخصيتك التدريبية", story_badges: "{n}/{total} إنجاز مفتوح",
    story_share_title: "شكرًا لتدربك معنا!", story_share_sub: "نزّل بطاقة لتتذكر بها هذا.",
    story_next: "التالي ←", story_prev: "→ السابق", story_done: "تم", story_close: "✕",
    noData: "لا توجد بيانات كافية بعد لهذا العرض."
  }
};

// Shared plot height so the month-trend bars and the growth curve line up
// visually when placed side-by-side in the breakdown row.
const CHART_HEIGHT = 110;

let LANG = "en", CFG = { lang: "en", theme: "system" };
let ALL_RECORDS = [], META = {}, STATE = {};
let FILTERS = { range: "all", types: new Set(), teachers: new Set() };
// ?view= opens a given view (the Android app shows Health and Story on their own).
const PHONE = new URLSearchParams(location.search).get("phone") === "1";
// Inside the phone-sized screens (the app, and the extension popup since 2.0) History uses the phone stylesheet.
if (PHONE) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "ui/history-phone.css"; document.head.appendChild(l); }
// Testers' beta of the phone app hides Fitbit for now (tester rollout, 8 Dec 2026).
const PHONE_BETA = PHONE && (() => { try { return window.parent.__abChannel === "beta"; } catch (e) { return false; } })();
let CURRENT_VIEW = (() => { const v = new URLSearchParams(location.search).get("view"); return ["dashboard", "story", "compare", "health"].includes(v) ? v : "dashboard"; })();
let storySlides = [], storyIndex = 0;

function t(key, params) {
  let s = (I18N[LANG] && I18N[LANG][key]) || I18N.en[key] || key;
  if (params) Object.keys(params).forEach(k => { s = s.replace(`{${k}}`, params[k]); });
  return s;
}

function applyTheme(theme) {
  let eff = theme || "system";
  if (eff === "system") eff = (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
  document.documentElement.dataset.theme = eff;
}
function applyLang(lang) {
  LANG = I18N[lang] ? lang : "en";
  document.documentElement.lang = LANG;
  document.documentElement.dir = RTL_LANGS.includes(LANG) ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach(el => { el.innerHTML = t(el.getAttribute("data-i18n")); });
  if (self.MusclePanel) MusclePanel.setLang(LANG);
  updateStickyOffsets();
}

// Keeps the sticky filter bar pinned directly below the header, whatever the
// header's actual rendered height is (it wraps to more than one line on
// narrow windows or long translated button labels).
function updateStickyOffsets() {
  const header = document.querySelector("header");
  if (header) document.documentElement.style.setProperty("--sticky-top", header.offsetHeight + "px");
}
window.addEventListener("resize", updateStickyOffsets);

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------
function weekStart(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() - d.getDay());
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function daysBetween(a, b) { return Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5); }
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
// Grouping key for a lesson's class. Records stored before the Oct 2026
// rename carry the old name ("Training Harmony"); the same class now comes
// back as "FUNCTIONAL". Without this they count as two different classes.
function classKey(className) { return ClassTypes.canonical(className); }
function estimateDurationMin(className) {
  const m = ClassTypes.minutes(className);
  if (m != null) return m;
  return /stretch/i.test(className || "") ? 45 : 55;
}

// ---------------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------------
function rangeStart(range) {
  const now = new Date();
  if (range === "year") return `${now.getFullYear()}-01-01`;
  if (range === "3m") { const d = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate()); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  if (range === "month") return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
  return null; // "all"
}
function filterRangeLabel(range) {
  return t("filter_" + (range || "all"));
}
function filterRecords(records, filters) {
  const start = rangeStart(filters.range);
  return records.filter(r => {
    if (start && r.date < start) return false;
    if (filters.types.size && !filters.types.has(classKey(r.className))) return false;
    if (filters.teachers.size && !filters.teachers.has(r.teacher)) return false;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Aggregation
// ---------------------------------------------------------------------------
function aggregate(records) {
  const attended = records.filter(r => r.status === "attended");
  const lateCancel = records.filter(r => r.status === "lateCancel");
  const cancelled = records.filter(r => r.status === "cancelled");
  const noShow = records.filter(r => r.status === "noShow");
  const totalCountable = attended.length + lateCancel.length + cancelled.length + noShow.length;

  const now = new Date();
  const curYm = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const thisMonth = attended.filter(r => r.month === curYm).length;

  const byType = {}, byTeacher = {}, byMonth = {}, byDate = {};
  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  const hourGrid = Array.from({ length: 7 }, () => ({})); // hourGrid[weekday][hour] = count
  let earlyBird = 0, nightOwl = 0, minutesTotal = 0;
  attended.forEach(r => {
    byType[classKey(r.className)] = (byType[classKey(r.className)] || 0) + 1;
    if (r.teacher) byTeacher[r.teacher] = (byTeacher[r.teacher] || 0) + 1;
    byWeekday[r.weekday]++;
    byMonth[r.month] = (byMonth[r.month] || 0) + 1;
    byDate[r.date] = (byDate[r.date] || 0) + 1;
    if (r.time && r.time < "08:00") earlyBird++;
    if (r.time && r.time >= "19:00") nightOwl++;
    minutesTotal += estimateDurationMin(r.className);
    if (r.time) {
      const hour = Number(r.time.slice(0, 2));
      if (!isNaN(hour)) hourGrid[r.weekday][hour] = (hourGrid[r.weekday][hour] || 0) + 1;
    }
  });

  // Streaks, in Sunday-start weeks.
  const weeksWithClass = new Set(attended.map(r => weekStart(r.date)));
  let longestStreak = 0, currentStreak = 0;
  if (weeksWithClass.size) {
    const sortedWeeks = Array.from(weeksWithClass).sort();
    const start = new Date(sortedWeeks[0] + "T00:00:00");
    const end = new Date(sortedWeeks[sortedWeeks.length - 1] + "T00:00:00");
    let run = 0;
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 7)) {
      const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      if (weeksWithClass.has(key)) { run++; longestStreak = Math.max(longestStreak, run); }
      else run = 0;
    }
    let d = new Date(end);
    while (weeksWithClass.has(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)) {
      currentStreak++; d.setDate(d.getDate() - 7);
    }
    longestStreak = Math.max(longestStreak, currentStreak);
  }

  const lateCancelRate = totalCountable ? lateCancel.length / totalCountable : 0;
  const sortedDates = attended.map(r => r.date).sort();
  const minDate = sortedDates[0] || null, maxDate = sortedDates[sortedDates.length - 1] || null;

  // Weeks span from first class to today, for averages + consistency ratio.
  let weeksSpan = 1;
  if (minDate) weeksSpan = Math.max(1, Math.ceil((daysBetween(minDate, todayStr()) + 1) / 7));
  const avgPerWeek = attended.length / weeksSpan;

  const last28Cutoff = new Date(); last28Cutoff.setDate(last28Cutoff.getDate() - 28);
  const last28Str = `${last28Cutoff.getFullYear()}-${pad(last28Cutoff.getMonth() + 1)}-${pad(last28Cutoff.getDate())}`;
  const last4WeeksCount = attended.filter(r => r.date >= last28Str).length;
  const avgPerWeekRecent = last4WeeksCount / 4;

  let avgGapDays = null;
  if (sortedDates.length > 1) {
    let sum = 0;
    for (let i = 1; i < sortedDates.length; i++) sum += daysBetween(sortedDates[i - 1], sortedDates[i]);
    avgGapDays = sum / (sortedDates.length - 1);
  }

  const monthKeys = Object.keys(byMonth);
  let bestMonth = null, bestMonthCount = 0;
  monthKeys.forEach(m => { if (byMonth[m] > bestMonthCount) { bestMonthCount = byMonth[m]; bestMonth = m; } });

  const weeksActiveRatio = weeksWithClass.size / weeksSpan;

  // Cumulative "growth curve": running total of classes attended, one point per
  // week from the first class through the current week.
  const weeklySeries = [];
  if (minDate) {
    const perWeek = {};
    attended.forEach(r => { const wk = weekStart(r.date); perWeek[wk] = (perWeek[wk] || 0) + 1; });
    let cumulative = 0;
    const cursor = new Date(weekStart(minDate) + "T00:00:00");
    const end = new Date(weekStart(todayStr()) + "T00:00:00");
    while (cursor <= end) {
      const key = `${cursor.getFullYear()}-${pad(cursor.getMonth() + 1)}-${pad(cursor.getDate())}`;
      cumulative += (perWeek[key] || 0);
      weeklySeries.push({ week: key, cumulative });
      cursor.setDate(cursor.getDate() + 7);
    }
  }

  return {
    attendedCount: attended.length, thisMonth, byType, byTeacher, byWeekday, byMonth, byDate, hourGrid,
    longestStreak, currentStreak, lateCancelRate, lateCancelCount: lateCancel.length,
    minDate, maxDate, avgPerWeek, avgPerWeekRecent, avgGapDays, bestMonth, bestMonthCount,
    variety: Object.keys(byType).length, earlyBird, nightOwl, estHours: Math.round(minutesTotal / 60),
    weeksActiveRatio: Math.min(1, weeksActiveRatio), weeksSpan, weeklySeries
  };
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------
const BADGE_DEFS = [
  { id: "streak4", icon: "🔥", target: 4, get: a => Math.max(a.currentStreak, a.longestStreak) },
  { id: "streak8", icon: "🔥", target: 8, get: a => Math.max(a.currentStreak, a.longestStreak) },
  { id: "streak16", icon: "🔥", target: 16, get: a => Math.max(a.currentStreak, a.longestStreak) },
  { id: "c25", icon: "🏋️", target: 25, get: a => a.attendedCount },
  { id: "c50", icon: "🥈", target: 50, get: a => a.attendedCount },
  { id: "c100", icon: "🏆", target: 100, get: a => a.attendedCount },
  { id: "early", icon: "🌅", target: 10, get: a => a.earlyBird },
  { id: "night", icon: "🦉", target: 10, get: a => a.nightOwl },
  { id: "variety", icon: "🌈", target: 3, get: a => a.variety },
  { id: "consistency", icon: "📅", target: 0.75, get: a => a.weeksActiveRatio, isRatio: true }
];
function computeBadges(agg) {
  return BADGE_DEFS.map(b => {
    const cur = b.get(agg);
    const earned = cur >= b.target;
    const progressPct = Math.max(0, Math.min(100, Math.round((cur / b.target) * 100)));
    return Object.assign({}, b, { cur, earned, progressPct });
  });
}

// ---------------------------------------------------------------------------
// Persona
// ---------------------------------------------------------------------------
function computePersona(agg) {
  const labels = WDFULL[LANG] || WDFULL.en;
  let topWd = 0, topWdN = -1;
  agg.byWeekday.forEach((n, i) => { if (n > topWdN) { topWdN = n; topWd = i; } });
  const typeEntries = Object.entries(agg.byType).sort((a, b) => b[1] - a[1]);
  let title;
  if (typeEntries.length && agg.attendedCount && (typeEntries[0][1] / agg.attendedCount) >= 0.45) {
    title = t("persona_devotee", { day: labels[topWd], type: typeEntries[0][0] });
  } else {
    title = t("persona_regular", { day: labels[topWd] });
  }
  const streak = Math.max(agg.currentStreak, agg.longestStreak);
  const tier = streak >= 16 ? 3 : streak >= 8 ? 2 : streak >= 4 ? 1 : 0;
  return { title, subtitle: t("persona_tier" + tier), topWeekday: labels[topWd] };
}

// ---------------------------------------------------------------------------
// "For you" highlights — purely informational, celebratory facts about the
// person's own habits (no automation nudges, no action buttons). Pulls from
// the same aggregate/badge data already computed for the rest of the page.
// ---------------------------------------------------------------------------
function slotKey(weekday, time, className) { return `${weekday}|${time}|${classKey(className)}`; }

function computeHighlights(records, agg, badges) {
  const attended = records.filter(r => r.status === "attended");
  const wdLabels = WDFULL[LANG] || WDFULL.en;
  const highlights = [];

  // 1) Signature session — the recurring weekday+time+class combo attended most.
  const combos = {};
  attended.forEach(r => {
    const k = slotKey(r.weekday, r.time, r.className);
    if (!combos[k]) combos[k] = { weekday: r.weekday, time: r.time, className: classKey(r.className), count: 0, teachers: {} };
    combos[k].count++;
    if (r.teacher) combos[k].teachers[r.teacher] = (combos[k].teachers[r.teacher] || 0) + 1;
  });
  const topCombo = Object.values(combos).sort((a, b) => b.count - a.count)[0];
  if (topCombo && topCombo.count >= 3) {
    const teacher = Object.entries(topCombo.teachers).sort((a, b) => b[1] - a[1])[0];
    highlights.push({
      icon: "📌",
      text: t("highlight_signature", { cls: esc(topCombo.className), teacher: esc(teacher ? teacher[0] : ""), day: wdLabels[topCombo.weekday], time: topCombo.time, n: topCombo.count })
    });
  }

  // 2) Momentum — recent 4-week pace vs. your all-time average.
  if (agg.avgPerWeek > 0) {
    const diffPct = Math.round(((agg.avgPerWeekRecent - agg.avgPerWeek) / agg.avgPerWeek) * 100);
    if (diffPct >= 15) highlights.push({ icon: "🔥", text: t("highlight_momentumUp", { pct: diffPct }) });
    else if (diffPct <= -15) highlights.push({ icon: "🌤️", text: t("highlight_momentumDown", { pct: Math.abs(diffPct) }) });
    else highlights.push({ icon: "⚖️", text: t("highlight_momentumSteady", { avg: agg.avgPerWeek.toFixed(1) }) });
  }

  // 3) Next milestone — the closest achievement not yet unlocked.
  const unearned = (badges || []).filter(b => !b.earned).sort((a, b) => b.progressPct - a.progressPct);
  if (unearned.length) {
    const b = unearned[0];
    const badgeTitle = esc(t("badge_" + b.id + "_t"));
    highlights.push({
      icon: "🎯",
      text: b.isRatio
        ? t("highlight_milestoneRatio", { pct: b.progressPct, badge: badgeTitle })
        : t("highlight_milestone", { n: Math.max(0, b.target - b.cur), badge: badgeTitle })
    });
  } else if (badges && badges.length) {
    highlights.push({ icon: "🏆", text: t("highlight_allBadges") });
  }

  // 4) Plan usage this month, or — if there's no subscription data — a
  // streak-encouragement fact instead.
  const subs = (STATE.subscription && STATE.subscription.items) || [];
  const activeSub = subs.find(s => s.monthly && typeof s.monthly.remaining === "number" && !s.isExpired && !s.isFrozen);
  if (activeSub) {
    highlights.push({ icon: "🎟️", text: t("highlight_planUsage", { r: activeSub.monthly.remaining, name: esc(activeSub.name || activeSub.shortName || "") }) });
  } else if (agg.currentStreak > 0) {
    highlights.push({ icon: "📅", text: t("highlight_streak", { n: agg.currentStreak, best: agg.longestStreak }) });
  } else if (agg.longestStreak > 0) {
    highlights.push({ icon: "📅", text: t("highlight_bestStreak", { best: agg.longestStreak }) });
  } else {
    highlights.push({ icon: "👋", text: t("highlight_getStarted") });
  }

  return highlights.slice(0, 4);
}

// ---------------------------------------------------------------------------
// Rendering — shared bits
// ---------------------------------------------------------------------------
function renderBarList(entries, max) {
  if (!entries.length) return `<div class="subnote">—</div>`;
  return entries.map(([label, count]) => `
    <div class="bar-row">
      <div class="bl" title="${esc(label)}">${esc(label)}</div>
      <div class="bt"><div class="bf" style="width:${Math.max(3, Math.round(count / max * 100))}%"></div></div>
      <div class="bn">${count}</div>
    </div>`).join("");
}
function renderWeekdayChart(byWeekday) {
  const max = Math.max(1, ...byWeekday);
  const labels = WDSHORT[LANG] || WDSHORT.en;
  return `<div class="weekday-chart">${byWeekday.map((n, i) => `
    <div class="wd-col">
      <div class="wd-n">${n || ""}</div>
      <div class="wd-bar" style="height:${Math.max(2, Math.round(n / max * 100))}%"></div>
      <div class="wd-lbl">${labels[i]}</div>
    </div>`).join("")}</div>`;
}
function renderMonthTrend(byMonth) {
  const months = Object.keys(byMonth).sort();
  if (!months.length) return `<div class="subnote">—</div>`;
  const max = Math.max(1, ...months.map(m => byMonth[m]));
  const names = MONTHNAME[LANG] || MONTHNAME.en;
  return `<div class="month-trend">${months.map(m => {
    const n = byMonth[m];
    const mi = Number(m.split("-")[1]) - 1;
    return `<div class="mt-col" title="${esc(names[mi])} ${m.split("-")[0]}: ${n}">
      <div class="wd-n">${n}</div>
      <div class="mt-bar" style="height:${Math.max(2, Math.round(n / max * 100))}%"></div>
      <div class="mt-lbl">${names[mi].slice(0, 3)}</div>
    </div>`;
  }).join("")}</div>`;
}
function heatClass(n) { if (!n) return ""; if (n === 1) return "h1"; if (n === 2) return "h2"; if (n === 3) return "h3"; return "h4"; }
function renderHeatmapMonth(year, month, byDate) {
  const names = MONTHNAME[LANG] || MONTHNAME.en;
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadEmpty = first.getDay();
  const labels = WDSHORT[LANG] || WDSHORT.en;
  let cells = "";
  for (let i = 0; i < leadEmpty; i++) cells += `<div class="hm-cell empty-cell"></div>`;
  for (let day = 1; day <= daysInMonth; day++) {
    const ds = `${year}-${pad(month + 1)}-${pad(day)}`;
    const n = byDate[ds] || 0;
    cells += `<div class="hm-cell ${heatClass(n)}" title="${ds}: ${n}">
      <span class="hm-num">${day}</span>${n ? `<span class="hm-mark">✓</span>` : ""}
    </div>`;
  }
  return `<div class="heatmonth"><div class="hm-title">${esc(names[month])} ${year}</div>
    <div class="hm-wd">${labels.map(l => `<span>${l}</span>`).join("")}</div>
    <div class="hm-days">${cells}</div></div>`;
}
function renderHeatmap(minDate, maxDate, byDate) {
  if (!minDate || !maxDate) return `<div class="subnote">—</div>`;
  const start = new Date(minDate + "T00:00:00"), end = new Date(maxDate + "T00:00:00");
  const months = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cursor <= last) { months.push({ y: cursor.getFullYear(), m: cursor.getMonth() }); cursor.setMonth(cursor.getMonth() + 1); }
  return `<div class="heatgrid">${months.map(({ y, m }) => renderHeatmapMonth(y, m, byDate)).join("")}</div>`;
}

// Hour × weekday punch-card: continuous saturation (opacity), not banded —
// the single most popular hour/day cell ends up fully saturated.
function renderPunchCard(hourGrid) {
  const wdLabels = WDSHORT[LANG] || WDSHORT.en;
  let maxCount = 0, minHour = 23, maxHour = 0, any = false;
  hourGrid.forEach(row => Object.entries(row).forEach(([h, n]) => {
    any = true; h = Number(h);
    if (n > maxCount) maxCount = n;
    if (h < minHour) minHour = h;
    if (h > maxHour) maxHour = h;
  }));
  if (!any) return `<div class="subnote">—</div>`;
  const hours = []; for (let h = minHour; h <= maxHour; h++) hours.push(h);
  const cols = `48px repeat(${hours.length}, 1fr)`;
  let html = `<div class="punchcard"><div class="punch-grid" style="grid-template-columns:${cols}">`;
  html += `<div></div>` + hours.map(h => `<div class="punch-hlabel">${h}</div>`).join("");
  for (let wd = 0; wd < 7; wd++) {
    html += `<div class="punch-wlabel">${wdLabels[wd]}</div>`;
    hours.forEach(h => {
      const n = hourGrid[wd][h] || 0;
      const alpha = n ? (0.18 + 0.82 * (n / maxCount)) : 0;
      html += n
        ? `<div class="punch-cell" style="opacity:${alpha.toFixed(2)}" title="${wdLabels[wd]} ${h}:00 — ${n}"></div>`
        : `<div class="punch-cell z" title="${wdLabels[wd]} ${h}:00 — 0"></div>`;
    });
  }
  html += `</div></div>`;
  return html;
}

// Cumulative "growth curve" — total classes attended over time, Duolingo/XP-style.
// `responsive: true` renders the SVG at a fixed viewBox that scales to fill its
// container width (used inside the compact quad-grid card), instead of a fixed
// pixel width tied to the number of data points — the latter forced its grid
// track to blow out past the other three cards in that row.
function renderGrowthCurve(weeklySeries, opts) {
  if (!weeklySeries.length) return `<div class="subnote">—</div>`;
  const responsive = !!(opts && opts.responsive);
  const h = CHART_HEIGHT, pad2 = 10;
  const w = responsive ? 320 : Math.max(320, weeklySeries.length * 14);
  const max = weeklySeries[weeklySeries.length - 1].cumulative || 1;
  const stepX = (w - pad2 * 2) / Math.max(1, weeklySeries.length - 1);
  const pts = weeklySeries.map((p, i) => {
    const x = pad2 + i * stepX;
    const y = h - pad2 - (p.cumulative / max) * (h - pad2 * 2);
    return [x, y];
  });
  const line = pts.map((p, i) => (i === 0 ? "M" : "L") + p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  const area = line + ` L${pts[pts.length - 1][0].toFixed(1)},${h - pad2} L${pts[0][0].toFixed(1)},${h - pad2} Z`;
  const sizeAttrs = responsive
    ? `viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width:100%;height:${h}px;"`
    : `width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"`;
  return `<div class="growth-wrap"><svg class="growth-svg" ${sizeAttrs}>
    <path d="${area}" fill="var(--green-deep)" opacity="0.15"></path>
    <path d="${line}" fill="none" stroke="var(--green-deep)" stroke-width="2.5"></path>
  </svg></div>`;
}

// Apple-Watch-style progress ring for "% of weeks active since your first class".
function renderConsistencyRing(ratio) {
  const size = 90, stroke = 10, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const offset = c * (1 - Math.min(1, ratio));
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ghost)" stroke-width="${stroke}"></circle>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--green-deep)" stroke-width="${stroke}"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" stroke-linecap="round"
      transform="rotate(-90 ${size / 2} ${size / 2})"></circle>
    <text x="50%" y="53%" text-anchor="middle" font-size="18" font-weight="800" fill="var(--text)">${Math.round(ratio * 100)}%</text>
  </svg>`;
}
function pct(n) { return Math.round(n * 1000) / 10; }
function fmtMonth(ym) {
  if (!ym) return "";
  const [y, m] = ym.split("-").map(Number);
  return `${(MONTHNAME[LANG] || MONTHNAME.en)[m - 1]} ${y}`;
}

function renderUserCard(agg, persona) {
  const name = (STATE.client && STATE.client.name) || "";
  const photo = (STATE.client && STATE.client.photo) || "";
  // Prefer the earliest ATTENDED class (same value the heatmap/trend charts
  // use) so this line can never disagree with what's drawn below it. Only
  // fall back to the backend's oldestMonth (e.g. a cancellation with no
  // attended classes yet) when there's truly no attended history at all.
  const sinceYm = (agg.minDate && agg.minDate.slice(0, 7)) || META.oldestMonth;
  const since = sinceYm ? t("memberSince", { m: fmtMonth(sinceYm) }) : "";
  const initial = name ? esc(name.trim()[0] || "") : "🏋";
  return `
    <div class="usercard">
      <div class="uc-avatar">${photo ? `<img src="${esc(photo)}" alt="">` : initial}</div>
      <div class="uc-main">
        <div class="uc-name">${esc(name || "")}</div>
        <div class="uc-since">${esc(since)}</div>
      </div>
      <div class="uc-persona">
        <div class="pt">${esc(persona.title)}</div>
        <div class="ps">${esc(persona.subtitle)}</div>
      </div>
    </div>`;
}
function renderBadges(badges) {
  return `<div class="badges">${badges.map((b, i) => {
    const title = esc(t("badge_" + b.id + "_t"));
    const desc = esc(t("badge_" + b.id + "_d"));
    const fraction = `${b.isRatio ? pct(b.cur) + "%" : Math.min(b.cur, b.target)}/${b.isRatio ? "75%" : b.target}`;
    const status = b.earned ? t("badge_status_earned") : t("badge_status_progress", { pct: b.progressPct });
    return `
    <div class="badge ${b.earned ? "earned" : ""}" data-i="${i}">
      <div class="badge-inner">
        <div class="badge-face badge-front">
          <div class="bi">${b.icon}</div>
          <div class="bt">${title}</div>
          <div class="bp">${fraction}</div>
          ${!b.earned ? `<div class="bbar"><i style="width:${b.progressPct}%"></i></div>` : ""}
          <div class="bexp">${esc(t("badge_tapDetails"))}</div>
        </div>
        <div class="badge-face badge-back">
          <div class="bb-icon">${b.icon}</div>
          <div class="bb-title">${title}</div>
          <div class="bb-desc">${desc}</div>
          <div class="bb-status ${b.earned ? "on" : "off"}">${esc(status)}</div>
        </div>
      </div>
    </div>`;
  }).join("")}</div>`;
}
function wireBadgeFlip() {
  document.querySelectorAll(".badge").forEach(el => {
    el.addEventListener("click", () => el.classList.toggle("flipped"));
  });
}

// ---------------------------------------------------------------------------
// Highlights rendering — plain informational cards, no buttons.
// ---------------------------------------------------------------------------
function renderHighlights(highlights) {
  if (!highlights.length) return `<div class="insight ok"><div class="ii">✅</div><div class="it">${esc(t("insight_none"))}</div></div>`;
  return highlights.map(h => `<div class="insight"><div class="ii">${h.icon}</div><div class="it">${h.text}</div></div>`).join("");
}

// ---------------------------------------------------------------------------
// Dashboard view
// ---------------------------------------------------------------------------
function trendDelta(recent, allTime) {
  if (!allTime) return "";
  const diff = ((recent - allTime) / allTime) * 100;
  if (Math.abs(diff) < 8) return "";
  const cls = diff > 0 ? "up" : "down";
  const arrow = diff > 0 ? "▲" : "▼";
  return `<div class="delta ${cls}">${arrow} ${Math.abs(Math.round(diff))}%</div>`;
}

function renderFilterBar(allRecords) {
  const types = Array.from(new Set(allRecords.filter(r => r.status === "attended").map(r => classKey(r.className)))).sort();
  const teachers = Array.from(new Set(allRecords.filter(r => r.status === "attended" && r.teacher).map(r => r.teacher))).sort();
  const rangeChip = (key, label) => `<button class="chip range-chip ${FILTERS.range === key ? "active" : ""}" data-range="${key}">${esc(label)}</button>`;
  const typeChip = (v) => `<button class="chip type-chip ${FILTERS.types.has(v) ? "active" : ""}" data-type="${esc(v)}">${esc(v)}</button>`;
  const teacherChip = (v) => `<button class="chip teacher-chip ${FILTERS.teachers.has(v) ? "active" : ""}" data-teacher="${esc(v)}">${esc(v)}</button>`;
  return `
    <div class="filterbar">
      <div class="filter-row">
        <div class="filter-label">${esc(t("filter_rangeLabel"))}</div>
        <div class="chipgroup">${rangeChip("all", t("filter_all"))}${rangeChip("year", t("filter_year"))}${rangeChip("3m", t("filter_3m"))}${rangeChip("month", t("filter_month"))}</div>
      </div>
      ${types.length ? `<div class="filter-row">
        <div class="filter-label">${esc(t("filter_typeLabel"))}</div>
        <div class="chipgroup">${types.map(typeChip).join("")}</div>
      </div>` : ""}
      ${teachers.length ? `<div class="filter-row">
        <div class="filter-label">${esc(t("filter_teacherLabel"))}</div>
        <div class="chipgroup">${teachers.map(teacherChip).join("")}</div>
      </div>` : ""}
    </div>`;
}

function renderDashboard() {
  const app = document.getElementById("app");
  if (!ALL_RECORDS.length) {
    // A sync that couldn't verify sign-in (e.g. session not carried into the
    // background tab) — or that failed to run at all — looks identical to
    // "genuinely 0 classes" unless we say so explicitly. Don't leave the
    // person staring at a generic empty state with no idea it actually failed.
    const authFailed = META.lastError === "auth";
    const networkFailed = META.lastError === "network";
    const otherError = META.lastError && !authFailed && !networkFailed;
    const msgKey = authFailed ? "emptyAuth" : networkFailed ? "emptyNetwork" : "empty";
    const hintKey = authFailed ? "emptyAuthHint" : networkFailed ? "emptyNetworkHint" : "emptyHint";
    app.innerHTML = `<div class="empty">${esc(t(msgKey))}<br><span style="font-size:12.5px;">${esc(t(hintKey))}</span>${otherError ? `<br><span style="font-size:11px;opacity:.7;">(${esc(META.lastError)})</span>` : ""}</div>`;
    return;
  }
  const fullAgg = aggregate(ALL_RECORDS);
  const badges = computeBadges(fullAgg);
  const persona = computePersona(fullAgg);
  const highlights = computeHighlights(ALL_RECORDS, fullAgg, badges);

  const filtered = filterRecords(ALL_RECORDS, FILTERS);
  const agg = aggregate(filtered);
  const topType = Object.entries(agg.byType).sort((a, b) => b[1] - a[1]);
  const topTeacher = Object.entries(agg.byTeacher).sort((a, b) => b[1] - a[1]);
  const maxType = Math.max(1, ...topType.map(e => e[1]));
  const maxTeacher = Math.max(1, ...topTeacher.map(e => e[1]));

  app.innerHTML = `
    ${!META.backfillComplete ? `<div class="subnote">⏳ ${esc(t("backfillNote"))}</div>` : ""}
    ${renderUserCard(fullAgg, persona)}

    <h2>${esc(t("section_badges"))}</h2>
    ${renderBadges(badges)}

    <h2>${esc(t("section_insights"))}</h2>
    <div id="insightsBox" class="insightgrid ${highlights.length <= 1 ? "single" : ""}">${renderHighlights(highlights)}</div>

    <h2>${esc(t("section_filters"))}</h2>
    ${renderFilterBar(ALL_RECORDS)}

    <div class="stats-groupline">${esc(t("stats_thisSelection"))}: <b>${esc(filterRangeLabel(FILTERS.range))}</b></div>
    <div class="stats">
      <div class="stat"><div class="num">${agg.attendedCount}</div><div class="lbl">${esc(t("stat_total"))}</div></div>
      <div class="stat"><div class="num">${pct(agg.lateCancelRate)}%</div><div class="lbl">${esc(t("stat_lateCancelRate"))}</div></div>
      <div class="stat"><div class="num">${agg.avgPerWeek.toFixed(1)}</div>${trendDelta(fullAgg.avgPerWeekRecent, fullAgg.avgPerWeek)}<div class="lbl">${esc(t("stat_avgWeek"))}</div></div>
    </div>

    <div class="stats-groupline">${esc(t("stats_allTime"))}</div>
    <div class="stats">
      <div class="stat"><div class="num">${fullAgg.thisMonth}</div><div class="lbl">${esc(t("stat_thisMonth"))}</div></div>
      <div class="stat"><div class="num">${t("weeks", { n: fullAgg.currentStreak })}</div><div class="lbl">${esc(t("stat_currentStreak"))}</div></div>
      <div class="stat"><div class="num">${t("weeks", { n: fullAgg.longestStreak })}</div><div class="lbl">${esc(t("stat_longestStreak"))}</div></div>
      <div class="stat"><div class="num">${META.monthsCached || 0}</div><div class="lbl">${esc(t("stat_months"))}</div></div>
      <div class="stat"><div class="num">${fullAgg.bestMonth ? fullAgg.bestMonthCount : "—"}</div><div class="lbl">${esc(t("stat_bestMonth"))}${fullAgg.bestMonth ? " · " + esc(fmtMonth(fullAgg.bestMonth)) : ""}</div></div>
      <div class="stat"><div class="num">${fullAgg.avgGapDays != null ? fullAgg.avgGapDays.toFixed(1) : "—"}</div><div class="lbl">${esc(t("stat_avgGap"))}</div></div>
      <div class="stat"><div class="num">${fullAgg.variety}</div><div class="lbl">${esc(t("stat_variety"))}</div></div>
      <div class="stat"><div class="num">≈${fullAgg.estHours}</div><div class="lbl">${esc(t("stat_hours"))}</div></div>
    </div>

    <div class="grid2">
      <div>
        <h2>${esc(t("section_weekday"))}</h2>
        <div class="card">${renderWeekdayChart(agg.byWeekday)}</div>
      </div>
      <div>
        <h2>${esc(t("section_consistency"))}</h2>
        <div class="card ringrow">
          ${renderConsistencyRing(fullAgg.weeksActiveRatio)}
          <div class="ring-lbl">${esc(t("section_consistency_hint"))}</div>
        </div>
      </div>
    </div>

    <h2>${esc(t("section_punchcard"))}</h2>
    <div class="card">${renderPunchCard(agg.hourGrid)}</div>

    <h2>${esc(t("section_breakdown"))}</h2>
    <div class="quadgrid">
      <div class="card">
        <div class="subcard-title">${esc(t("section_type"))}</div>
        <div class="card-body">${renderBarList(topType, maxType)}</div>
      </div>
      <div class="card">
        <div class="subcard-title">${esc(t("section_teacher"))}</div>
        <div class="card-body">${renderBarList(topTeacher.map(([k, v]) => [k || t("noTeacher"), v]), maxTeacher)}</div>
      </div>
      <div class="card">
        <div class="subcard-title">${esc(t("section_trend"))}</div>
        <div class="card-body">${renderMonthTrend(agg.byMonth)}</div>
      </div>
      <div class="card">
        <div class="subcard-title">${esc(t("section_growth"))}</div>
        <div class="card-body">
          ${renderGrowthCurve(fullAgg.weeklySeries, { responsive: true })}
          ${fullAgg.minDate ? `<div class="growth-caption">${esc(t("growth_caption", {
            n: fullAgg.attendedCount,
            since: fmtMonth(fullAgg.minDate.slice(0, 7)),
            avg: fullAgg.avgPerWeek.toFixed(1)
          }))}</div>` : ""}
        </div>
      </div>
    </div>

    <h2>${esc(t("section_heatmap"))}</h2>
    ${renderHeatmap(agg.minDate, agg.maxDate, agg.byDate)}
  `;

  document.querySelectorAll(".range-chip").forEach(el => el.addEventListener("click", () => { FILTERS.range = el.dataset.range; renderDashboard(); }));
  document.querySelectorAll(".type-chip").forEach(el => el.addEventListener("click", () => {
    const v = el.dataset.type;
    FILTERS.types.has(v) ? FILTERS.types.delete(v) : FILTERS.types.add(v);
    renderDashboard();
  }));
  document.querySelectorAll(".teacher-chip").forEach(el => el.addEventListener("click", () => {
    const v = el.dataset.teacher;
    FILTERS.teachers.has(v) ? FILTERS.teachers.delete(v) : FILTERS.teachers.add(v);
    renderDashboard();
  }));
  wireBadgeFlip();
  updateStickyOffsets();
}

// ---------------------------------------------------------------------------
// Health view — tracker numbers per attended lesson (from the Fitbit bridge)
// ---------------------------------------------------------------------------
const HEALTH_DAYS = 90;
let HEALTH = null; // { connected, health, fill, durationMin }
let MUSCLE = null; // getMuscleLessons: { lessons:[{key,date,time,className,startAt,done,text}], today, body }

function healthKey(r) { return `${r.date} ${r.time} ${r.className}`; }
// Studio names often come in capitals ("FUNCTIONAL"); the Health list shows
// them in normal case so the rows read calmly (signed 6 Dec 2026).
function niceName(n) {
  n = String(n || "");
  return /[A-Z]/.test(n) && n === n.toUpperCase() ? n.toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : n;
}
function healthWhen(r) {
  const d = new Date(r.date + "T00:00:00");
  const wd = (WDSHORT[LANG] || WDSHORT.en)[d.getDay()];
  return `<b>${esc(wd)} ${pad(d.getDate())}.${pad(d.getMonth() + 1)}</b>${esc(r.time || "")}`;
}
// Parsed plan for a lesson row, or null when none was captured. Memoised —
// the list re-renders on every filter change and parsing is not free.
const PLAN_CACHE = new Map();
function lessonPlan(r) {
  if (!self.MusclePanel || !MUSCLE || !MUSCLE.lessons) return null;
  const k = healthKey(r);
  if (PLAN_CACHE.has(k)) return PLAN_CACHE.get(k);
  // Stored under whatever the class was called at the time (see classtypes.js).
  const names = ClassTypes.keysFor(r.className);
  const hit = MUSCLE.lessons.find(l => l.date === r.date && l.time === r.time && names.includes(l.className));
  let parsed = null;
  try { parsed = hit && hit.text ? MusclePanel.parse(hit.text, hit.date) : null; } catch (e) { parsed = null; }
  PLAN_CACHE.set(k, parsed);
  return parsed;
}

// Row chips when there is no heart rate to show: the muscles the lesson worked.
function muscleChips(r) {
  const L = lessonPlan(r);
  if (!L) return `<span class="lh-chip none">${esc(t("health_noPlan"))}</span>`;
  return MusclePanel.top(L, 3).map(m => `<span class="lh-chip">${esc(m)}</span>`).join("");
}

function healthChips(h) {
  if (!h) return `<span class="lh-chip none">${esc(t("health_pending"))}</span>`;
  if (h.avg == null) return `<span class="lh-chip none">${esc(t("health_noData"))}</span>`;
  const c = [`<span class="lh-chip hr">${esc(t("health_avg", { n: h.avg }))}</span>`];
  if (h.max != null) c.push(`<span class="lh-chip">${esc(t("health_peak", { n: h.max }))}</span>`);
  if (h.zoneMin != null) {
    const z = h.zones || {};
    const tip = t("health_zoneTip", { f: Math.round(z.fatBurn || 0), c: Math.round((z.cardio || 0) / 2), p: Math.round((z.peak || 0) / 2) });
    c.push(`<span class="lh-chip" title="${esc(tip)}">${esc(t("health_zone", { n: h.zoneMin }))}</span>`);
  }
  if (h.steps != null) c.push(`<span class="lh-chip">${esc(t("health_steps", { n: h.steps }))}</span>`);
  return c.join("");
}

function renderHealthBody() {
  const app = document.getElementById("app");
  if (CURRENT_VIEW !== "health") return;
  if (!HEALTH) { app.innerHTML = `<div class="loading">${esc(t("health_loading"))}</div>`; return; }
  const connected = !!HEALTH.connected;
  const cutoff = new Date(Date.now() - HEALTH_DAYS * 864e5);
  const cutoffStr = `${cutoff.getFullYear()}-${pad(cutoff.getMonth() + 1)}-${pad(cutoff.getDate())}`;
  const lessons = ALL_RECORDS
    .filter(r => r.status === "attended" && r.date >= cutoffStr && r.date <= todayStr())
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  if (!lessons.length) {
    app.innerHTML = weekCardHtml() + `<div class="empty">${esc(t("health_empty"))}</div>`;
    wireWeekCard();
    return;
  }

  const map = HEALTH.health || {};
  const byType = {};
  lessons.forEach(r => {
    const h = map[healthKey(r)];
    if (!h || h.avg == null) return;
    const ck = classKey(r.className);
    const b = byType[ck] || (byType[ck] = { n: 0, avgSum: 0, peak: null, zoneSum: 0, zoneN: 0, minSum: 0, minN: 0 });
    b.n++; b.avgSum += h.avg;
    if (h.max != null) b.peak = Math.max(b.peak || 0, h.max);
    if (h.azm != null) { b.zoneSum += h.azm; b.zoneN++; }
    if (h.zoneMin != null) { b.minSum += h.zoneMin; b.minN++; }
  });
  const types = Object.entries(byType);
  // Without a tracker the rows carry what the plans know instead:
  // how often each class came up, and the muscles it works most.
  const planByType = {};
  lessons.forEach(r => {
    const ck = classKey(r.className);
    const b = planByType[ck] || (planByType[ck] = { n: 0, planned: 0, score: {} });
    b.n++;
    const L = lessonPlan(r);
    if (!L) return;
    b.planned++;
    MusclePanel.top(L, 4).forEach((m, i) => { b.score[m] = (b.score[m] || 0) + (4 - i); });
  });
  const planTypes = Object.entries(planByType).sort((a, b) => b[1].n - a[1].n);
  // One row per lesson type (signed 6 Dec 2026): name, counts, the muscles it
  // works most, and the heart-rate summary once a tracker is connected.
  const hrOf = Object.fromEntries(types);
  const typeRows = planTypes.length ? `
    <div class="card lh-types">
      ${planTypes.map(([name, b]) => {
        const top = Object.entries(b.score).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([m]) => m);
        const h = connected && hrOf[name];
        const hr = h ? [t("health_avg", { n: Math.round(h.avgSum / h.n) }), h.peak != null ? t("health_peak", { n: h.peak }) : "",
          h.minN ? t("health_zone", { n: Math.round(h.minSum / h.minN) }) : "", h.zoneN ? t("health_effort", { n: Math.round(h.zoneSum / h.zoneN) }) : ""].filter(Boolean).join(" · ") : "";
        return `<div class="lt"><div class="lt-hd"><b>${esc(niceName(name))}</b> <span>${esc((b.n === 1 ? t("health_tCount1") : t("health_tCount", { n: b.n })))}${b.planned ? " · " + esc(t("health_tPlans", { n: b.planned })) : ""}</span></div>
          ${top.length ? `<div class="lt-mu">${esc(top.join(" · "))}</div>` : ""}${hr ? `<div class="lh-hr">${esc(hr)}</div>` : ""}</div>`;
      }).join("")}
    </div>` : `<div class="subnote">—</div>`;

  const remaining = HEALTH.fill && HEALTH.fill.remaining || 0;
  const age = HEALTH.hrAge, cal = HEALTH.hrMaxCal;
  const ageBar = cal && cal.max
    ? `<div class="lh-age">${esc(t("health_calBasis", { m: cal.max, n: cal.lessons }))}</div>`
    : age
    ? `<div class="lh-age">${esc(t("health_ageBasis", { a: age }))} <a href="#" id="lhAgeChange">${esc(t("health_ageChange"))}</a></div>`
    : `<div class="lh-age">${esc(t("health_agePrompt"))} <input id="lhAge" type="number" min="10" max="100" placeholder="${esc(t("health_agePh"))}"> <button id="lhAgeSave">${esc(t("health_ageSave"))}</button></div>`;
  // A row opens if there is anything inside it: a heart-rate trace, a plan,
  // or both. Without a tracker that means every lesson whose plan was saved.
  const hasHr = r => !!(map[healthKey(r)] && map[healthKey(r)].avg != null);
  const openable = r => (connected && hasHr(r)) || !!lessonPlan(r);
  const planCount = lessons.filter(r => lessonPlan(r)).length;

  const monthFmt = new Intl.DateTimeFormat(LANG, { month: "long" }), monthYFmt = new Intl.DateTimeFormat(LANG, { month: "long", year: "numeric" });
  const thisYear = todayStr().slice(0, 4);
  const monthOf = r => { const d = new Date(r.date + "T12:00:00"); return (r.date.slice(0, 4) === thisYear ? monthFmt : monthYFmt).format(d); };
  const groups = [];
  lessons.forEach(r => { const m = monthOf(r); if (!groups.length || groups[groups.length - 1].m !== m) groups.push({ m, rows: [] }); groups[groups.length - 1].rows.push(r); });
  const rowHtml = r => {
    const L = lessonPlan(r), h = connected && map[healthKey(r)];
    const mu = L ? MusclePanel.top(L, 3) : [];
    // Short on purpose: one line on a phone (♥ avg · ▲ top · 🔥 minutes in the zone).
    const hr = h && h.avg != null ? [`♥ ${h.avg}`, h.max != null ? `▲ ${h.max}` : "", h.zoneMin != null ? `🔥 ${h.zoneMin}\u2032` : ""].filter(Boolean).join(" · ")
      : connected ? (h ? t("health_noData") : t("health_pending")) : "";
    return `
        <div class="lh-row${openable(r) ? " openable" : ""}${SYNC.newKeys.has(recKey(r)) ? " lh-new" : ""}" data-key="${esc(healthKey(r))}" data-date="${esc(r.date)}" data-time="${esc(r.time)}" data-cls="${esc(r.className)}" tabindex="0" role="button" aria-expanded="false">
          <div class="lh-when">${healthWhen(r)}</div>
          <div class="lh-cls"><div class="c">${SYNC.newKeys.has(recKey(r)) ? `<span class="lh-newtag">${esc(t("new_badge"))}</span> ` : ""}<b>${esc(niceName(r.className))}</b>${r.teacher ? ` <span class="tch">· ${esc(r.teacher)}</span>` : ""}</div>
            ${mu.length ? `<div class="mu">${esc(mu.join(" · "))}</div>` : `<div class="mu none">${esc(t("health_noPlanShort"))}</div>`}
            ${hr ? `<div class="lh-hr">${esc(hr)}</div>` : ""}</div>
          ${openable(r) ? `<span class="lh-chev" aria-hidden="true">›</span>` : ""}
          <div class="lh-detail" hidden></div>
        </div>`;
  };

  app.innerHTML = `
    ${connected ? (PHONE && cal && cal.max ? "" : ageBar) : `<div class="lh-banner">${esc(PHONE ? t(PHONE_BETA ? "health_betaPhone" : "health_connectPhone") : t("health_connectInvite"))}</div>`}
    ${weekCardHtml()}
    <h2>${esc(t("health_type"))}</h2>
    ${typeRows}
    <h2>${esc(t("health_recent"))}</h2>
    <div class="subnote" style="margin-top:-4px;">${esc(connected ? t(PHONE ? "health_openHintTap" : "health_openHint") : t("health_openHintPlan"))}</div>
    ${!connected && !planCount ? `<div class="subnote nd-first">${esc(t("health_noPlansYet"))}</div>` : ""}
    ${groups.map(g => `<div class="lh-month">${esc(g.m)}</div><div class="lh-list">${g.rows.map(rowHtml).join("")}</div>`).join("")}
    ${connected && remaining ? `<button id="lhMore" class="lh-more">${esc(t("health_more", { n: Math.min(remaining, 15) }))}</button>` : ""}
    ${connected ? `<div class="subnote" style="margin-top:14px;">${esc(t("health_note", { m: HEALTH.durationMin || 60 }))}</div>` : ""}
    ${connected && PHONE && cal && cal.max ? ageBar : ""}
  `;
  wireWeekCard();
  const more = document.getElementById("lhMore");
  if (more) more.addEventListener("click", () => loadHealth(true));
  const saveAge = async (v) => { const r = await send({ cmd: "setHrAge", age: v }); HEALTH.hrAge = r && r.hrAge; renderHealthBody(); };
  const ageBtn = document.getElementById("lhAgeSave");
  if (ageBtn) ageBtn.addEventListener("click", () => saveAge(document.getElementById("lhAge").value));
  const ageIn = document.getElementById("lhAge");
  if (ageIn) ageIn.addEventListener("keydown", e => { if (e.key === "Enter") saveAge(ageIn.value); });
  const ageChange = document.getElementById("lhAgeChange");
  if (ageChange) ageChange.addEventListener("click", e => { e.preventDefault(); HEALTH.hrAge = null; renderHealthBody(); });
  document.querySelectorAll(".lh-row.openable").forEach(row => {
    const toggle = (e) => { if (e.target.closest(".lh-detail")) return; toggleTrace(row); };
    row.addEventListener("click", toggle);
    row.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(e); } });
  });
}

// ── Heart-rate curve (expanded row) ─────────────────────────────────────────
// Zones follow Fitbit's heart-rate-reserve model: max = 220 − age,
// reserve = max − resting; Moderate ≥ 40 %, Vigorous ≥ 60 %, Peak ≥ 85 % of
// the reserve above resting. (Checked against the Google Health app's chart
// for 22 Sep: its lines sit at ≈112 / 134 / 161 bpm = 40 / 60 / 85 %.)
const ZONES = ["light", "moderate", "vigorous", "peak"];
function hrMax() {
  if (HEALTH && HEALTH.hrMaxCal && HEALTH.hrMaxCal.max) return HEALTH.hrMaxCal.max;   // fitted to Fitbit's zones
  if (HEALTH && HEALTH.hrAge) return 220 - HEALTH.hrAge;                            // fallback
  return null;
}
function hrZones(max, rest) {
  if (!max) return null;
  const r = rest || 60, hrr = max - r;
  return { moderate: Math.round(r + 0.40 * hrr), vigorous: Math.round(r + 0.60 * hrr), peak: Math.round(r + 0.85 * hrr) };
}
function zoneOf(v, z) {
  if (!z) return "light";
  return v >= z.peak ? "peak" : v >= z.vigorous ? "vigorous" : v >= z.moderate ? "moderate" : "light";
}
function clockAdd(time, sec) {
  const [h, m] = String(time).split(":").map(Number);
  const tot = (h * 3600 + m * 60 + sec) % 86400;
  return `${pad(Math.floor(tot / 3600))}:${pad(Math.floor(tot % 3600 / 60))}`;
}

// ---------------------------------------------------------------------------
// Muscle map (v1.7.0): this week's coverage + per-lesson panel (musclepanel.js)
// ---------------------------------------------------------------------------
const mmSex = () => (MUSCLE && MUSCLE.body && MUSCLE.body.sex) || "neutral";
const mmStyle = () => (MUSCLE && MUSCLE.mapStyle) || "classic";
// Range (option A, picked by Philip 7 Dec 2026): This week / Last week / Last 30 days.
// Not remembered: each visit opens on This week, or on Last week when this
// week has no plans yet (Monday before the first lesson). A tap holds until
// the page is closed.
let MM_RANGE = null;
const mmDay = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
function rangeSpan(r) {
  const today = MUSCLE.today, sun = mmDay(today, -new Date(today + "T12:00:00Z").getUTCDay());
  if (r === "last") return { a: mmDay(sun, -7), b: mmDay(sun, -1), doneOnly: true };
  if (r === "30") return { a: mmDay(today, -29), b: today, doneOnly: true };
  return { a: sun, b: mmDay(sun, 6), doneOnly: false };
}
function weekItems(r) {
  if (!self.MusclePanel || !MUSCLE || !MUSCLE.ok) return [];
  const { a, b, doneOnly } = rangeSpan(r || "this");
  const wd = new Intl.DateTimeFormat(LANG, { weekday: "short", timeZone: "UTC" });
  return MUSCLE.lessons.filter(l => l.date >= a && l.date <= b && (!doneOnly || l.done)).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time))
    .map(l => ({ lesson: MusclePanel.parse(l.text, l.date), done: l.done, label: `${wd.format(new Date(l.date + "T12:00:00Z"))} ${l.date.slice(8)}.${l.date.slice(5, 7)} ${l.time}` }))
    .filter(x => x.lesson);
}
function mmRange() {
  if (MM_RANGE) return { r: MM_RANGE, auto: false };
  return weekItems("this").length ? { r: "this", auto: false } : { r: "last", auto: true };
}
function weekCardHtml() {
  if (!self.MusclePanel || !MUSCLE || !MUSCLE.ok) return "";
  // The body figure is set once in Settings (signed 6 Dec 2026), not here.
  const T = MusclePanel.t;
  MusclePanel.css();
  const { r, auto } = mmRange(), items = weekItems(r);
  // Phone (option A, signed 7 Dec 2026): a Done/Booked key beside the title
  // instead of the explanation line. Booked only shows in This week.
  const key = PHONE && items.length ? `<span class="mm-key"><span><i class="d"></i>${esc(T("keyDone"))}</span>${r === "this" ? `<span><i class="b"></i>${esc(T("keyBooked"))}</span>` : ""}</span>` : "";
  const chips = [["this", "week"], ["last", "rLast"], ["30", "r30"]].map(([k, s]) =>
    `<button type="button" class="mp-chip${k === r ? " on" : ""}" data-mmr="${k}" aria-pressed="${k === r}">${esc(T(s))}</button>`).join("");
  const sub = !items.length ? T(r === "this" ? "noPlans" : "noPlansRange") : PHONE ? "" : T(r === "this" ? "weekSub" : r === "last" ? "lastSub" : "d30Sub");
  return `<section id="mmRange"><div class="mm-week-hd"><h2>${esc(T("muscles"))}</h2>${key}</div>
    <div class="mp-chips mm-range" role="group" aria-label="${esc(T("muscles"))}">${chips}</div>
    ${auto ? `<div class="subnote mm-auto">${esc(T("autoLast"))}</div>` : ""}
    ${sub ? `<div class="subnote" style="margin-top:-4px;">${esc(sub)}</div>` : ""}
    ${items.length ? `<div class="card" id="mmWeek"></div>` : ""}</section>`;
}
function wireWeekCard() {
  const host = document.getElementById("mmWeek");
  if (host) {
    const { r } = mmRange(), items = weekItems(r), opt = { sex: mmSex(), top: 5 };
    if (r === "30") {
      const { a, b } = rangeSpan(r), df = new Intl.DateTimeFormat(LANG, { day: "numeric", month: "short", timeZone: "UTC" });
      const n = items.length;
      opt.summary = `${n === 1 ? MusclePanel.t("lessons1") : MusclePanel.t("lessonsN", { n })} · ${df.format(new Date(a + "T12:00:00Z"))} – ${df.format(new Date(b + "T12:00:00Z"))}`;
    }
    if (r !== "this") opt.none = MusclePanel.t("notRange");
    MusclePanel.week(host, items, opt);
  }
  document.querySelectorAll("#mmRange [data-mmr]").forEach(btn => btn.addEventListener("click", () => {
    MM_RANGE = btn.dataset.mmr;
    const sec = document.getElementById("mmRange");
    if (sec) { sec.outerHTML = weekCardHtml(); wireWeekCard(); }
  }));
  const sel = document.getElementById("mmBody");
  if (sel) sel.addEventListener("change", async () => {
    const r = await send({ cmd: "setBodyPref", pref: sel.value });
    if (r && r.body) MUSCLE.body = r.body;
    renderHealthBody();
  });
}

async function toggleTrace(row) {
  const det = row.querySelector(".lh-detail");
  const open = row.getAttribute("aria-expanded") !== "true";
  row.setAttribute("aria-expanded", String(open));
  if (!open || det.dataset.loaded) { Motion.fold(det, open); return; }

  // No tracker: the plan is already in hand from getMuscleLessons, and asking
  // for a trace would only hit a bridge that is not connected. Draw the
  // muscle map straight away.
  if (!HEALTH || !HEALTH.connected) {
    const L = lessonPlan({ date: row.dataset.date, time: row.dataset.time, className: row.dataset.cls });
    if (!L) det.innerHTML = `<div class="subnote">${esc(t("health_noPlan"))}</div>`;
    else { det.dataset.loaded = "1"; renderPlanOnly(det, L); }
    Motion.fold(det, true);
    return;
  }

  det.innerHTML = `<div class="subnote">${esc(t("health_traceLoading"))}</div>`;
  Motion.fold(det, true);
  const res = await send({ cmd: "getLessonTrace", date: row.dataset.date, time: row.dataset.time, className: row.dataset.cls });
  if (!res || !res.ok) { det.innerHTML = `<div class="subnote">${esc(t("health_traceErr", { e: (res && res.error) || "?" }))}</div>`; return; }
  // Connected, but this lesson has no heart rate (watch left at home, sync
  // gap). The plan still does, so show the muscles rather than nothing.
  if (!res.pts || !res.pts.some(v => v != null)) {
    const L = self.MusclePanel && res.planText ? MusclePanel.parse(res.planText, res.planDate) : lessonPlan({ date: row.dataset.date, time: row.dataset.time, className: row.dataset.cls });
    if (!L) { det.innerHTML = `<div class="subnote">${esc(t("health_traceNone"))}</div>`; return; }
    det.dataset.loaded = "1";
    Motion.grow(det, () => renderPlanOnly(det, L, t("health_traceNone")));
    return;
  }
  det.dataset.loaded = "1";
  Motion.grow(det, () => renderTrace(det, res, row.dataset.time, (HEALTH.health || {})[row.dataset.key], row.dataset.key));
}

// The expanded row without a heart-rate curve: just the lesson's muscle map.
// Same MusclePanel the connected view puts under the chart.
function renderPlanOnly(det, lesson, note) {
  det.innerHTML = `${note ? `<div class="subnote">${esc(note)}</div>` : ""}<div class="mp-host"></div>`;
  MusclePanel.panel(det.querySelector(".mp-host"), lesson, { sex: mmSex(), style: mmStyle() });
}

function renderTrace(det, res, time, summary, key) {
  const pts = res.pts, step = res.step || 10;
  const PT = lessonParts(res, pts, step);
  const ML = self.MusclePanel && res.planText ? MusclePanel.parse(res.planText, res.planDate) : null;
  const z = hrZones(hrMax(), res.rest);
  const vals = pts.filter(v => v != null);
  const dMin = Math.min(...vals), dMax = Math.max(...vals);
  const yMin = Math.max(30, Math.floor((dMin - 10) / 10) * 10);
  const yMax = Math.ceil((Math.max(dMax + 8, z ? z.vigorous + 8 : 0)) / 10) * 10;
  const W = Math.max(280, det.clientWidth || 600), H = PT ? 226 : 190;
  const L = 8, R = 44, T = PT ? 24 : 10, B = 24;
  const x = i => L + (W - L - R) * (i / Math.max(1, pts.length - 1));
  const y = v => T + (H - T - B) * (1 - (v - yMin) / (yMax - yMin));

  let bands = "", lines = "", labels = "";
  if (z) {
    const edges = [["moderate", z.moderate], ["vigorous", z.vigorous], ["peak", z.peak]];
    const tops = [z.moderate, z.vigorous, z.peak, Infinity];
    ZONES.forEach((name, k) => {
      const lo = k === 0 ? yMin : tops[k - 1], hi = Math.min(tops[k], yMax);
      if (hi <= yMin || lo >= yMax) return;
      bands += `<rect x="${L}" y="${y(hi)}" width="${W - L - R}" height="${Math.max(0, y(Math.max(lo, yMin)) - y(hi))}" class="z-band z-${name}"/>`;
    });
    edges.forEach(([name, v]) => {
      if (v <= yMin || v >= yMax) return;
      lines += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="z-line z-${name}"/>`;
      labels += `<text x="${W - R + 6}" y="${y(v) + 4}" class="ax">${v}</text>`;
    });
  } else {
    [yMin, Math.round((yMin + yMax) / 2), yMax].forEach(v => { labels += `<text x="${W - R + 6}" y="${y(v) + 4}" class="ax">${v}</text>`; });
  }
  // Curve: one path per zone run so colour follows the zone; gaps break the line.
  let paths = "", cur = null, d = "";
  const flush = () => { if (d) paths += `<path d="${d}" class="hr z-${cur}"/>`; d = ""; };
  for (let i = 0; i < pts.length; i++) {
    const v = pts[i];
    if (v == null) { flush(); cur = null; continue; }
    const zn = zoneOf(v, z);
    if (zn !== cur) {
      const prev = i > 0 && pts[i - 1] != null ? `M${x(i - 1).toFixed(1)},${y(pts[i - 1]).toFixed(1)}L` : "M";
      flush(); cur = zn; d = prev + `${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    } else d += `L${x(i).toFixed(1)},${y(v).toFixed(1)}`;
  }
  flush();
  const n = pts.length, times = [0, Math.floor(n / 2), n - 1];
  const tlabels = times.map((i, k) => `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="${k === 0 ? "start" : k === 2 ? "end" : "middle"}">${clockAdd(time, i * step)}</text>`).join("");

  // Minutes per zone: Fitbit's own zone minutes when the lesson has them — the
  // same source as the 🔥 chip and the Google Health app — so the numbers
  // never disagree. Only lessons without them fall back to counting the curve.
  let mins;
  if (summary && summary.zones) {
    const zz = summary.zones;
    const mod = Math.round(zz.fatBurn), vig = Math.round(zz.cardio / 2), pk = Math.round(zz.peak / 2);
    const total = Math.round(vals.length * step / 60);
    mins = { light: Math.max(0, total - mod - vig - pk), moderate: mod, vigorous: vig, peak: pk };
  } else {
    const secs = { light: 0, moderate: 0, vigorous: 0, peak: 0 };
    vals.forEach(v => { secs[zoneOf(v, z)] += step; });
    mins = { light: Math.round(secs.light / 60), moderate: Math.round(secs.moderate / 60), vigorous: Math.round(secs.vigorous / 60), peak: Math.round(secs.peak / 60) };
  }
  const legend = z || (summary && summary.zones)
    ? ZONES.map(k => `<span class="lg"><i class="z-dot z-${k}"></i>${esc(t("health_zoneTime", { z: t("health_z_" + k), n: mins[k] }))}</span>`).join("")
    : "";
  const rest = res.rest ? `<span class="lg muted">${esc(t("health_restNote", { r: res.rest }))}</span>` : "";

  det.innerHTML = `
    <div class="lh-chart" dir="ltr">
      <svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="heart rate">
        ${bands}<g class="lp"></g>${lines}${paths}${labels}${tlabels}
        <line class="xh" y1="${T}" y2="${H - B}" x1="0" x2="0" visibility="hidden"/>
        <rect class="hit" x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}"/>
        <g class="lp-h"></g>
      </svg>
      <div class="lh-tip" hidden></div>
    </div>
    <div class="lh-legend">${legend}${rest}</div>
    ${PT ? `<div class="lp-bar"></div>` : ""}${ML ? `<details class="lp-plan" dir="ltr"><summary>${esc(t("parts_plan"))}</summary><div class="mp-host"></div></details>` : ""}`;

  const svg = det.querySelector("svg"), xh = det.querySelector(".xh"), tip = det.querySelector(".lh-tip");
  const hit = det.querySelector(".hit");
  hit.addEventListener("mousemove", e => {
    const box = svg.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = Math.max(0, Math.min(n - 1, Math.round((px - L) / (W - L - R) * (n - 1))));
    const v = pts[i];
    xh.setAttribute("x1", x(i)); xh.setAttribute("x2", x(i)); xh.setAttribute("visibility", "visible");
    if (v == null) { tip.hidden = true; return; }
    tip.hidden = false;
    tip.innerHTML = `<b>${v} bpm</b> · ${clockAdd(time, i * step)}${z ? ` · ${esc(t("health_z_" + zoneOf(v, z)))}` : ""}${PT ? partsTipHtml(PT, i * step) : ""}`;
    const tx = Math.min(Math.max(x(i) - tip.offsetWidth / 2, 0), W - tip.offsetWidth);
    tip.style.left = tx + "px"; tip.style.top = Math.max(0, y(v) - 34) + "px";
  });
  hit.addEventListener("mouseleave", () => { tip.hidden = true; xh.setAttribute("visibility", "hidden"); if (MP) MP.preview(null); });
  // Muscle panel under the chart; hovering a part on the chart previews its muscles.
  const MP = ML ? MusclePanel.panel(det.querySelector(".mp-host"), ML, { sex: mmSex(), modeText: partsModeText, style: mmStyle() }) : null;
  if (MP && PT) hit.addEventListener("mousemove", e => {
    const px = e.clientX - svg.getBoundingClientRect().left;
    const sec = Math.max(0, Math.min(n - 1, Math.round((px - L) / (W - L - R) * (n - 1)))) * step;
    const h = LessonParts.at(PT.segs, PT.plan, sec);
    MP.preview(h && h.seg.key !== "W" ? h.seg.key : null);
  });

  if (PT) {
    const geo = { L, R, T, B, W, H, n, step, xs: sec => x(Math.min(n - 1, sec / step)), total: n * step };
    PT.det = det; PT.geo = geo; PT.key = key;
    drawParts(PT);
    det.querySelector(".lp-h").addEventListener("pointerdown", e => {
      const h = e.target.closest(".lp-grip"); if (!h) return;
      e.preventDefault(); e.stopPropagation();
      PART_DRAG = { PT, i: +h.dataset.i, edge: h.dataset.edge, svg };
      tip.hidden = true; xh.setAttribute("visibility", "hidden");
    });
  }
}

// ---------------------------------------------------------------------------
// Experimental: the workout plan's parts on the heart-rate chart.
// Placement is an estimate (LessonParts.guessV1) until the user drags an edge;
// fix-ups are stored per lesson (bsab_lesson_parts) and win over the guess.
// ---------------------------------------------------------------------------
let PART_DRAG = null;
function lessonParts(res, pts, step) {
  if (!res.planText || !self.LessonPlanParser || !self.LessonParts) return null;
  try {
    const plan = LessonPlanParser.parsePlan(res.planText, { date: res.planDate });
    const auto = LessonParts.guessV1(plan, pts, step);
    if (!auto) return null;
    return { plan, auto, segs: LessonParts.applySaved(auto, res.parts), fixed: !!(res.parts && res.parts.segs) };
  } catch (e) { return null; }
}
function partName(s) { return s.key === "W" ? t("parts_warm") : `${s.key} · ${s.label}`; }
function drawParts(PT) {
  const { L, R, T, B, W, H, xs } = PT.geo, det = PT.det;
  let g = "", hg = "";
  PT.segs.forEach((s, i) => {
    const x0 = xs(s.t0), x1 = xs(s.t1), w = Math.max(1, x1 - x0);
    const cls = s.key === "W" ? "w" : (i % 2 ? "a" : "b");
    g += `<rect class="lp-band ${cls}" x="${x0}" y="${T}" width="${w}" height="${H - T - B}"/>`;
    const full = partName(s), fit = Math.floor((w - 6) / 6.2);
    const lbl = full.length <= fit ? full : fit >= 8 ? full.slice(0, fit - 1).trimEnd() + "…" : w > 14 ? s.key : "";
    if (lbl) g += `<text class="lp-lbl" x="${x0 + 3}" y="${T - 7}">${esc(lbl)}</text>`;
    if (s.locked && s.blockIndex != null) {
      for (const k of LessonPlanParser.blockTimeline(PT.plan.blocks[s.blockIndex]) || []) {
        if (k.kind !== "work") continue;
        const a = xs(s.t0 + k.t0), b = xs(s.t0 + k.t1);
        g += `<rect class="lp-slot" x="${a}" y="${H - B - 9}" width="${Math.max(1, b - a - 0.5)}" height="7"/>`;
      }
    }
    ["t0", "t1"].forEach(edge => {
      if (edge === "t0" && s.key === "W") return;                 // the lesson start is fixed
      const ex = xs(s[edge]);
      hg += `<g class="lp-grip" data-i="${i}" data-edge="${edge}"><rect x="${ex - 6}" y="${T}" width="12" height="${H - T - B}"/><line x1="${ex}" x2="${ex}" y1="${T}" y2="${H - B}"/></g>`;
    });
  });
  det.querySelector(".lp").innerHTML = g;
  det.querySelector(".lp-h").innerHTML = hg;
  const bar = det.querySelector(".lp-bar");
  if (bar) bar.innerHTML = `<span class="lp-pill">${esc(t("parts_exp"))}</span> ${esc(t(PT.fixed ? "parts_fixed" : "parts_est"))}` +
    (PT.fixed ? ` <a href="#" class="lp-reset">${esc(t("parts_reset"))}</a>` : "");
  const r = det.querySelector(".lp-reset");
  if (r) r.addEventListener("click", async e => {
    e.preventDefault();
    PT.segs = LessonParts.applySaved(PT.auto, null); PT.fixed = false;
    drawParts(PT);
    await send({ cmd: "saveLessonParts", key: PT.key, segs: null });
  });
}
function partsTipHtml(PT, sec) {
  const hit = LessonParts.at(PT.segs, PT.plan, sec);
  if (!hit) return ` · <span class="muted">${esc(t("parts_between"))}</span>`;
  let h = ` · ${esc(partName(hit.seg))}`;
  if (hit.slot) h += ` · ${esc(t("parts_round", { r: hit.slot.round }))} · ${hit.slot.kind === "work" ? `<b>${esc(hit.slot.item + " " + (hit.slot.name || ""))}</b>` : esc(t("parts_rest"))}`;
  return h;
}
function partsModeText(b) {
  const mm = sec => `${Math.floor(sec / 60)}:${pad(Math.round(sec % 60))}`;
  switch (b.mode) {
    case "ROUNDS": return `${b.rounds} × ${b.work ? `${b.work}s / ${b.rest || 0}s` : "rounds"} · ${mm(LessonParts.planSec(b))}`;
    case "INTERVAL": return `${b.sets || ""} × ${b.work}s / ${b.rest}s · ${mm(LessonParts.planSec(b))}`;
    case "EMOM": return `EMOM ${b.durationMin} min`;
    case "EVERY_X": return `every ${mm(b.period)} × ${b.sets}`;
    case "CHIPPER": return `${b.targetReps ? b.targetReps + " reps · " : ""}cap ${mm(LessonParts.planSec(b))}`;
    case "AMRAP": return `AMRAP ${b.durationMin} min`;
    case "PAIR_SETS": case "SETS_EACH": return `${b.sets} sets${b.rest ? ` · rest ${b.rest}s` : ""} · ≈${mm(LessonParts.planSec(b))}`;
    default: return b.mode || "";
  }
}
window.addEventListener("pointermove", e => {
  if (!PART_DRAG) return;
  const { PT, i, edge, svg } = PART_DRAG, g = PT.geo;
  const px = e.clientX - svg.getBoundingClientRect().left;
  const sec = Math.round(Math.max(0, Math.min(g.total, (px - g.L) / (g.W - g.L - g.R) * (g.n - 1) * g.step)) / 5) * 5;
  LessonParts.moveEdge(PT.segs, i, edge, sec, g.total);
  drawParts(PT);
});
window.addEventListener("pointerup", async () => {
  if (!PART_DRAG) return;
  const PT = PART_DRAG.PT; PART_DRAG = null;
  PT.fixed = true; drawParts(PT);
  await send({ cmd: "saveLessonParts", key: PT.key, guess: LessonParts.VERSION,
    segs: PT.segs.map(s => ({ key: s.key, t0: s.t0, t1: s.t1 })),
    auto: PT.auto.map(s => ({ key: s.key, t0: s.t0, t1: s.t1 })) });
});

async function loadHealth(fill) {
  const btn = document.getElementById("lhMore");
  if (btn) { btn.disabled = true; btn.textContent = t("health_loading"); }
  const since = new Date(Date.now() - HEALTH_DAYS * 864e5);
  const sinceStr = `${since.getFullYear()}-${pad(since.getMonth() + 1)}-${pad(since.getDate())}`;
  [HEALTH, MUSCLE] = await Promise.all([
    send({ cmd: "getLessonHealth", fill: !!fill }),
    send({ cmd: "getMuscleLessons", since: sinceStr }).catch(() => null)
  ]);
  renderHealthBody();
}

function renderHealth() {
  renderHealthBody();                    // cached numbers (or loading state) right away
  loadHealth(true);                      // then top up missing lessons and re-render
}

// ---------------------------------------------------------------------------
// Compare view
// ---------------------------------------------------------------------------
function periodRange(key) {
  const now = new Date();
  if (key === "thisMonth") return [`${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`, todayStr()];
  if (key === "lastMonth") {
    const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const e = new Date(now.getFullYear(), now.getMonth(), 0);
    return [`${s.getFullYear()}-${pad(s.getMonth() + 1)}-${pad(s.getDate())}`, `${e.getFullYear()}-${pad(e.getMonth() + 1)}-${pad(e.getDate())}`];
  }
  if (key === "thisYear") return [`${now.getFullYear()}-01-01`, todayStr()];
  if (key === "lastYear") return [`${now.getFullYear() - 1}-01-01`, `${now.getFullYear() - 1}-12-31`];
  return [null, null];
}
function recordsInRange(records, from, to) { return records.filter(r => (!from || r.date >= from) && (!to || r.date <= to)); }
function compareStatBlock(records) {
  const agg = aggregate(records);
  const topType = Object.entries(agg.byType).sort((a, b) => b[1] - a[1])[0];
  const topTeacher = Object.entries(agg.byTeacher).sort((a, b) => b[1] - a[1])[0];
  return { attended: agg.attendedCount, lateCancelRate: agg.lateCancelRate, avgPerWeek: agg.avgPerWeek, topType: topType ? topType[0] : "—", topTeacher: topTeacher ? topTeacher[0] : "—" };
}
function renderCompareRow(label, value, deltaHtml) {
  return `<div class="comparerow"><span>${esc(label)}</span><b>${esc(value)}${deltaHtml || ""}</b></div>`;
}
// Small inline delta badge comparing `value` against `baseline` (B relative to A).
function deltaBadge(value, baseline, higherIsBetter) {
  if (!baseline) return "";
  const diff = ((value - baseline) / baseline) * 100;
  if (Math.abs(diff) < 5) return "";
  const good = higherIsBetter ? diff > 0 : diff < 0;
  return ` <span class="delta ${good ? "up" : "down"}" style="display:inline;margin:0 0 0 6px;">${diff > 0 ? "▲" : "▼"}${Math.abs(Math.round(diff))}%</span>`;
}
let compareSel = { a: "thisMonth", b: "lastMonth" };
function renderCompare() {
  const app = document.getElementById("app");
  const opts = ["thisMonth", "lastMonth", "thisYear", "lastYear"];
  const optLabel = k => t("compare_" + k);
  const [fa, ta] = periodRange(compareSel.a), [fb, tb] = periodRange(compareSel.b);
  const countable = r => ["attended", "lateCancel", "cancelled", "noShow"].includes(r.status);
  const A = compareStatBlock(recordsInRange(ALL_RECORDS.filter(countable), fa, ta));
  const B = compareStatBlock(recordsInRange(ALL_RECORDS.filter(countable), fb, tb));
  app.innerHTML = `
    <div class="comparebar">
      <label>${esc(t("compare_period"))} A: <select id="cmpA">${opts.map(o => `<option value="${o}" ${compareSel.a === o ? "selected" : ""}>${esc(optLabel(o))}</option>`).join("")}</select></label>
      <label>${esc(t("compare_period"))} B: <select id="cmpB">${opts.map(o => `<option value="${o}" ${compareSel.b === o ? "selected" : ""}>${esc(optLabel(o))}</option>`).join("")}</select></label>
    </div>
    <div class="comparegrid">
      <div class="compareside"><h3>${esc(optLabel(compareSel.a))}</h3>
        ${renderCompareRow(t("compare_classes"), A.attended)}
        ${renderCompareRow(t("compare_avgWeek"), A.avgPerWeek.toFixed(1))}
        ${renderCompareRow(t("compare_lateCancelRate"), pct(A.lateCancelRate) + "%")}
        ${renderCompareRow(t("compare_topType"), A.topType)}
        ${renderCompareRow(t("compare_topTeacher"), A.topTeacher)}
      </div>
      <div class="comparevs">VS</div>
      <div class="compareside"><h3>${esc(optLabel(compareSel.b))}</h3>
        ${renderCompareRow(t("compare_classes"), B.attended, deltaBadge(B.attended, A.attended, true))}
        ${renderCompareRow(t("compare_avgWeek"), B.avgPerWeek.toFixed(1), deltaBadge(B.avgPerWeek, A.avgPerWeek, true))}
        ${renderCompareRow(t("compare_lateCancelRate"), pct(B.lateCancelRate) + "%", deltaBadge(B.lateCancelRate, A.lateCancelRate, false))}
        ${renderCompareRow(t("compare_topType"), B.topType)}
        ${renderCompareRow(t("compare_topTeacher"), B.topTeacher)}
      </div>
    </div>`;
  document.getElementById("cmpA").addEventListener("change", e => { compareSel.a = e.target.value; renderCompare(); });
  document.getElementById("cmpB").addEventListener("change", e => { compareSel.b = e.target.value; renderCompare(); });
}

// ---------------------------------------------------------------------------
// Confetti
// ---------------------------------------------------------------------------
function burstConfetti() {
  const canvas = document.getElementById("confettiCanvas");
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  canvas.classList.remove("hidden");
  const ctx = canvas.getContext("2d");
  const colors = ["#00e0a0", "#00a87a", "#e6b800", "#ffffff", "#7fe0bf"];
  const particles = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width, y: -20 - Math.random() * 100,
    vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3,
    size: 5 + Math.random() * 5, color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * 360, vr: (Math.random() - 0.5) * 10
  }));
  const start = Date.now();
  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const elapsed = Date.now() - start;
    particles.forEach(p => {
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180);
      ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    if (elapsed < 2200) requestAnimationFrame(frame);
    else { ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.classList.add("hidden"); }
  }
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------------------
// Story mode
// ---------------------------------------------------------------------------
function buildStorySlides() {
  const agg = aggregate(ALL_RECORDS);
  const badges = computeBadges(agg);
  const persona = computePersona(agg);
  const name = (STATE.client && STATE.client.name) || "";
  const photo = (STATE.client && STATE.client.photo) || "";
  const avatar = photo ? `<img src="${esc(photo)}" alt="">` : (name ? esc(name.trim()[0]) : "🏋");
  const slides = [];

  slides.push({
    confetti: false,
    html: `<div class="story-avatar">${avatar}</div>
      <div class="story-title">${esc(t("story_welcome", { name: esc(name) }))}</div>
      <div class="story-sub">${esc(t("story_welcome_sub"))}</div>`
  });

  if (agg.attendedCount) {
    slides.push({
      confetti: agg.attendedCount >= 25,
      html: `<div class="story-eyebrow">${esc(t("title"))}</div>
        <div class="story-big">${agg.attendedCount}</div>
        <div class="story-sub">${esc(t("story_total_sub", { h: agg.estHours }))}</div>`
    });
  }
  const topWdIdx = agg.byWeekday.indexOf(Math.max(...agg.byWeekday));
  if (agg.byWeekday[topWdIdx] > 0) {
    slides.push({
      html: `<div class="story-title">${esc(t("story_day", { day: (WDFULL[LANG] || WDFULL.en)[topWdIdx] }))}</div>
        <div class="story-sub">${esc(t("story_day_sub", { n: agg.byWeekday[topWdIdx] }))}</div>`
    });
  }
  const topTeacher = Object.entries(agg.byTeacher).sort((a, b) => b[1] - a[1])[0];
  if (topTeacher) {
    slides.push({
      html: `<div class="story-eyebrow">${esc(t("story_teacher_eyebrow"))}</div>
        <div class="story-title">${esc(topTeacher[0])}</div>
        <div class="story-sub">${esc(t("story_teacher_sub", { n: topTeacher[1] }))}</div>`
    });
  }
  const streak = Math.max(agg.currentStreak, agg.longestStreak);
  if (streak > 0) {
    slides.push({
      confetti: streak >= 8,
      html: `<div class="story-big">${streak}</div>
        <div class="story-title">${esc(t("story_streak", { n: streak }))}</div>
        <div class="story-sub">${esc(t("story_streak_sub"))}</div>`
    });
  }
  slides.push({
    confetti: true,
    html: `<div class="story-eyebrow">${esc(t("story_persona_eyebrow"))}</div>
      <div class="story-title">${esc(persona.title)}</div>
      <div class="story-sub">${esc(persona.subtitle)}</div>`
  });
  const earnedCount = badges.filter(b => b.earned).length;
  slides.push({
    html: `<div class="story-title">${esc(t("story_badges", { n: earnedCount, total: badges.length }))}</div>
      <div class="story-badgegrid">${badges.map(b => `<div class="sbi ${b.earned ? "on" : ""}" title="${esc(t("badge_" + b.id + "_t"))}">${b.icon}</div>`).join("")}</div>`
  });
  slides.push({
    html: `<div class="story-title">${esc(t("story_share_title"))}</div>
      <div class="story-sub">${esc(t("story_share_sub"))}</div>
      <div style="margin-top:18px;"><button class="primary" id="storyShareBtn">${esc(t("shareImg"))}</button></div>`
  });
  return slides;
}

function renderStorySlide() {
  const overlay = document.getElementById("storyOverlay");
  if (!overlay) return;
  const dots = overlay.querySelectorAll(".story-dots i");
  dots.forEach((d, i) => d.classList.toggle("done", i <= storyIndex));
  const body = overlay.querySelector(".story-body");
  body.innerHTML = `<div class="story-slide">${storySlides[storyIndex].html}</div>`;
  const prevBtn = overlay.querySelector(".story-prev"), nextBtn = overlay.querySelector(".story-next");
  prevBtn.style.visibility = storyIndex === 0 ? "hidden" : "visible";
  nextBtn.textContent = storyIndex === storySlides.length - 1 ? t("story_done") : t("story_next");
  if (storySlides[storyIndex].confetti) setTimeout(burstConfetti, 150);
  const shareBtn = document.getElementById("storyShareBtn");
  if (shareBtn) shareBtn.addEventListener("click", exportShareImage);
}

function openStory() {
  storySlides = buildStorySlides();
  storyIndex = 0;
  const app = document.getElementById("app");
  app.innerHTML = `
    <div class="story-overlay" id="storyOverlay">
      <button class="story-close" id="storyCloseBtn">${t("story_close")}</button>
      <div class="story-dots">${storySlides.map(() => `<i><b></b></i>`).join("")}</div>
      <div class="story-body"></div>
      <div class="story-nav"><button class="story-prev">${t("story_prev")}</button><button class="story-next">${t("story_next")}</button></div>
    </div>`;
  renderStorySlide();
  document.getElementById("storyCloseBtn").addEventListener("click", () => setView("dashboard"));
  document.querySelector(".story-prev").addEventListener("click", () => { if (storyIndex > 0) { storyIndex--; renderStorySlide(); } });
  document.querySelector(".story-next").addEventListener("click", () => {
    if (storyIndex < storySlides.length - 1) { storyIndex++; renderStorySlide(); } else setView("dashboard");
  });
}

// ---------------------------------------------------------------------------
// Share / export
// ---------------------------------------------------------------------------
// Shared card scaffold: dark gradient background + brand header + footer.
// Returns the canvas + ctx with the "safe" content area (below header, above
// footer) so each template only needs to draw its own middle section.
function shareCardBase(name) {
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1350;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, "#04241b"); grad.addColorStop(1, "#0c2b24");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, c.width, c.height);
  ctx.textAlign = "center";

  ctx.fillStyle = "#00e0a0";
  ctx.font = "700 40px Rubik, sans-serif";
  ctx.fillText("Auto-Book", c.width / 2, 100);
  ctx.font = "400 30px Rubik, sans-serif";
  ctx.fillStyle = "#eafff5";
  ctx.fillText(name || "", c.width / 2, 148);

  ctx.font = "400 26px Rubik, sans-serif";
  ctx.fillStyle = "#7fe0bf";
  ctx.fillText("boostapp.co.il", c.width / 2, c.height - 60);
  return { c, ctx };
}
function downloadCanvas(c, filename) {
  c.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });
}

function drawShareWrapped(ctx, c, agg, persona) {
  ctx.font = "800 220px Rubik, sans-serif";
  ctx.fillStyle = "#00e0a0";
  ctx.fillText(String(agg.attendedCount), c.width / 2, 480);
  ctx.font = "500 40px Rubik, sans-serif";
  ctx.fillStyle = "#eafff5";
  ctx.fillText("classes attended", c.width / 2, 540);

  ctx.font = "700 44px Rubik, sans-serif";
  ctx.fillStyle = "#fff";
  wrapCanvasText(ctx, persona.title, c.width / 2, 660, 900, 52);

  const stats = ["🔥 " + Math.max(agg.currentStreak, agg.longestStreak) + " wk streak", "≈" + agg.estHours + " hours trained", agg.variety + " class types tried"];
  ctx.font = "500 38px Rubik, sans-serif";
  ctx.fillStyle = "#cdf3e4";
  stats.forEach((s, i) => ctx.fillText(s, c.width / 2, 880 + i * 60));
}

function drawShareStreak(ctx, c, agg) {
  const streak = Math.max(agg.currentStreak, agg.longestStreak);
  ctx.font = "800 180px Rubik, sans-serif";
  ctx.fillStyle = "#00e0a0";
  ctx.fillText("🔥", c.width / 2, 480);
  ctx.font = "800 260px Rubik, sans-serif";
  ctx.fillText(String(streak), c.width / 2, 760);
  ctx.font = "500 44px Rubik, sans-serif";
  ctx.fillStyle = "#eafff5";
  ctx.fillText("week streak", c.width / 2, 830);
  ctx.font = "400 34px Rubik, sans-serif";
  ctx.fillStyle = "#cdf3e4";
  ctx.fillText(agg.currentStreak >= agg.longestStreak ? "…and still going" : "personal best so far", c.width / 2, 900);
}

function drawShareBadges(ctx, c, agg) {
  const badges = computeBadges(agg);
  const earned = badges.filter(b => b.earned);
  ctx.font = "800 130px Rubik, sans-serif";
  ctx.fillStyle = "#00e0a0";
  ctx.fillText(`${earned.length}/${badges.length}`, c.width / 2, 420);
  ctx.font = "500 40px Rubik, sans-serif";
  ctx.fillStyle = "#eafff5";
  ctx.fillText("achievements unlocked", c.width / 2, 480);

  const cols = 5, size = 130, gap = 24;
  const gridW = cols * size + (cols - 1) * gap;
  const startX = (c.width - gridW) / 2;
  badges.forEach((b, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = startX + col * (size + gap), y = 600 + row * (size + gap);
    ctx.fillStyle = b.earned ? "rgba(0,224,160,0.16)" : "rgba(255,255,255,0.06)";
    roundRect(ctx, x, y, size, size, 18); ctx.fill();
    ctx.font = "60px sans-serif";
    ctx.globalAlpha = b.earned ? 1 : 0.35;
    ctx.fillText(b.icon, x + size / 2, y + size / 2 + 22);
    ctx.globalAlpha = 1;
  });
}

function drawShareWeekday(ctx, c, agg) {
  const labels = WDFULL[LANG] || WDFULL.en;
  const max = Math.max(1, ...agg.byWeekday);
  const topIdx = agg.byWeekday.indexOf(max);
  ctx.font = "700 52px Rubik, sans-serif";
  ctx.fillStyle = "#eafff5";
  ctx.fillText(labels[topIdx] + " is your day", c.width / 2, 420);
  ctx.font = "800 120px Rubik, sans-serif";
  ctx.fillStyle = "#00e0a0";
  ctx.fillText(String(max) + " classes", c.width / 2, 560);

  const barW = 100, gap = 26, totalW = 7 * barW + 6 * gap, startX = (c.width - totalW) / 2, base = 950, maxH = 260;
  agg.byWeekday.forEach((n, i) => {
    const h = Math.max(6, (n / max) * maxH);
    ctx.fillStyle = i === topIdx ? "#00e0a0" : "rgba(255,255,255,0.18)";
    roundRect(ctx, startX + i * (barW + gap), base - h, barW, h, 10); ctx.fill();
    ctx.font = "400 26px Rubik, sans-serif";
    ctx.fillStyle = "#cdf3e4";
    ctx.fillText((WDSHORT[LANG] || WDSHORT.en)[i], startX + i * (barW + gap) + barW / 2, base + 40);
  });
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function exportShareImage(template) {
  const agg = aggregate(ALL_RECORDS);
  const persona = computePersona(agg);
  const name = (STATE.client && STATE.client.name) || "";
  const { c, ctx } = shareCardBase(name);
  const draw = { wrapped: drawShareWrapped, streak: drawShareStreak, badges: drawShareBadges, weekday: drawShareWeekday }[template] || drawShareWrapped;
  draw(ctx, c, agg, persona);
  downloadCanvas(c, `boost-${template || "wrapped"}-card.png`);
}
function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "", lines = [];
  words.forEach(w => {
    const test = line ? line + " " + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  });
  lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
}

function exportCsvFile() {
  const header = ["date", "weekday", "time", "className", "teacher", "status"];
  const rows = ALL_RECORDS.slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .map(r => [r.date, r.weekday, r.time, r.className, r.teacher, r.status]);
  const csv = [header].concat(rows).map(row => row.map(v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "boost-class-history.csv";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---------------------------------------------------------------------------
// View switching + boot
// ---------------------------------------------------------------------------
function setView(view) {
  CURRENT_VIEW = view;
  document.querySelectorAll("#viewTabs button").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  if (view === "dashboard") renderDashboard();
  else if (view === "story") openStory();
  else if (view === "compare") renderCompare();
  else if (view === "health") renderHealth();
}

// Saved history shows at once; then one quiet check for lessons that are new
// or changed since, with a small "Checking…" line on top. Past lessons don't
// change, so nothing that is already on screen waits for the network.
const SYNC = { busy: false, newKeys: new Set(), msg: "", timer: null, run: 0 };
function recKey(r) { return `${r.date}|${r.time}|${r.className}`; }
function syncBar() {
  let bar = document.getElementById("syncBar");
  if (!bar) {
    const app = document.getElementById("app");
    if (!app) return;
    bar = document.createElement("div");
    bar.id = "syncBar"; bar.className = "syncbar"; bar.setAttribute("role", "status"); bar.setAttribute("aria-live", "polite");
    app.parentNode.insertBefore(bar, app);
  }
  const text = SYNC.busy ? t("sync_checking") : SYNC.msg;
  bar.hidden = !text;
  bar.innerHTML = text ? `${SYNC.busy ? `<span class="spin" aria-hidden="true"></span>` : ""}<span>${esc(text)}</span>` : "";
}
function syncDone(msg) {
  SYNC.busy = false; SYNC.msg = msg || ""; syncBar();
  clearTimeout(SYNC.timer);
  if (msg) SYNC.timer = setTimeout(() => { SYNC.msg = ""; syncBar(); }, 5000);
}

async function loadAndRender() {
  const run = ++SYNC.run;
  const saved = await send({ cmd: "getHistory", cachedOnly: true }).catch(() => null);
  const hadSaved = !!(saved && (saved.records || []).length);
  if (hadSaved) {
    ALL_RECORDS = saved.records; META = saved;
    // Health: saved tracker numbers only for now; the top-up runs once the
    // history check below is done (it may bring new lessons to fill).
    if (CURRENT_VIEW === "health") { renderHealthBody(); loadHealth(false); } else setView(CURRENT_VIEW);
  }
  SYNC.busy = hadSaved; SYNC.msg = ""; syncBar();
  // What was on screen, with its outcome, so we can tell what is new.
  const before = new Map(ALL_RECORDS.map(r => [recKey(r), r.status]));
  let res = null;
  try { res = await send({ cmd: "getHistory" }); } catch (e) {}
  if (run !== SYNC.run) return;          // a newer refresh took over
  if (!res || !Array.isArray(res.records)) {
    if (!hadSaved) { ALL_RECORDS = []; META = res || {}; setView(CURRENT_VIEW); }
    syncDone(hadSaved ? t("sync_failed") : "");
    return;
  }
  const fresh = hadSaved ? res.records.filter(r => before.get(recKey(r)) !== r.status) : [];
  const changed = !hadSaved || fresh.length || res.records.length !== ALL_RECORDS.length;
  fresh.forEach(r => SYNC.newKeys.add(recKey(r)));
  ALL_RECORDS = res.records; META = res;
  const n = fresh.filter(r => r.status === "attended").length || fresh.length;
  syncDone(!hadSaved ? "" : res.lastError && !fresh.length ? t("sync_failed")
    : n ? (n === 1 ? t("sync_new1") : t("sync_newN", { n })) : "");
  if (changed) setView(CURRENT_VIEW);
  else if (CURRENT_VIEW === "health") loadHealth(true);
}

async function boot() {
  try {
    const state = await send({ cmd: "getState" });
    CFG = (state && state.config) || CFG;
    // Same table, same studio — see classtypes.js.
    if (self.ClassTypes) ClassTypes.setStudio(CFG.companyNum);
    STATE = state || {};
  } catch (e) {}
  applyLang(CFG.lang || "en");
  applyTheme(CFG.theme || "system");

  document.querySelectorAll("#viewTabs button").forEach(b => b.addEventListener("click", () => setView(b.dataset.view)));

  const refreshBtn = document.getElementById("refreshBtn");
  const resyncBtn = document.getElementById("resyncBtn");
  refreshBtn.addEventListener("click", async () => {
    refreshBtn.disabled = true; refreshBtn.textContent = t("refreshing");
    await loadAndRender();
    refreshBtn.disabled = false; refreshBtn.textContent = t("refresh");
  });
  resyncBtn.addEventListener("click", async () => {
    resyncBtn.disabled = true; resyncBtn.textContent = t("resyncing");
    const res = await send({ cmd: "getHistory", resetBackfill: true });
    ALL_RECORDS = (res && res.records) || []; META = res || {};
    setView(CURRENT_VIEW);
    resyncBtn.disabled = false; resyncBtn.textContent = t("resync");
  });

  populateShareTemplates();
  document.getElementById("shareImgBtn").addEventListener("click", () => exportShareImage(document.getElementById("shareTemplate").value));
  document.getElementById("exportCsvBtn").addEventListener("click", exportCsvFile);

  const langSelect = document.getElementById("langSelect");
  langSelect.value = LANG;
  langSelect.addEventListener("change", async (e) => {
    const lang = e.target.value;
    await send({ cmd: "updateConfig", config: { lang } });
    CFG.lang = lang;
    applyLang(lang);
    populateShareTemplates();
    setView(CURRENT_VIEW);
  });

  await loadAndRender();
}

// Re-localizes the share-template <select> options (rebuilt on language change).
function populateShareTemplates() {
  const sel = document.getElementById("shareTemplate");
  const cur = sel.value || "wrapped";
  sel.innerHTML = ["wrapped", "streak", "badges", "weekday"]
    .map(v => `<option value="${v}">${esc(t("shareTpl_" + v))}</option>`).join("");
  sel.value = cur;
}

document.addEventListener("DOMContentLoaded", boot);
