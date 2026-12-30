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

# org.json is provided by the Android platform; keep model field names used
# when reflecting persisted backend payloads.
-keepclassmembers class org.json.** { *; }

# Do not strip line numbers needed to diagnose fail-closed runtime errors.
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
