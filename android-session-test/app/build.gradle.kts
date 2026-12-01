plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// CI passes the run number so every build installs over the previous one.
val buildNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
// Signing: a GitHub secret wins; otherwise the test-only key in signing/ (if present).
// Either way every build carries the same signature, so updates install over each other.
val inRepoKey = rootProject.file("signing/session-test-only.jks")
val keystorePath: String? = System.getenv("SIGNING_KEYSTORE")
    ?: inRepoKey.takeIf { it.exists() }?.absolutePath
val keystorePassword: String? = System.getenv("SIGNING_STORE_PASSWORD")?.takeIf { it.isNotEmpty() }
    ?: rootProject.file("signing/password.txt").takeIf { it.exists() }?.readText()?.trim()

android {
    namespace = "app.autobook.sessiontest"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.autobook.sessiontest"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "0.1.$buildNumber"
    }

    signingConfigs {
        create("test") {
            if (keystorePath != null) {
                storeFile = file(keystorePath)
                storePassword = keystorePassword
                keyAlias = "sessiontest"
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

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
}
