# Changelog

All notable changes to Auto-Book are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/) · Versioning: [SemVer](https://semver.org/)
(patch = fixes · minor = features · major = changes to stored data or breaking behavior)

## [Unreleased]

## [2.0.0] — 2026-12-14 — Same screens as the phone app

### Changed
- **The popup is the Android app's screens.** Chrome and the phone app now
  share one set of screens (`boost-autobook/ui/`): My lessons with Agenda and
  Month, Subscription, History and Settings as bottom tabs. Add lesson shows
  each day's classes with free spots, who's in and Book now; Weekly slots and
  Share sit next to it. The top tabs, Week grid, Period view and weekday
  scheduler of 1.9 are gone. The ⛶ button opens Auto-Book as a full page (a
  centred column); importing a file and attaching screenshots open there,
  because a file dialog closes the popup.
- **Settings › Booking on this computer** holds what the old Settings tab had:
  daily limit, how often Auto-Book checks BoostApp, how early it starts
  trying, and the manual studio number and token.
- **What's new and Help in the popup.** A short What's new once per version,
  and Help with a FAQ and Send feedback (problem or idea, optional screenshots).
- **After-lesson review asks on one device.** The phone asks by default;
  Settings › Ask how lessons went turns it on in Chrome (off by default).
  Lesson › Log workout logs a lesson from the last 7 days by hand.
- History › ⋯ › Full dashboard opens the full History page.
- Booking itself is unchanged: same rules, same "already booked?" check.
  Your slots, settings and history carry over; nothing to redo.

### Changed (website, READMEs, privacy)
- **Website for Chrome and Android.** The homepage now presents Auto-Book as
  one product on two platforms: a laptop popup and a phone in the hero, Add to
  Chrome (the Chrome Web Store) as the main button with the zip in a "Prefer
  the zip?" panel, the Android app as a beta by invitation, and a Chrome |
  Android switch in the install section. New feature list (My lessons, Add
  lesson, Invite a friend, Calendar placeholders, muscle map ranges and 3D,
  after-lesson log, Help), a "look inside" strip of the real screens, three new
  FAQ answers (Chrome and phone together, moving to the phone, iPhone) and
  updated ones (booking settings, computer asleep). All 5 languages.
- **Images are rendered, never retouched.** `scripts/screenshots/popup.js`
  renders the 2.0 popup from the unpacked extension with invented data;
  `site.sh` renders the website and README images (popup and phone, English
  and Hebrew) into `docs/assets/v2/`; `store.js` now frames the 2.0 popup for
  the Chrome Web Store; the social preview card says Chrome + Android.
- **Extension privacy policy** (English and Hebrew) covers what 2.0 adds:
  Calendar placeholders, participant names, the after-lesson log, Help ›
  Send feedback (Web3Forms, Forminit with screenshots, diagnostic info),
  Invite a friend links, YouTube videos from lesson plans, and an Export that
  carries everything except sign-in keys and imports into the Android app.
- **Android install page**: the Chrome extension and the app can both stay
  on (each checks "already booked?", and BoostApp refuses a second
  registration); it said to switch one off. Links back to the website.
- **READMEs**: the root README is a short overview of both platforms with a
  developer map; the extension README and DOCUMENTATION.md describe the 2.0
  screens, files and stored keys. The README said the popup's Feedback link
  opened a GitHub issue; it opens the feedback form.

### Changed (also in the Android app)
- **Planned lessons in Google Calendar (placeholders).** Optional, in
  Settings › Calendar: planned lessons (extension and Android app). Auto-Book
  creates its own calendar, "Auto-Book · planned", in your Google account and
  adds every lesson a rule will book in the next 14 days (4 or 8 weeks in
  Settings). Once BoostApp confirms the booking (and adds its own event) the
  placeholder is deleted; waitlisted or full lessons stay, marked ⏳ or ✗,
  until the lesson is over. Phone and laptop can both run it without
  duplicates. Uses the Fitbit Google sign-in client with the narrow
  `calendar.app.created` permission (only calendars Auto-Book created).
- **Muscle map range in Past Events › Health.** Chips under "Muscles" switch
  between This week, Last week and Last 30 days. When this week has no lesson
  plans yet (say, Monday before your first lesson) it opens on Last week and
  says so, instead of an empty card. Last 30 days shows one "n lessons · dates"
  line in place of the day chips. Same in the Android app.
- **Timetable changes only for your lessons.** The "studio changed the
  timetable" notice and notification now list only changes that touch a lesson
  you're booked into or one your rules book (enabled weekly rules, including
  ones with skipped dates, and one-date rules from today on). Changes to other
  classes are still recorded but no longer shown, so there is nothing to
  dismiss. Same in the Android app.
