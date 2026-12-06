# QA for the Android app

`plan.js` is the test plan: one entry per case, grouped by tab and flow. Add
cases in the same commit as the feature they cover, so the plan grows with
the app. `run.js` runs it and writes a report.

```bash
node android-app/qa/run.js --plan > /tmp/plan.md        # the plan, readable
node android-app/qa/run.js --static                     # source checks, no phone
node android-app/qa/run.js                              # static + phone over ADB
node android-app/qa/run.js --only=D-11,D-43             # some cases
node android-app/qa/run.js --harness                    # mocked screens (needs playwright)
```

Results go to `android-app/qa/out/<time>/`: `report.md`, `results.json`,
`run.log` and screenshots. `out/` is not committed. The exit code is 1 when
a check failed.

## Layers

- **static**: syntax, translations in all five languages, What's new, and the FAQ.
- **device**: the installed app on a phone attached over USB with ADB
  debugging. It reads the screen through UiAutomator. HTML ids appear as
  resource ids, and button text and aria-labels appear as text and
  content-desc.
- **harness**: `tools/ui-harness.js`, the real engine and screens in Chromium
  with BoostApp mocked. It covers what the phone run must not do on a live
  account: Book now, Skip, Import, a booking alarm firing, and a first run.
- **manual**: steps for a person to do before a release. They are listed at
  the end of every report.

## Read-only on a live account

The device run uses the member's real BoostApp account. `lib/adb.js` checks
every tap before it is sent, against what is really on screen at that point.
It refuses any control that books, cancels, skips, removes, makes a lesson
weekly, refreshes or resyncs, sends a report, connects or disconnects or
syncs Fitbit, signs out, installs, exports, or switches Auto-book. When it
refuses, the case stops and the report shows ⛔. Scrolling uses short drags,
so it never pulls to refresh. Only the cases marked `local` change anything,
and they change app-only settings, such as the muscle-map style. They put
the setting back afterwards.

## Adding a case

Copy a nearby entry in `plan.js` and fill in `id`, `area`, `title`,
`layer`, `safety`, `since`, `steps` and `expect`. Then fill in `run(q)`.
`q` comes from `lib/ctx.js` and provides these helpers:

- `tap(query)` scrolls the control into reach and taps it.
- `home()` goes back to My lessons, Agenda.
- `tab(key)` opens a tab.
- `check(ok, what)` and `warn(ok, what)` record results.
- `shot(name)` saves a screenshot.
- `t(key)` is the app's own text in its current language.

The screen tree from a WebView lags behind scrolling. Use `q.dump()`, which
waits until two reads agree, before you trust positions.
