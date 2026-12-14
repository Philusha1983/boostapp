# Marketing screenshots

## Since 2.0

```bash
node scripts/screenshots/popup.js [outDir] [--lang=he] [--dark]   # the 2.0 popup, from the unpacked extension
scripts/screenshots/site.sh                                       # website + README images → docs/assets/v2/*.webp
node scripts/screenshots/store.js                                 # 1280x800 store cards from popup.js
node scripts/screenshots/social.js                                # docs/assets/social-preview.png
```

`popup.js` loads `boost-autobook/` unpacked in Chromium, seeds invented data
(the same members, coaches and lessons as `android-app/tools/ui-harness.js`)
and answers every BoostApp request with nothing. `site.sh` runs it and the
Android harness in English and Hebrew. Needs Playwright's full Chromium
(`channel: "chromium"`): the headless shell cannot load extensions.

`render.js` below renders the 1.x popup (`popup.html`) and is SUPERSEDED by
`popup.js` for every image the site, READMEs and store use.


Renders the real popup against invented data and writes the images the README
and the Chrome Web Store listing use.

```bash
node scripts/screenshots/render.js              # all views, README size
node scripts/screenshots/render.js slots        # one view
node scripts/screenshots/store.js               # 1280x800 captioned, for the store listing
```

Views: `slots`, `upcoming`, `subscription`, `settings` →
`docs/assets/popup.png`, `popup-upcoming.png`, `popup-subscription.png`,
`popup-settings.png`.

`store.js` calls `render.js` for the popups themselves and then frames each one
on a captioned 1280x800 card → `docs/assets/store-1-slots.png` … `store-4-…`.
Gitignored; regenerate when you submit.

### SUPERSEDED — crops the popup — `render.js all store`

`render.js`'s own `store` mode still exists and still runs, but do not submit
what it produces. It renders into a 640x400 viewport at `deviceScaleFactor: 2`
to hit 1280x800, and the popup needs 660x610 CSS px — so the output is a 2x
zoom crop of the popup's top-left corner, missing the toolbar toggle and the
entire lower half. Kept rather than removed because the viewport constants in
that code path are the same ones the README images depend on, and because the
cropping is easy to reintroduce by "simplifying" `store.js` back into it.

Requires `playwright` with Chromium (`npx playwright install chromium`).

## Why render instead of screenshotting

A real screenshot carries real data: the signed-in member's name and photo, and
the names of coaches who never agreed to appear in a public README. Retouching
that out is manual and easy to get wrong — the first two attempts at it here
each missed a name, once in the header and once mid-sentence inside a lesson
line. Rendering from fixtures makes the problem structural rather than careful:
there is no real data in the pipeline to miss.

It also means the images can be regenerated after a UI change instead of
quietly rotting, and that a view can show a state a real account can't produce
on demand — a registration window 11 minutes from opening, for instance.

## How it works

The popup is an ordinary web page. Only two things stand between it and a
headless browser:

**The `chrome.*` APIs.** All 33 of the popup's commands go through a single
`sendMessage` call (`popup.js`), so the shim in `render.js` is one switch
statement. `chrome.storage.local` is a plain object. This is the same trick
`boost-autobook/standalone/build_bookmarklet.py` plays on `history.js`.

**Rubik.** `popup.html` pulls it from Google Fonts. The harness inlines the
same four weights from `fonts/` as data URIs and blocks the network request, so
the render matches a real install rather than falling back to a system sans.
The font files live here rather than in `boost-autobook/`, because `build.sh`
would otherwise ship them inside the extension zip.

## Determinism

`render.js` pins the page clock to `DEMO_NOW` (which must match the constant in
`fixtures.js`) and sets the timezone to Asia/Jerusalem. Output is byte-identical
across runs, so a regenerated screenshot only shows up in `git diff` when the UI
actually changed.

The fixtures are also internally consistent: each slot's `openAt` is exactly the
studio's 72-hour window before its `startAt`, so the countdown agrees with the
dates printed beside it.

## Gotchas

**Don't poll inside the page.** The pinned clock freezes page timers, so
`page.waitForFunction` never ticks. Poll from Node, as the untranslated-key
check does.

**`walkthrough.js` localises its footer link after boot.** Screenshot too early
and you capture the raw key `tour_replay`. The harness fails the run if any leaf
element's entire label is snake_case, and retries until it localises.

**Fixture shapes come from a real `exportState` dump**, not from reading
`background.js`. If you add a field the popup reads, take the shape from an
export rather than guessing — `subscription.items[].monthly.remaining` and
`plan.byRule[ruleId]` are both easy to get subtly wrong.
