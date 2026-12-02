plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// CI passes the run number so every build installs over the previous one.
val buildNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
// Signing: a GitHub secret wins; otherwise the test-only key in signing/.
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
        include("*.js", "*.html", "manifest.json", "icons/*.png")
        exclude("popup.html", "popup.js", "walkthrough.js", "content.js")
    }
    // history.html runs inside the phone shell: give it the chrome.* bridge
    // and the phone stylesheet before any of its own scripts load.
    filesMatching("history.html") {
        filter { line ->
            line.replace("<head>",
                "<head>\n<script src=\"../ui/platform-ui.js\"></script>\n<link rel=\"stylesheet\" href=\"../ui/history-phone.css\">")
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
        versionName = "0.1.$buildNumber"
        buildConfigField("int", "BUILD_NUMBER", buildNumber.toString())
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

// No AndroidX on purpose: the app uses only the Android framework, so it can be
// compile-checked anywhere and has no library updates to chase.
dependencies {}
