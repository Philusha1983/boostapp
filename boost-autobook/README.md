# Auto-Book for Chrome

A Chrome extension (Manifest V3) that watches your BoostApp group lessons and
**registers you the instant the studio's registration window opens**, however
many hours ahead your studio sets, read from its own schedule. Since 2.0 the
popup runs the same screens as the [Android app](../android-app/README.md)
(`ui/`), with a Chrome stand-in for the app's bridge (`ui/platform-chrome.js`).

It finds your studio from your BoostApp sign-in; Settings › Booking on this
computer can override the company number and studio token by hand.

---

## What it does

- **My lessons.** Agenda (the next 14 days) and Month. Every lesson shows its
  state: Booked, Will book (with the moment registration opens), Open, Full,
  Skipped or Not posted yet. Per lesson: participants, Lesson info (the plan the
  studio posted, with a muscle map), Book now, Cancel booking, Skip / Don't skip,
  Only this date.
- **Add lesson.** The studio's timetable day by day, with free spots, who's in
  and Book now for lessons already open; Weekly or Once for the rest.
- **Weekly slots** (the old watchlist): a weekday + time rule, optionally
  filtered by class or teacher, booked every week. Skipped dates stay visible.
- **Auto-register on open.** A few minutes before the open moment it switches
  to fast retries (every ~1.5 s for about 90 s) until it succeeds, the class is
  full, or the studio refuses.
- **Subscription.** Your plan, entries left, used / booked / planned lessons, and
  a warning when later lessons would run past the plan.
- **History.** Health (lessons with the muscles they worked, heart rate with
  Fitbit, muscle map ranges this week / last week / 30 days, flat or 3D) and
  Stats; ⋯ › Full dashboard opens the full-page history (`history.html`).
- **Invite a friend.** Share a lesson, a week or a month as a message with a
  link (`docs/join/`); the lessons travel in the link's `#fragment`.
- **Calendar placeholders.** Optional, Settings › Calendar: planned lessons in
  an "Auto-Book · planned" Google calendar until BoostApp confirms the booking.
- **After-lesson log.** Off in Chrome by default (the phone asks); Settings ›
  Ask how lessons went turns it on here.
- **Sign-in check.** Every poll and right before each snipe. Signed out: a red
  banner, a notification and a one-click Sign in.
- **Timetable changes.** Renamed, moved or dropped classes that touch your
  lessons are reported, and a rule whose class moved hour offers to follow it.
- **Help.** FAQ and Send feedback (text via Web3Forms, with screenshots via
  Forminit), What's new after each update, a short tour on first run.
- **Full page.** ⛶ in the header opens the same screens in a tab (Import and
  screenshots for feedback need it, because a file dialog closes the popup).

> ⚠️ It **cannot** beat the studio's gate: the server rejects bookings before
> the window opens. The extension simply fires the instant it legitimately can,
> far faster and more reliably than by hand.

---

## Install (unpacked)