- **Past Events › Health is easier to scan.** Each lesson is one compact row
  (date and time, lesson and coach, the muscles it worked, heart rate when a
  tracker is connected), grouped by month. Lesson types are rows instead of a
  table. "This week" shows the top 5 muscles with a "Show all" button. The body
  figure is chosen in Settings only. Without a tracker, one note at the top
  says how to add heart rate.

### Added
- **Move to the phone app.** Settings › Backup has a new "Save file for the
  phone" button. It saves one file (backup version 2) with your slots and
  settings plus what only lives in this browser: class history, saved lesson
  plans (and the plan look-ahead log), heart-rate data (per-lesson numbers,
  curves, resting heart rate, which lessons were synced), your lesson-part
  fix-ups, Fitbit preferences and fitted max heart rate, body figure and age.
  Fitbit/Google client ID, secret and sign-in keys are never included. Importing a version-2 file merges these in; entries already
  there are kept. Older backup files import as before.
- History page: `?view=health` / `?view=story` opens that view directly
  (used by the Android app).
### Added
- **Privacy policy for the Android app** (`privacy-app.html`, Hebrew
  `privacy-app-he.html`), separate from the extension's and effective
  3 December 2026. It covers what the app keeps on the phone (no server, cloud
  backup off), the studio sign-in, Fitbit Air through Google, the daily update
  check on GitHub, every Android permission, and how to export or delete
  everything. The app's Privacy policy link now opens it, and the extension's
  policy links to it. It now also covers the app's in-app *Report a problem*
  form: what it sends (your text, an optional e-mail, diagnostic info you can
  read and switch off, with e-mails, phone numbers and tokens blanked from the
  log), and that it goes to the developer through Web3Forms only when you tap
  Send. Since 6 December 2026 it also lists the foreground service the app
  uses while it books a lesson, and explains what the extension's "Save file
  for the phone" file carries (history, lesson plans, heart-rate data; never
  sign-in keys) and that it should be kept private and deleted after import.

### Changed
- **Extension privacy policy corrected** (English and Hebrew, effective
  3 December 2026). Disconnecting a tracker cancels its access but keeps the
  heart-rate results already saved; the policy said it cleared them. Export
  saves your slots and settings; the policy said it saved everything.
- **Privacy policy: the feedback form is now listed.** The extension's Feedback
  link opens the feedback form on the project site, which sends what you write
  through Web3Forms, a form-to-email service. The policy said the link went to
  GitHub Issues and did not name Web3Forms; it now lists it under *Who else is
  involved*, with exactly what the form sends. Effective date 17 November 2026.
- **Site FAQ: the waiting-list notification.** The answers on notifications and
  on the waiting list now mention the "⏳ Added to the waiting list" notification
  added in 1.9.3 (all 5 languages).
- **Site disclaimer: Training Harmony is a studio**, not another name for
  BoostApp; the wording no longer pairs them as one (all 5 languages).
- **Privacy policy in Hebrew** (`privacy-he.html`), a translation of the
  English policy with the same content and date; the English text stays the
  governing one. The site's Privacy link opens it when the site is in Hebrew,
  and each page links to the other. The English policy's "Who this is from"
  no longer pairs BoostApp with Training Harmony either.
