plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// CI passes the run number so every build installs over the previous one.
val buildNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
// Update channel (signed 8 Dec 2026, tester rollout): "test" = every push to
// feat/android-app (Philip), "beta" = builds Philip promotes, for testers.
// A beta also carries its beta number (1, 2, ...) for the testers' What's new.
val appChannel = (System.getenv("APP_CHANNEL") ?: "test").takeIf { it == "beta" } ?: "test"
val betaNumber = (System.getenv("APP_BETA") ?: "0").toIntOrNull() ?: 0
// Signing: CI always signs with the private key from GitHub secrets (since the
// tester rollout, 8 Dec 2026; the workflow refuses to build without it). The
// retired public key in signing/ is only a fallback for local builds, and its
// APKs will not install over a CI build.
val inRepoKey = rootProject.file("signing/autobook-test-only.jks")
val keystorePath: String? = System.getenv("SIGNING_KEYSTORE")
    ?: inRepoKey.takeIf { it.exists() }?.absolutePath
val keystorePassword: String? = System.getenv("SIGNING_STORE_PASSWORD")?.takeIf { it.isNotEmpty() }
    ?: rootProject.file("signing/password.txt").takeIf { it.exists() }?.readText()?.trim()

// The extension's own files (engine + shared UI modules) are copied in at build
// time, so a fix in boost-autobook/ lands in the phone app on its next build.
val extDir = rootProject.file("../boost-autobook")
val genAssets = layout.buildDirectory.dir("generated/extAssets")
val copyExtension by tasks.registering(Copy::class) {
    from(extDir) {
        include("*.js", "*.html", "manifest.json", "icons/*.png", "ui/*.js", "ui/*.css")
        exclude("popup.html", "popup.js", "walkthrough.js", "content.js", "ui/platform-chrome.js")
    }
    // history.html runs inside the phone shell: give it the chrome.* bridge
    // before any of its own scripts load (history.html adds ui/history-phone.css itself).
    filesMatching("history.html") {
        filter { line ->
            line.replace("<head>",
                "<head>\n<script src=\"../ui/platform-ui.js\"></script>")
        }
    }
    into(genAssets.map { it.dir("ext") })
    // content.js runs inside hidden BoostApp pages; kept apart from the page assets.
    from(extDir) { include("content.js"); into("inject") }
}

android {
    namespace = "app.autobook"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.autobook.android"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = if (appChannel == "beta") "0.1.$buildNumber-beta$betaNumber" else "0.1.$buildNumber"
        buildConfigField("int", "BUILD_NUMBER", buildNumber.toString())
        buildConfigField("String", "CHANNEL", "\"$appChannel\"")
        buildConfigField("int", "BETA", betaNumber.toString())
    }

    buildFeatures { buildConfig = true }

    sourceSets {
        getByName("main") { assets.srcDir(genAssets) }
    }

    signingConfigs {
        create("test") {
            if (keystorePath != null) {
                storeFile = file(keystorePath)
                storePassword = keystorePassword
                keyAlias = "autobook"
                keyPassword = keystorePassword
            }
        }
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            signingConfig = if (keystorePath != null) signingConfigs.getByName("test")
                            else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

tasks.named("preBuild") { dependsOn(copyExtension) }

// Kept to the Android framework on purpose (compile-checks anywhere, few library
// updates to chase). The one exception, since build 33: Google Play services'
// SMS User Consent, so the BoostApp sign-in code fills itself in with a one-tap
// "Allow" for that single SMS and no SMS permission. Nothing else uses it.
dependencies {
    implementation("com.google.android.gms:play-services-auth-api-phone:18.3.0")
}
