# Auto-Book for Android (test builds)

The phone app runs the Chrome extension's own engine (`boost-autobook/`
`background.js`, `plans.js`, `fitbit.js`, `classtypes.js`) unchanged, in a
hidden WebView served at `https://app.boostapp.co.il/__autobook/engine/`, so its
requests to BoostApp carry the member's session exactly as in Chrome. Kotlin
stands in for the `chrome.*` APIs (storage file, Android jobs for alarms, hidden
WebViews for tabs, notifications, Fitbit sign-in through the system browser).
The screens are one web page (`app/src/main/assets/ui/`) that talks to the
engine with the extension's own messages. Storage keeps the extension's
`bsab_*` keys, so an extension backup imports as is.

**Stage 1 does not auto-book.** Booking happens only when the member taps
*Book now*; the open-second alarm and retry loop come after the Android alarm
reliability test.

- Build: GitHub Actions (`.github/workflows/android-app.yml`) on branch
  `feat/android-app`. The APK is published as the pre-release `android-app`,
  which the app's own update check reads.
- Local check without a phone: `node android-app/tools/ui-harness.js out --lang=he --dark`
  (real engine and screens in Chromium at phone size, invented data, BoostApp mocked).
- Fitbit Air sign-in uses the redirect URI `http://127.0.0.1:53682/`; add it to
  the Google Cloud OAuth client first.