- **Chrome Web Store link.** The site (under the download button, all 5
  languages) and both READMEs now link to the store listing as a second way
  to install. The zip and *Load unpacked* stay the main path, and the install
  section no longer says "No store".

## [1.9.3] — 2026-11-17 — Waiting list, not booked

### Fixed
- **A waiting-list place is no longer reported as a booking.** When a class
  shows a free spot but BoostApp is holding it for people already on the
  waiting list, the normal booking request can land you on the waiting list
  instead. The extension used to treat that as success: "✅ Booked!", the date
  marked booked. It now looks for a waiting-list reply, notifies
  "⏳ Added to the waiting list" in your language, and skips that date instead
  of marking it booked. Reported by a user.
- **What this does not promise.** BoostApp's reply for this case has not been
  seen yet, so the check looks for the waiting-list wording and flags the
  BoostApp app itself uses. If the reply turns out to look different, the
  extension may still say "Booked!" for a waiting-list place. After an
  automatic booking, the BoostApp app remains the place to confirm a seat.

## [1.9.2] — 2026-10-20 — A mark of its own

### Changed
- **New icon.** The old one was a stylised *B* in BoostApp's green, in
  BoostApp's rounded square — their letterform, their colour, their
  silhouette. This project started as a companion to their app and the icon
  was never meant as a claim, but an icon is a stronger identifier than a
  name, and the name has already been changed. It is now a bolt in mint on a
  dark tile: the colour stays, because a colour is nobody's to keep, and the
  form is the project's own. Drawn once in `assets-src/icon.svg` and rendered
  to every size by `scripts/icons/build-icons.js`, so the nine PNGs cannot
  drift apart again.
- **The Chrome Web Store summary now leads with what the extension does for
  you.** The manifest `description` is what the store displays as the item's
  summary — the listing offers no editable summary field of its own — and it
  still read "Watchlist + automatic registration for BoostApp group lessons",
  naming the platform in the single line shown on the item card. Changing it
  is the whole reason this version exists: the store reads it from the
  package, so it cannot be corrected without a release.
- **The extension is now called "Auto-Book for group fitness classes".** It was
  "Boost Auto-Book (Training Harmony)", which names a studio this project has
  nothing to do with and reads as official. The Chrome Web Store rejects a
  listing whose *name* implies affiliation with another product, and a
  trademark complaint can pull a published one without warning. Naming BoostApp
  and the studio in the description is nominative use and stays. The name is
  now **Auto-Book** everywhere it is read: in-product, in this changelog, in
  both READMEs, in the documentation and across the site. Only the GitHub
  repository and the Pages URL keep `boostapp`, so that links people already
  have, and the README's badge URLs, do not break. (An earlier draft of this
  release kept "Boost Auto-Book" as the project's own name in the repo and on
  the site; that half-measure left the borrowed word on every page, which is
  the thing the rename exists to remove.)
  In-product: the popup header, its title, the toolbar tooltip and
  `app.webmanifest` (whose `short_name` was literally "Boost").

### Fixed
- **A missing translation could leave a raw key on screen.** `t()` returns the
  key itself when a string is absent, and `applyLang()` wrote that straight into
  the element — so `tour_replay`, which lives in `walkthrough.js`'s table rather
  than the popup's, replaced the Tour link's label on every language switch and
  stayed there until walkthrough re-localised. If walkthrough had failed to
  load, it would have stayed forever. `applyLang()` now leaves the markup
  default in place when it has no translation of its own.

### Removed
- **The standalone history bookmarklet** (`boost-autobook/standalone/`). It was
  an experiment in offering the history dashboard to people who had not
  installed the extension, and it had been broken for nine releases without
  anyone noticing: both build scripts pointed at an absolute path from a machine
  that no longer existed, so the shipped bookmarklet was frozen at whatever
  `history.js` looked like when that path last worked. Nothing linked to it from
  the site or the popup. Kept in the history rather than maintained —
  `git log --diff-filter=D -- boost-autobook/standalone` finds it.

