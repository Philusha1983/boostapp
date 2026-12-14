<div align="center">

<img src="boost-autobook/icons/icon128.png" width="80" alt="Auto-Book logo">

# Auto-Book

**Your BoostApp classes, booked the second registration opens.**

Free and open source, for Chrome and Android. Auto-Book watches your regular
BoostApp group lessons and registers you the instant your studio's registration
opens: in Chrome on your computer, and on your Android phone even with the
screen off.

[![Latest release](https://img.shields.io/github/v/release/Philusha1983/boostapp?label=extension&color=00a87a)](https://github.com/Philusha1983/boostapp/releases/latest)
[![Android beta](https://img.shields.io/badge/Android-beta%2C%20by%20invitation-00a87a)](https://philusha1983.github.io/boostapp/#android)
[![License: GPL-3.0](https://img.shields.io/badge/license-GPL--3.0-00a87a)](LICENSE)

**[🌐 Website](https://philusha1983.github.io/boostapp/)** ·
**[🧩 Chrome Web Store](https://chromewebstore.google.com/detail/ogpmefjgodclpkjgplgkihfebgoehlph)** ·
**[📝 Changelog](CHANGELOG.md)** ·
**[💬 Feedback](https://philusha1983.github.io/boostapp/#feedback)**

</div>

<p align="center">
  <img src="docs/assets/v2/popup-agenda.webp" width="300" alt="The Auto-Book popup in Chrome: My lessons, with a booked lesson, an open one and one Auto-Book will book when registration opens">
  &nbsp;&nbsp;
  <img src="docs/assets/v2/phone-month.webp" width="225" alt="Auto-Book on an Android phone: the Month view with booked, planned and skipped days">
  <br>
  <em>The same screens in the Chrome popup and on the phone. Rendered from invented data with
  <code>scripts/screenshots/site.sh</code>, never retouched.</em>
</p>

---

## ✨ What it does

- 🎯 **Books on time.** Fires the exact moment your studio's registration opens, and keeps retrying for a minute and a half
- 📅 **My lessons.** An agenda of the next two weeks and a month view; every lesson shows Booked, Will book, Open or Skipped
- ➕ **Add lesson.** Every day's classes with free spots, who's in and Book now; tick Weekly to book it every week
- 💳 **Subscription at a glance.** Entries left, what's booked and planned, and when your plan runs out
- 🤝 **Invite a friend.** Share a lesson, a week or a month as a message; friends with Auto-Book add them in one tap
- 🗓️ **Calendar placeholders.** Optional: planned lessons in your Google Calendar until BoostApp confirms the booking
- 📈 **History and heart rate.** Past lessons, stats and streaks; with Fitbit, each lesson's heart-rate curve, logged to Fitbit and Health Connect
- 💪 **Muscle map.** Which muscles each lesson works, from the studio's posted plan, by week or month, flat or 3D. No tracker needed
- 📝 **After-lesson log.** A 30-second check-in: effort, the key lifts, anything that hurt
- 🔔 **Keeps up with the studio.** Tells you when one of your lessons is renamed or moved, and offers to follow it
- 💬 **Help inside.** Questions and answers, and a feedback form that takes screenshots
- 🌍 **5 languages.** English, Hebrew, Russian, Ukrainian, Arabic, right to left where needed, light and dark

| | Chrome extension | Android app |
|---|---|---|
| Books | while Chrome is open and the computer is awake | with the screen off |
| Extras | full-page History dashboard, Fitbit, Google Calendar | fills in the sign-in code, reminds you to log a lesson |
| Get it | [Chrome Web Store](https://chromewebstore.google.com/detail/ogpmefjgodclpkjgplgkihfebgoehlph) or the [zip](https://github.com/Philusha1983/boostapp/releases/latest) | beta by invitation: [ask on the website](https://philusha1983.github.io/boostapp/#android) |

Use one or both: each checks whether you're already booked before it tries.

## 🚀 Install

**Chrome.** Add it from the
**[Chrome Web Store](https://chromewebstore.google.com/detail/ogpmefjgodclpkjgplgkihfebgoehlph)**
(it updates by itself), pin the icon, sign in to BoostApp once, and add your
lessons in My lessons › Add lesson. Prefer the zip? Download it from the
[latest release](https://github.com/Philusha1983/boostapp/releases/latest),
unzip it into a folder you'll keep, open `chrome://extensions`, turn on
**Developer mode** and **Load unpacked** that folder. A zip install doesn't
update itself; Settings shows when a new version is out.

**Android.** The app is in beta, by invitation. Ask through the
[form on the website](https://philusha1983.github.io/boostapp/#android) and
you'll get the install link. Coming from Chrome? Settings › Export there, then
Settings › Import from the extension on the phone.

## ⚠️ Disclaimer

Auto-Book is an **independent, unofficial project**. It is not made by,
affiliated with, or endorsed by BoostApp, Training Harmony or any other studio.

Nothing is hacked and nothing shady happens: Auto-Book only uses the same data
the BoostApp website itself shows you once you sign in, and everything it does
(registering, cancelling, viewing your history) is something you could do by
hand on the website. It just does it faster, and while you sleep.

## 🔒 Privacy

No servers, no analytics, no accounts. What Auto-Book knows stays in your
browser or on your phone. The optional extras talk to other services only when
you use them: Fitbit and Google Calendar (your own Google account), and the
feedback form (Web3Forms, or Forminit with screenshots). Full policies:
[Chrome extension](https://philusha1983.github.io/boostapp/privacy.html) ·
[Android app](https://philusha1983.github.io/boostapp/privacy-app.html).

## 📄 License

[GPL-3.0](LICENSE). You are free to use, study, modify and share it. If you
distribute a modified version, it has to stay open under the same license.

---

## 🛠 For developers

| Folder | What it is |
|---|---|
| `boost-autobook/` | The Chrome extension (MV3). Engine in `background.js`; details in [its README](boost-autobook/README.md) and [DOCUMENTATION.md](boost-autobook/DOCUMENTATION.md) |
| `boost-autobook/ui/` | The screens, shared by the extension popup and the Android app (`platform-chrome.js` is the Chrome stand-in for the app's bridge) |
| `android-app/` | The Android app: Kotlin shell that runs the extension's engine and the shared screens in WebViews. See [its README](android-app/README.md) |
| `docs/` | The GitHub Pages website, privacy policies, the Android install page and the invite landing page |
| `scripts/` | `build.sh` builds the extension zip; `screenshots/` renders every image (`site.sh` for the website and READMEs) |

**Versioning.** `boost-autobook/manifest.json` `version` is the single source
of truth (SemVer): patch = fixes · minor = features · major = anything that
changes stored user data (bump `SCHEMA_VERSION` in `background.js` and add a
migration in `migrateSchema()`).

**Releasing the extension:**

1. Add a `CHROME_NEW` entry for the version in `boost-autobook/ui/help-tour.js`
   (5 languages); users see it once after updating
2. Bump `version` in `manifest.json`; move `[Unreleased]` notes in
   `CHANGELOG.md` into a new `[x.y.z] — date` section; update the website,
   both READMEs and `DOCUMENTATION.md`
3. Commit, tag `vX.Y.Z`, push the tag on its own: it triggers
   `.github/workflows/release.yml`, which builds the zip and publishes the
   GitHub Release (the tag must match the manifest version)
4. Upload the same zip to the Chrome Web Store

**The Android app** builds in GitHub Actions (`.github/workflows/android-app.yml`):
every push to `feat/android-app` is a test build (pre-release `android-app`);
a promoted build pushed to `android-beta` becomes the next beta (pre-release
`android-beta`, What's new in `BETA_NEW`). Neither is ever marked "latest", so
the website's download button keeps serving the extension.

**Feedback** reaches the developer through the in-app Help form and the
website's form; GitHub Issues are for developers.