Auto-Book is on the [Chrome Web Store](https://chromewebstore.google.com/detail/ogpmefjgodclpkjgplgkihfebgoehlph);
the store copy can be a version behind while Google reviews an update. To run
from source:

1. Open `chrome://extensions`.
2. Toggle **Developer mode** (top-right) on.
3. Click **Load unpacked** and select this `boost-autobook` folder.
4. Pin the extension and **sign in to BoostApp** in this Chrome profile (the
   extension reuses your session cookie).

Chrome must be running for background polling to occur.

---

## Settings

- **Auto-book** — the master switch (also in the header).
- **Booking on this computer** — check BoostApp every N minutes; start trying N
  minutes before registration opens; daily limit (read from your plan); studio
  number / token override.
- **Ask how lessons went** — the after-lesson log on this computer.
- **Fitbit Air & health** — optional tracker, plus body figure, age and muscle-map style.
- **Calendar: planned lessons** — optional Google Calendar placeholders.
- **Language**, **Theme**.
- **Export / Import** — one file with everything except sign-in keys; the
  Android app imports the same file.

---

## How it works (captured BoostApp API)

All calls: `POST https://app.boostapp.co.il/controllerAction/OrderClasses.php`
(JSON body, `credentials: include`).

| Action | Body | Purpose |
|---|---|---|
| `getClassesData` | `{getUrl, start_date, end_date, sessionRequire:false, eventIds:[]}` | List classes for a date → `data.classes[]` with `id, className, guideName, startTime, clientRegister, maxClient, openOrderTime` |
| `getPurchaseOptions` | `{action, classStudioDateId, companyNum, withOutUserMemberShip:false, orderType:1}` | Returns a **fresh** `data.classStudioActId` + your membership `data.membershipsData.userSubscriptions.active[0].id` |
| `registerToClassWithClientActivity` | `{action, companyNum, classStudioActId, clientActivityId}` | Books the class |
| `cancelBookingInfo` | `{action, classId:<bookingActId>, companyNum}` | Pre-cancel check (late cancellation / switchable) used by the Home page |
| `cancelBookingToClass` | `{action, companyNum, classStudioActId, actStatus:1}` | Cancels the booking |

Notes on ids:
- `getPurchaseOptions` returns a **fresh** `classStudioActId` each call (a transient order quote).
- Once booked, the registration has a **stable canonical** `classStudioActId` (shown on the Home page cancel button as `data-classid`) — that's the id used to cancel.
- Upcoming registrations are read from the Home page DOM: each card is
  `.client-booked__event__item` with `.item--title` (class), `.item--guide` (teacher),
  `.item--date`, `.item-note` (cancellation policy), `data-classid`, and a
  `.js--class-cancel-with-new-model` cancel button carrying the canonical booking id.

Open time = lesson start − `openOrderTime` hours, per class, from the studio's
own data. 72 is a fallback for a class that carries no value — never a rule.
Settings shows the studio's actual window, and says so when classes differ.
`classStudioActId` is generated per `getPurchaseOptions` call, so the extension
always fetches options immediately before registering.

---

## How authentication works (important)

The BoostApp session cookie is `SameSite=Lax`, so the extension's **background**
cannot make authenticated calls on its own. Therefore:

- **Sign-in + your subscription + registrations** are read **in-page** by the
  content script whenever you're on the BoostApp Home page, and cached.
- **Booking and cancelling** are executed inside a BoostApp tab via
  `chrome.scripting` — the extension reuses an open boostapp.co.il tab, or opens
  a hidden one for the moment of the action, so the session cookie is sent.
- Read-only availability checks (`getClassesData`) work from the background
  without a session, so detection/countdowns run headlessly.

**Tip:** for the fastest sniping, keep a BoostApp tab open. Otherwise the
extension opens a hidden tab at the open moment, which costs a couple of seconds.

## Notes & limits

- **Login required.** If your session expires, booking will fail with a notice —
  just reopen BoostApp and sign in again.
- **Waitlist.** The extension never joins a waiting list on purpose: if a class
  is full at the open moment it notifies you and stops. But if a spot looks free
  while BoostApp is holding it for people already waiting (someone cancelled),
  BoostApp may put you at the end of the waiting list instead. Since v1.9.3
  the extension looks for that reply and says "⏳ Added to the waiting list"
  rather than "Booked", and stops trying for that date. BoostApp's exact reply
  for this case hasn't been seen yet, so the check is a best guess: confirm
  your seat in the BoostApp app.
- **Cancellation policy.** Auto-booking respects the studio's policy (this studio
  allows cancellation up to ~22:00 the night before). You're responsible for
  cancelling lessons you can't attend to avoid penalties.
- This is a personal automation tool for your own account and membership.

## Files

- `manifest.json` — MV3 manifest (popup: `ui/index.html`)
- `background.js` — service worker: polling, detection, booking, alarms, history sync; its message listener asks `UI_HANDLERS` first
- `ui-engine.js` — engine commands the shared screens need (day schedules, lesson plans, sign-out, update check, diagnostics)
- `review-engine.js` — the after-lesson review (shared with the phone)
- `ui/` — the shared screens: `app.js`, `i18n.js`, `help-tour.js` (FAQ, feedback, What's new: `CHROME_NEW`), `history-app.js`, `review.js`, CSS; `platform-chrome.js` is the Chrome stand-in for the Android bridge
- `history.html` / `history.js` — the full-page history dashboard (Dashboard / Story / Compare / Health)
- `fitbit.js` / `plans.js` — Fitbit / Google Health sync and per-lesson health data; workout-plan capture
- `calendar.js` — Google Calendar placeholders
- `invite.js` / `invite-ui.js` / `invite-page.js` / `invite.html` / `invite-i18n.js` — Invite a friend
- `workoutlog.js` — after-lesson log storage
- `lessonplan-parse.js` / `lessonparts.js` — plan parser; plan parts on the heart-rate chart
- `muscles.js` / `body.js` / `musclepanel.js` — muscle map (exercise → muscles, body figure, shared UI)
- `classtypes.js`, `content.js` — class-type grouping; the BoostApp content script
- `popup.html` / `popup.js` / `walkthrough.js` — SUPERSEDED in 2.0 by `ui/` (kept, unused)