### Changed
- **The repository now presents itself like a real project.** GPL-3.0 licence
  (`LICENSE`, plus a notice at the top of every source file) — the README
  called this open source in three places while GitHub said "No license",
  which legally meant all rights reserved. README leads with a brand card and
  a licence / Manifest V3 badge row. The GitHub About panel finally carries a
  description, the website link and ten topics, and links to the repo render
  with a real preview card instead of a grey placeholder.
- **The public site emits real Open Graph and Twitter tags.** `og:image` was a
  relative path, which scrapers cannot resolve, so every shared link previewed
  blank. Absolute URLs now, plus `og:url`, `og:type`, image dimensions, alt
  text, `summary_large_image` and a canonical link.
- **Releases get a title.** `release.yml` reads an optional headline off the
  changelog heading — `## [1.9.0] — 2026-10-19 — Schedule awareness` becomes
  the release name. Headings without one keep the plain tag, as before.
- **Opening an issue now offers the install guide and changelog first**
  (`.github/ISSUE_TEMPLATE/config.yml`).

### Fixed
- **The manifest's own description still promised a "72h registration
  window"** — the one user-facing string v1.9.1 missed, and the most visible
  of them: it sits under the extension name in `chrome://extensions` on every
  install. It now says "your studio's registration window".
- **`DOCUMENTATION.md` claimed Version 1.0.0** nine releases on. It points at
  `manifest.json` instead of restating a number that goes stale.

## [1.9.1] — 2026-10-20

A user at another studio asked how to improve his odds on a class that fills
in seconds. The honest answer needed his studio's registration window — and
every string in the extension told him 72 hours, which is this project's home
studio's number, not his.

### Fixed
- **`openOrderTime: 0` was read as "missing" and became 72 hours.**
  `Number(cls.openOrderTime || 72)` swallows a real zero, so a studio that
  opens registration with no advance window would have had its open moment
  pushed three days out and the snipe scheduled for a time already past. The
  test is now "is there a usable number", not "is it truthy".
- **Ten user-facing strings stated 72 hours as fact** — `settings_note` and
  the Auto-book tour step, in all five languages — along with both READMEs,
  DOCUMENTATION.md and the public site's feature card. The engine has always
  used the per-class value; only the copy was wrong. It no longer names a
  number it cannot know.

### Added
- **Settings states your studio's actual registration window**, derived from
  the schedule already fetched for the weekly grid — no extra request. One
  line: "Your studio opens registration 72 hours (3 days) before each lesson."
  - `openOrderTime` is per **class**, not per studio, so when classes disagree
    the line says so and points at the per-rule opening time instead of
    inventing a single answer.
  - Ties go to the smaller window, so a mixed studio is never described as
    more generous than it is. A failed fetch leaves the last known answer
    alone rather than blanking it.
  - Cleared on a studio switch, like the other studio-scoped caches; it
    rebuilds on the next refresh.


## [1.9.0] — 2026-10-19

The studio changed its timetable twice in one week — every class renamed with
no announcement, then two classes trading hours. Both times the extension
went quiet instead of saying anything. This release is about noticing.

### Added
- **The extension watches the timetable and tells you what changed.** Each
  refresh compares the weekly grid to the last one and reports classes that
  moved hour, were added or dropped, were renamed in place, or changed
  teacher — as a dismissible banner above your rules, plus one notification
  per batch. It reads the schedule rather than the studio's announcements,
  because the October rename that broke bookings was never announced: their
  email described a class being *added*.
  - Keyed by weekday + time + `classNameType`, so a rename reads as a rename
    rather than a class vanishing, and two classes trading hours read as two
    moves rather than four unrelated events.
  - A refresh where either range fetch failed is never compared — a flaky
    network would otherwise look like the studio deleting half the timetable.
  - The fetch window spans 14 days, so a weekly class appears about twice:
    one cancelled instance reports nothing, and a real removal surfaces
    within a week or two. Slower, but it does not invent changes.
