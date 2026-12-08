# Auto-Book for Android (test builds and beta)

The phone app runs the Chrome extension's own engine (`boost-autobook/`
`background.js`, `plans.js`, `fitbit.js`, `classtypes.js`) unchanged, in a
hidden WebView served at `https://app.boostapp.co.il/__autobook/engine/`, so its
requests to BoostApp carry the member's session exactly as in Chrome. Kotlin
stands in for the `chrome.*` APIs (storage file, Android jobs for alarms, hidden
WebViews for tabs, notifications, Fitbit sign-in through the system browser).
The screens are one web page (`app/src/main/assets/ui/`) that talks to the
engine with the extension's own messages. Storage keeps the extension's
`bsab_*` keys, so an extension backup imports as is.

**The phone books by itself.** An exact alarm wakes the app 20 seconds before
registration opens for each planned lesson, and a short booking service keeps
trying for up to 150 seconds. The laptop extension can keep booking too; each
side checks "already booked?" first.

Two channels, both built by GitHub Actions (`.github/workflows/android-app.yml`)
and signed with the same private key from repository secrets:

- **Test builds** (Philip): every push to `feat/android-app` → pre-release
  `android-app`. Work in progress, several a day.
- **Beta** (testers): push the commit of the test build Philip promotes to the
  branch `android-beta` (first add its `BETA_NEW` entry) → pre-release
  `android-beta`, named "beta N" after the newest `BETA_NEW` entry. Beta installs read only that tag, show their own What's new
  (`BETA_NEW` in `assets/ui/help-tour.js`) and hide Fitbit and Calendar for now.
  Install guide for testers: https://philusha1983.github.io/boostapp/android/

- Local check without a phone: `node android-app/tools/ui-harness.js out --lang=he --dark`
  (real engine and screens in Chromium at phone size, invented data, BoostApp mocked).
- Fitbit Air sign-in uses the redirect URI `http://127.0.0.1:53682/`; add it to
  the Google Cloud OAuth client first.
