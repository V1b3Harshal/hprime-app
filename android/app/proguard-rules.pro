# Preserve Capacitor & Javascript interfaces from obfuscation so plugin bridge calls work
-keep class com.getcapacitor.** { *; }
-keep interface com.getcapacitor.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

# Preserve MainActivity WebChromeClient and WebViewClient overrides
-keep class com.hprime.app.MainActivity$* { *; }
-keepclassmembers class com.hprime.app.MainActivity {
    public *;
}
# Preserve Native ExoPlayer & Custom Plugins
-keep class com.hprime.app.ExoPlayerPlugin { *; }
-keep class com.hprime.app.NativePlayerActivity { *; }
-keep class androidx.media3.** { *; }

# Strip all Android Log statements completely from release bytecode
-assumenosideeffects class android.util.Log {
    public static *** d(...);
    public static *** v(...);
    public static *** i(...);
    public static *** w(...);
    public static *** e(...);
}

# OWASP Anti-Tampering: Flatten package namespaces and strip source file names & line numbers from stack traces
-repackageclasses ''
-renamesourcefileattribute ""
-keepattributes !SourceFile,!LineNumberTable