- **A rule whose class moved now says so, and offers to follow it.** When a
  rule finds no class, the extension looks for the same class on the same
  weekday at another hour and offers "Move rule to 08:00" on the card, with a
  notification once per destination. Applying is always a click — moving a
  rule changes which hour of the day gets booked.

### Fixed
- **A lesson with a plan but no heart rate now opens** in Past Events →
  Health. It used to say "no heart-rate data" and show nothing, even with the
  workout plan sitting right there.

### Changed
- **The class-type table is scoped to the studio it describes.** Since v1.8.1
  the extension follows the user's own studio, and this table is Training
  Harmony's. Applied everywhere, it would have rewritten another studio's
  rule for a class called "Stretching" into "FLEXIBILITY" — a class that does
  not exist there. Curated knowledge (former names, health type, display
  casing, duration) now applies only at a studio in the table; identity by
  `classNameType` is self-describing and works at any studio.
  - Consequence, in the right direction: plan capture used to be gated on a
    Training-Harmony-only check, so **workout plans, muscle maps and part
    bands now work at other studios** rather than being skipped. The weekly
    slot grid, the schedule diff and moved-class detection do too.

### Known gaps
- A slot the studio has dropped stays tickable for up to 21 days, and ticking
  it creates a rule that will never match. The change banner now tells you it
  moved, but the trap is still there.
- None of this has watched a real timetable change yet; the first one due is
  the Thursday 29.10 class, when that week publishes.

## [1.8.1] — 2026-10-19

### Fixed
- **The extension stayed on the studio it was packaged for.** Reported by a
  user outside that studio: the schedule showed a club he had left years ago
  and nothing in Settings would switch it. `companyNum` had always healed
  itself from the signed-in page, but the studio token (`GetUrl`) — which
  decides whose schedule is fetched — never did, so lessons came from one
  studio while bookings went to the account's own. The extension now learns
  the studio from BoostApp itself and switches to it, clearing the caches that
  are scoped to a studio (weekly slot grid, upcoming registrations,
  subscription) so the change actually takes effect. Captured workout plans are
  kept across a switch — they cannot be re-captured, and their keys cannot
  collide between studios.
- **Sign-in no longer routes a new user into the packaged studio.** Until a
  studio has been confirmed, the Sign in button opens BoostApp's main login
  page (`indexnew.php`) instead of one studio's home page, so BoostApp routes
  you to your own. Installs whose studio is already confirmed are unaffected
  and still go straight there.

### Note for implementers
- A `GetUrl` read off a BoostApp page cannot be trusted blindly: BoostApp
  echoes whatever token it was handed back into the page's own links, so a
  token read from a page the extension navigated is the extension's own value
  coming back. Adoption is gated on the token differing from the one we
  navigated with. See `notes/knowledge-base/07-gotchas.md` § I-6.


## [1.8.0] — 2026-10-18

### Added
- **Past Events → Health works without a tracker.** The tab used to replace
  itself with a "connect Fitbit" message, which hid the lesson list and the
  muscle map behind a device neither of them needs. Now it always shows your
  attended lessons, each with the muscles its workout plan worked:
  - **Per class** — lessons attended, how many had a plan saved, and the
    muscles that class works most (the heart-rate table when a tracker *is*
    connected).
  - **Lesson by lesson** — each row carries its top three muscles instead of
    heart-rate chips, and opens to the full muscle map with the plan's parts.
  - A single line under the list invites connecting a tracker, instead of the
    full-page message that used to stand in for the page.
- A lesson with a plan but **no heart rate now opens too** — for a connected
  user as well. It used to say "no heart-rate data" and show nothing, even
  when the workout plan was sitting right there.

### Changed
- `getMuscleLessons` takes an optional `since` date and then covers every
  attended lesson back to it, not just the capture window (booked lessons plus
  the last two days). The Health tab asks for its full 90 days.

### Known limitation
- Workout plans can only be captured from the day of a lesson onward — the
  studio overwrites each class's description daily — so lessons from before
  plan capture started show "No plan saved" and always will. A new user's
  Health tab fills in one lesson at a time; the first-run case says so.

