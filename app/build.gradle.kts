import java.util.Base64

plugins {
    id("com.android.application")
}

fun releaseEnv(name: String): String? =
    System.getenv(name)?.trim()?.takeIf { it.isNotEmpty() }

val releaseStorePassword = releaseEnv("ANDROID_KEYSTORE_PASSWORD")
val releaseKeyAlias = releaseEnv("ANDROID_KEY_ALIAS")
val releaseKeyPassword = releaseEnv("ANDROID_KEY_PASSWORD")
val releaseKeystoreBase64 = releaseEnv("ANDROID_KEYSTORE_BASE64")
val releaseKeystorePath = releaseEnv("ANDROID_KEYSTORE_PATH")
val decodedReleaseKeystore = layout.buildDirectory.file("signing/release.keystore")

fun resolveReleaseKeystore(): File? {
    releaseKeystorePath?.let { return file(it) }
    val encoded = releaseKeystoreBase64 ?: return null
    val target = decodedReleaseKeystore.get().asFile
    target.parentFile.mkdirs()
    target.writeBytes(Base64.getDecoder().decode(encoded))
    return target
}

val releaseKeystoreFile = resolveReleaseKeystore()
val releaseSigningReady =
    releaseKeystoreFile != null &&
        releaseKeystoreFile.isFile &&
        releaseStorePassword != null &&
        releaseKeyAlias != null &&
        releaseKeyPassword != null

android {
    namespace = "com.uarefake.solvex"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "com.uarefake.solvex"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
        buildConfigField("String", "SOLVEX_API_BASE_URL", "\"https://solvex-kinetic-120-clone.onrender.com\"")
        buildConfigField("String", "PRIVACY_POLICY_URL", "\"https://uarefake.com/#privacy\"")
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    signingConfigs {
        if (releaseSigningReady) {
            create("release") {
                storeFile = releaseKeystoreFile
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }

    buildTypes {
        debug {
            isDebuggable = true
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
            if (releaseSigningReady) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    packaging {
        resources {
            excludes += setOf("META-INF/DEPENDENCIES", "META-INF/LICENSE*", "META-INF/NOTICE*")
        }
    }
}

tasks.register("requireReleaseSigning") {
    group = "verification"
    description = "Fail closed unless the owner-provided release signing environment is present."
    notCompatibleWithConfigurationCache("Reads owner signing environment at execution time.")
    doLast {
        fun present(name: String): Boolean =
            !System.getenv(name).isNullOrBlank()
        val hasKeystore = present("ANDROID_KEYSTORE_BASE64") || present("ANDROID_KEYSTORE_PATH")
        val ready =
            hasKeystore &&
                present("ANDROID_KEYSTORE_PASSWORD") &&
                present("ANDROID_KEY_ALIAS") &&
                present("ANDROID_KEY_PASSWORD")
        if (!ready) {
            throw GradleException(
                "Release signing requires ANDROID_KEYSTORE_BASE64 or ANDROID_KEYSTORE_PATH, " +
                    "ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, and ANDROID_KEY_PASSWORD. " +
                    "The owner creates the keystore offline. CI never generates, commits, or prints it.",
            )
        }
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test:core:1.6.1")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test:rules:1.6.1")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
    androidTestImplementation("androidx.test.espresso:espresso-core:3.6.1")
}
