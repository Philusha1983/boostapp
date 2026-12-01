# Session Test (Android experiment)

A small test app, not part of the Auto-Book extension and not for users. It answers two questions
before any real mobile work:

1. Does Android wake a sideloaded app every hour, on time, for weeks (exact alarm vs WorkManager)?
2. Does a BoostApp session, signed in once inside the app, stay alive outside Chrome?

What it does: you sign in once on BoostApp's own page inside the app. Every full hour an exact alarm
starts a short check: the same `getClassesData` calendar call the extension makes, then two sign-in
signals (`ClassHistory.php` without following redirects, and `getClientActivitiesForHomePage`). Every
`Set-Cookie` is saved back into the app's cookie store. If both signals say "signed out", it reloads
BoostApp's home page in an invisible WebView to see if the page restores the session. A second timer
(WorkManager, hourly) only records when Android let it run. Read-only: it never books or cancels.

Nothing leaves the phone except what you send with **Export log**. Cookie values, phone numbers and
codes are never logged (cookies appear only as names and short fingerprints).

## Getting it

GitHub builds it on every push to the `exp/android-session-test` branch
(`.github/workflows/android-session-test.yml`) and publishes `autobook-session-test.apk` as the
pre-release **android-session-test** on the repository's Releases page. Open that page on the phone,
tap the APK, allow Chrome to install unknown apps, then Install. New builds install over the old one
and keep the log.

`signing/` holds a test-only key used for nothing else, so every build has the same signature.