## [1.7.1] — 2026-10-18

### Fixed
- **The studio renamed every class in BoostApp**, and the rename was applied to
  lessons that already happened. `Training Harmony` is now `FUNCTIONAL` and
  `Calisapiens` is now `CALISTHENICS` — the same classes under new names
  (unchanged `classNameType` ids 16130 and 16120) — while `STRENGTH` (19437)
  and `FLEXIBILITY` (21954) are new in the cycle starting 18.10.2026.
  Everything that recognised a lesson by its name string broke at once:
  - **Booking rules** whose class filter held an old name matched no class and
    silently stopped booking. A schema migration (v1 → v2) rewrites those
    filters to the current names and reports what it changed; filters the user
    typed themselves are left alone.
  - **Plan capture** skipped every lesson, so new lessons had no workout plan,
    and therefore no part bands and no muscle map.
  - **Day plans** (the 7-day look-ahead) stopped for both class types.
  - **Health logging** fell back to `EXERCISE_CLASS`. `FUNCTIONAL` keeps
    logging as `CROSSFIT`, exactly as `Training Harmony` did, so the history in
    Google Health stays one continuous series.
  - **History** counted one class as two: old records under the old name, new
    ones under the new. Totals, the type filter, the signature-session
    highlight and per-class heart-rate averages now group them together, while
    each record still shows the name it was stored under.

### Added
- `classtypes.js` — one table of the studio's classes (type id, current name,
  former names, health type, display name). Lessons are matched on
  `classNameType`, which survives a rename; names are for display only. The
  next rename is a one-line change here.

### Also in this release
- `Stretching` was FLEXIBILITY's former name as well (same weekly slots,
  Tue 19:00 and Sat 11:00) — added to the table, so rules and history that
  still say "Stretching" follow the class instead of pointing nowhere.
- **The weekly slot grid showed every renamed class twice** (once under each
  name) because `bsab_schedule` is keyed by class name and entries live for 21
  days after they were last seen. It is now keyed by class type, so a renamed
  class keeps one row under whatever it is called now; the migration drops the
  old cache and it rebuilds on the next refresh.

## [1.7.0] — 2026-10-14

### Added
- **Muscle map**: which muscles each lesson works, drawn on a body figure
  (front and back), built from the studio's posted workout plan.
  - **Upcoming** (popup): each booked lesson with a plan shows a small figure
    and its three most-worked muscles; **Lesson info** opens the full map —
    pick Whole lesson or a part (A / B / C), hover a muscle to see which
    exercises work it, hover an exercise to see its muscles.
  - **Past Events → Health**: the same map under each lesson's heart-rate
    chart; hovering a part on the chart shows that part's muscles.
  - **This week** (Health tab): the week's lessons, done and booked, on one
    figure, with a ranked list of muscles and how many lessons hit each.
  - Muscles come from the exercise names (main and helping muscles). An
    exercise the map doesn't know yet is shown as "not mapped yet".
- **Body figure** setting (Settings, and on the Health tab): *From my
  BoostApp profile* (default — read from your BoostApp profile page at most
  once a week), *Male*, *Female* or *Not specified* (a neutral figure, also
  used when the profile has no answer). Stays in this browser.

## [1.6.0] — 2026-10-14

### Added
- **Workout plan on the heart-rate chart** (Health tab, experimental): when a
  lesson has a posted plan, its parts — warm-up, A, B, C — are shaded on the
  lesson's heart-rate curve.
  - Hover the curve to see which part you were in; for timed parts (fixed
    work/rest rounds) it names the exact exercise and round, and small ticks
    mark each work interval.
  - The plan itself is listed under the chart.
  - Where each part sat is **estimated** from your heart rate (work raises it,
    set-up between parts lets it drop). Drag a part's edge to where it really
    was; your fix is saved for that lesson ("Back to estimate" undoes it).
