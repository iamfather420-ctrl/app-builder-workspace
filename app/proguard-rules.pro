# SOLVEX native release hardening.
# Manifest activities/providers are kept by the default Android optimize file.
# Keep BuildConfig fields used for the Kinetic API origin.
-keep class com.uarefake.solvex.BuildConfig { *; }

# Keep the share provider and launcher/workspace activities by name so the
# packaged manifest continues to resolve after R8.
-keep class com.uarefake.solvex.MainActivity { *; }
-keep class com.uarefake.solvex.WorkspaceActivity { *; }
-keep class com.uarefake.solvex.ShareFileProvider { *; }
-keep class com.uarefake.solvex.DraftStatusPolicy { *; }
-keep class com.uarefake.solvex.ProblemIntakePolicy { *; }
-keep class com.uarefake.solvex.CatalogPublicationPolicy { *; }
-keep class com.uarefake.solvex.WorkspaceNavigationPolicy { *; }
-keep class com.uarefake.solvex.PkceUtil { *; }
-keep class com.uarefake.solvex.TokenVault { *; }
-keep class com.uarefake.solvex.DraftStore { *; }
-keep class com.uarefake.solvex.DraftStore$** { *; }
-keep class com.uarefake.solvex.DaisyAvailabilityPolicy { *; }
-keep class com.uarefake.solvex.DaisyVoicePolicy { *; }
-keep class com.uarefake.solvex.DaisyVoiceClient { *; }
-keep class com.uarefake.solvex.JobProgressPolicy { *; }

# WebView clients and any future JavaScript bridges must survive R8.
-keep class android.webkit.WebView { *; }
-keep class android.webkit.WebViewClient { *; }
-keep class android.webkit.WebChromeClient { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
-keepattributes *Annotation*

# org.json is provided by the Android platform; keep model field names used
# when reflecting persisted backend payloads.
-keepclassmembers class org.json.** { *; }

# Do not strip line numbers needed to diagnose fail-closed runtime errors.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile

# Preserve the local Daisy WebView bridge used by the native APK.
-keep class com.uarefake.solvex.DaisyVoiceWebView { *; }
-keep class com.uarefake.solvex.DaisyVoiceWebView$Bridge { *; }
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
