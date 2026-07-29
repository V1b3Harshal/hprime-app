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