- The extension saves the studio's written workout plan for each Training
  Harmony / Calisapiens lesson you book or attend. The studio posts the whole
  week's plans on Saturday, so they are saved as soon as they appear and
  again on the lesson day. Stored in this browser only.

## [1.5.0] — 2026-09-23

### Added
- **Health tab** in Past Events (needs Fitbit sync): your tracker's numbers
  for every attended lesson of the last 90 days.
  - Per lesson: average heart rate, highest heart rate, time in the zone
    (minutes with a raised heart rate) and steps.
  - Per lesson type: lessons, average and highest heart rate, average time in
    the zone, and the effort score (Fitbit's Active Zone Minutes — the same
    number the Google Health app shows).
  - Click a lesson to open its heart-rate curve (one point every 10 seconds),
    coloured Light / Moderate / Vigorous / Peak, with zone lines, a hover
    readout, minutes per zone and that day's resting heart rate.
  - Zones are matched to your own Fitbit zones: the extension fits your max
    heart rate so its zone minutes reproduce Fitbit's across your lessons
    (falls back to your age, entered once, until there's enough data).
    Minutes per zone always use Fitbit's own figures, so the chart, the
    lesson chip and the Google Health app agree.
- Health data is fetched once per lesson and stored in the extension (a
  lesson synced minutes after class is re-checked once after 6 hours, in case
  the tracker uploaded late). It stays in this browser only — never included
  in share images, the CSV export, backups or the shareable history.

### Notes
- Calories are not shown: for manually logged workouts the Google Health app
  now displays its own estimate, which differs from the tracker's reading.

## [1.4.1] — 2026-09-23

### Fixed
- **Fitbit sync: heart rate missing on synced lessons.** Since ~Sept 11, 2026
  Google's servers drop the measured metrics sent when a workout is created,
  so lessons showed only duration and calories. The extension now writes the
  heart rate, steps and active zone minutes in a follow-up update right after
  creating each workout (which Google keeps), and verifies it stuck — the
  Google Health / Fitbit app again shows average heart rate and the full
  heart-rate zone chart.
- A repair pass after every sync restores heart rate on the extension's own
  workouts from the last 30 days that are missing it (retried up to 5 times,
  e.g. while the tracker hasn't synced; windows with no tracker data are
  skipped). Workouts logged by hand or by other apps are never touched.
- Active zone minutes are now the total across all heart-rate zones (was
  only the cardio zone).

### Known limitations
- Google now owns the calories and title of manually logged workouts: the app
  shows Google's own calorie estimate rather than the tracker's measured
  value, and the title is the exercise type ("Stretching"); the studio name
  stays in the workout notes.

## [1.4.0] — 2026-08-01

### Added
- **Fitbit sync**: attended lessons are automatically logged to your Fitbit
  account as workouts via the Google Health API, a few minutes after each
  lesson ends. Each workout carries the class name and studio in its title
  ("Stretching at Studio Training Harmony"), the correct exercise type
  (Pilates, CrossFit, Calisthenics, …), and your tracker's measured metrics
  for the lesson window — average heart rate, calories, steps, and active
  zone minutes. Fitbit then shows the full heart-rate zone chart and syncs
  the workout onward to Health Connect for other health apps.
  - Set up in Settings → Fitbit sync: requires a free personal Google Cloud
    project (enable "Google Health API", create a Web-application OAuth
    client with the redirect URI shown in the card, add yourself as a test
    user with the three googlehealth scopes), then paste the Client ID +
    Secret and Connect.
  - Syncs run ~5 minutes after each booked lesson ends (with an automatic
    retry while waiting for the watch to sync), plus a 6-hourly backstop.
    History backfills from your oldest fetched lesson; the "Sync lessons
    from" date limits how far back.
  - Lessons are deduplicated — re-syncing never creates duplicates.
  - Note: while the Google project's consent screen is in "Testing" mode,
    Google expires access every 7 days and the card asks to reconnect;
    publish the consent screen ("In production") to make it permanent.

### Changed
- Backup downloads are now named `boost-autobook-backup-<user>-<YYYY-MM-DD>.json`
  (signed-in user's name + backup date), so repeated backups and different
  accounts' backups don't overwrite each other.

## [1.3.1] — 2026-07-21

### Fixed
- Timezone correctness for travelling laptops: studio date/time strings were
  parsed in the device's local timezone, so away from Israel the 72h open
  moment shifted by the timezone difference (west = snipe fired hours late,
  east = hours early). All timing math (open moment, lesson start, booked-date
  lookups, calendar↔registration matching) now interprets studio times
  explicitly in Asia/Jerusalem (DST-aware via Intl), in both the background
  worker and the Home-page content script. In Israel nothing changes.

## [1.3.0] — 2026-07-21

### Added
- Full-page mode: a ⛶ button in the popup header opens the same dashboard as
  a full browser tab (`popup.html?page=1`). Identical functionality; the wide
  layout centers content at ~1150px, turns card lists into responsive
  multi-column grids, and enlarges the week/period calendars. What's New card
  + tour step included.

## [1.2.2] — 2026-07-21

### Fixed
- Period calendar marked future lessons "limit reached" too early: the
  projection only counted the monthly plan balance and ignored bonus /
  single-entry products (the "+N" in the subscription badge). Bonus entries
  now add to the current period's bookable capacity, and the balance chip
  shows them explicitly (e.g. "1/13 left in plan +1 bonus 🎁").

## [1.2.1] — 2026-07-21

### Changed
- The popup's Feedback link now opens the feedback form on the landing page
  (works without a GitHub account; passes the extension version along) instead
  of a prefilled GitHub issue. GitHub Issues remains available for developers.
- Landing page: added the feedback form (Web3Forms → email, all 5 languages)
  and a Feedback link in the nav/footer.

## [1.2.0] — 2026-07-21

### Added
- Onboarding walkthrough: a spotlight tour of the popup runs on first open
  (short sign-in-focused version when signed out, full tour re-runs once after
  signing in). Replayable anytime via the 🎓 Tour link in the footer. Available
  in all five UI languages (en/he/ru/uk/ar, RTL-aware).
- "What's new" intro: after each update, a one-time card lists that release's
  highlights (from the bundled `WHATS_NEW` table in `walkthrough.js`), with an
  optional "Show me" spotlight of the new UI.

### Release process
- Each release that adds a user-visible feature must add a `WHATS_NEW` entry
  (and optionally a tour step tagged `addedIn`) in `walkthrough.js` — see the
  checklist in that file's header.

## [1.1.1] — 2026-07-20

### Changed
- Update checks and the popup Feedback link are now live: `GITHUB_REPO` set to
  `Philusha1983/boostapp`.

## [1.1.0] — 2026-07-20

### Added
- Version shown in the popup footer
- Daily update check against GitHub Releases with an "update available" banner in the
  popup (zip installs don't auto-update). Enabled once `GITHUB_REPO` is set in
  `background.js`.
- Feedback link in the popup opening a prefilled GitHub issue (version + browser included)
- Storage schema versioning (`bsab_schema`) with a migration hook for future data-format changes
- Release tooling: `scripts/build.sh`, GitHub Actions release workflow, issue template

## [1.0.0] — 2026-07-20

First tagged release.

### Added
- Watchlist + automatic registration for BoostApp group lessons ("snipe" the 72h window)
- Popup dashboard: targets, subscription balance, upcoming registrations, cancellation
- Class history dashboard with month-by-month backfill
- Standalone extension-free history page (bookmarklet, `boost-autobook/standalone/`)
- Multi-language UI (en/he/ru/uk/ar), badge + tooltip status

### Fixed
- Hidden-tab login loop: after a long idle period the extension repeatedly opened and
  closed BoostApp tabs because the short "ping" closed the tab before the site finished
  restoring the session. Sign-in is now positively confirmed in-tab before any action
  (`confirmAuthInPage`), with a 10-minute cooldown after an auth failure and a distinct
  "auth" failure kind that stops the snipe/poll retry loops.
