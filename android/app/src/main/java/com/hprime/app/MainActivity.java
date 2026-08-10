package com.hprime.app;

import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.util.Log;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.hprime.app.BuildConfig;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.PluginHandle;
import ee.forgr.capacitor.social.login.GoogleProvider;
import ee.forgr.capacitor.social.login.SocialLoginPlugin;
import java.io.ByteArrayInputStream;
import java.util.Map;
import java.util.HashMap;
import java.util.List;

public class MainActivity extends BridgeActivity {

    private long lastTouchTime = 0;

    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent ev) {
        if (ev.getAction() == android.view.MotionEvent.ACTION_DOWN) {
            long now = System.currentTimeMillis();
            if (now - lastTouchTime > 350) {
                lastTouchTime = now;
                try {
                    if (this.getBridge() != null && this.getBridge().getWebView() != null) {
                        this.getBridge().getWebView().post(new Runnable() {
                            @Override
                            public void run() {
                                try {
                                    getBridge().getWebView().evaluateJavascript(
                                        "window.dispatchEvent(new CustomEvent('native-screen-touch'))",
                                        null
                                    );
                                } catch (Exception ignored) {}
                            }
                        });
                    }
                } catch (Exception ignored) {}
            }
        }
        return super.dispatchTouchEvent(ev);
    }

    @Override
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        // Required by @capgo/capacitor-social-login for Google login intent processing
        if (requestCode >= GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MIN && requestCode < GoogleProvider.REQUEST_AUTHORIZE_GOOGLE_MAX) {
            PluginHandle handle = getBridge().getPlugin("SocialLogin");
            if (handle != null && handle.getInstance() instanceof SocialLoginPlugin) {
                ((SocialLoginPlugin) handle.getInstance()).handleGoogleLoginIntent(requestCode, data);
            }
        }
    }

    private void applyEdgeToEdgeWindow() {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    Window window = getWindow();
                    if (window == null) return;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        android.view.WindowInsetsController controller = window.getInsetsController();
                        if (controller != null) {
                            controller.show(android.view.WindowInsets.Type.statusBars() | android.view.WindowInsets.Type.navigationBars());
                        }
                        window.setDecorFitsSystemWindows(false);
                    } else {
                        window.getDecorView().setSystemUiVisibility(
                            android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                            android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                            android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        );
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                        window.setStatusBarColor(Color.TRANSPARENT);
                        window.setNavigationBarColor(Color.TRANSPARENT);
                    }
                } catch (Exception ignored) {}
            }
        });
    }

    private boolean isImmersiveMode = false;

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            if (isImmersiveMode) {
                setImmersiveFullscreen(true);
            } else {
                applyEdgeToEdgeWindow();
            }
        }
    }

    public void setImmersiveFullscreen(final boolean enable) {
        this.isImmersiveMode = enable;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    Window window = getWindow();
                    if (window == null) return;
                    if (enable) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                            android.view.WindowInsetsController controller = window.getInsetsController();
                            if (controller != null) {
                                controller.hide(android.view.WindowInsets.Type.statusBars() | android.view.WindowInsets.Type.navigationBars());
                                controller.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                            }
                        } else {
                            window.getDecorView().setSystemUiVisibility(
                                android.view.View.SYSTEM_UI_FLAG_FULLSCREEN |
                                android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                                android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                                android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                                android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                                android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            );
                        }
                    } else {
                        applyEdgeToEdgeWindow();
                    }
                } catch (Exception ignored) {}
            }
        });
    }

    private static final String EXPECTED_RELEASE_SHA256 = "B6BE9E4E15C467BCC128F0DF1C3EE325DF7E433925FF3F48C7BEBB4C54C749B4";

    private boolean verifySigningCertificate() {
        try {
            if (BuildConfig.DEBUG) return true;
            android.content.pm.PackageManager pm = getPackageManager();
            String packageName = getPackageName();
            android.content.pm.Signature[] signatures = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                android.content.pm.PackageInfo packageInfo = pm.getPackageInfo(packageName, android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES);
                if (packageInfo != null && packageInfo.signingInfo != null) {
                    signatures = packageInfo.signingInfo.getApkContentsSigners();
                }
            } else {
                android.content.pm.PackageInfo packageInfo = pm.getPackageInfo(packageName, android.content.pm.PackageManager.GET_SIGNATURES);
                if (packageInfo != null) {
                    signatures = packageInfo.signatures;
                }
            }
            if (signatures != null && signatures.length > 0) {
                java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                byte[] certHash = md.digest(signatures[0].toByteArray());
                StringBuilder hexString = new StringBuilder();
                for (byte b : certHash) {
                    hexString.append(String.format("%02X", b));
                }
                boolean matches = EXPECTED_RELEASE_SHA256.equalsIgnoreCase(hexString.toString());
                if (!matches && BuildConfig.DEBUG) {
                    Log.w("HPRIME_SEC", "[SIG MISMATCH] Current: " + hexString.toString());
                }
                return matches;
            }
        } catch (Exception e) {
            Log.e("HPRIME_SEC", "Signature verification error", e);
        }
        return false;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Transparent Edge-to-Edge System Status & Navigation Bar
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            Window window = getWindow();
            window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN) {
            getWindow().getDecorView().setSystemUiVisibility(
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            );
        }

        WebView webView = this.getBridge().getWebView();
        if (webView != null) {
            webView.addJavascriptInterface(new Object() {
                @android.webkit.JavascriptInterface
                public void setImmersiveMode(final boolean enable) {
                    setImmersiveFullscreen(enable);
                }

                @android.webkit.JavascriptInterface
                public String getIntegrityStatus() {
                    boolean isDebugger = android.os.Debug.isDebuggerConnected() || android.os.Debug.waitingForDebugger();
                    boolean isOfficial = verifySigningCertificate();
                    return "{\"isOfficial\":" + isOfficial + ",\"isDebugger\":" + isDebugger + "}";
                }
            }, "AndroidNativeUI");

            // Completely disable Android WebView native scrollbar visual indicators
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            webView.setOverScrollMode(android.view.View.OVER_SCROLL_NEVER);

            // Native App Feel: Disable long-press text selection popup menu on WebView
            webView.setOnLongClickListener(new android.view.View.OnLongClickListener() {
                @Override
                public boolean onLongClick(android.view.View v) {
                    return true; // Consume long-press event natively so selection callout never shows
                }
            });
            webView.setLongClickable(false);

            // OWASP Hardening: Disable remote Chrome DevTools debugging in production release builds
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
            }

            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setJavaScriptCanOpenWindowsAutomatically(true);
            settings.setSupportMultipleWindows(true);
            settings.setMediaPlaybackRequiresUserGesture(false);

            // OWASP Hardening: Disable local file system & content provider access to prevent local file exfiltration
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN) {
                settings.setAllowFileAccessFromFileURLs(false);
                settings.setAllowUniversalAccessFromFileURLs(false);
            }
            settings.setGeolocationEnabled(false);
            settings.setSavePassword(false);

            // Strip 'Version/4.0' from User-Agent to remove Android WebView signature and present authentic Chrome Mobile UA
            String defaultUA = settings.getUserAgentString();
            if (defaultUA != null) {
                String cleanUA = defaultUA.replace("Version/4.0 ", "").replace("Version/4.0", "");
                settings.setUserAgentString(cleanUA);
                if (BuildConfig.DEBUG) {
                    Log.d("HPRIME_NET", "[CLEAN USER-AGENT] " + cleanUA);
                }
            }

            // Enable third-party cookies & mixed content for streaming iframe providers
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
            }

            // 1. Extend BridgeWebViewClient to handle network requests, block ad domains, and block sub-frame ad intents
            webView.setWebViewClient(new BridgeWebViewClient(this.getBridge()) {
                @Override
                public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                    super.onPageStarted(view, url, favicon);
                    if (view != null) {
                        // Inject Client Hints object (navigator.userAgentData) to ensure Cloudflare/Turnstile JS checks see authentic Chrome Mobile
                        String clientHintsScript = 
                            "if(!navigator.userAgentData){" +
                            "  var uad = {" +
                            "    brands: [{brand:'Chromium',version:'150'},{brand:'Not?A_Brand',version:'8'},{brand:'Google Chrome',version:'150'}]," +
                            "    mobile: true," +
                            "    platform: 'Android'," +
                            "    getHighEntropyValues: function(hints){" +
                            "      return Promise.resolve({" +
                            "        brands: this.brands," +
                            "        mobile: true," +
                            "        platform: 'Android'," +
                            "        platformVersion: '15.0.0'," +
                            "        architecture: 'arm'," +
                            "        model: ''," +
                            "        bitness: '64'" +
                            "      });" +
                            "    }" +
                            "  };" +
                            "  try { Object.defineProperty(navigator, 'userAgentData', { get: function(){ return uad; } }); } catch(e){}" +
                            "}";
                        view.evaluateJavascript(clientHintsScript, null);

                        // Disarm JS window.open popups inline and inject DOM scrubber for provider ad timer chips and buttons
                        String popupDisarmScript = 
                            "try{" +
                            "  window.open=function(){return null;};" +
                            "  if(!window.__hprime_scrubber_active){" +
                            "    window.__hprime_scrubber_active=true;" +
                            "    var scrub = function(){" +
                            "      try{" +
                            "        var els = document.querySelectorAll('button, div, span, a, p, li');" +
                            "        for(var i=0; i<els.length; i++){" +
                            "          var el = els[i];" +
                            "          if(el.tagName === 'VIDEO' || el.querySelector('video') || el.children.length > 3) continue;" +
                            "          var txt = (el.innerText || '').trim();" +
                            "          var href = el.href || el.getAttribute('href') || '';" +
                            "          if(txt.indexOf('Sealx') !== -1 || txt.indexOf('Server') !== -1) continue;" +
                            "          if(txt.indexOf('Ads end in') !== -1 || txt.indexOf('Unlocking Ad-Free') !== -1 || txt === 'DL' || txt.indexOf('Report') !== -1 || txt.indexOf('Download App') !== -1 || txt.indexOf('Get App') !== -1 || txt.indexOf('Install App') !== -1 || (href && href.indexOf('/download/') !== -1)){" +
                            "            el.style.setProperty('display', 'none', 'important');" +
                            "            el.style.setProperty('visibility', 'hidden', 'important');" +
                            "            el.style.setProperty('opacity', '0', 'important');" +
                            "            el.style.setProperty('pointer-events', 'none', 'important');" +
                            "          }" +
                            "        }" +
                            "      }catch(e){}" +
                            "    };" +
                            "    setInterval(scrub, 400);" +
                            "  }" +
                            "}catch(e){}";
                        view.evaluateJavascript(popupDisarmScript, null);
                    }
                }

                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String url = request.getUrl().toString().toLowerCase();
                        String scheme = request.getUrl().getScheme();
                        String host = request.getUrl().getHost();

                        // 1. Block non-HTTP/HTTPS custom intents (e.g. intent://, market://, brave://)
                        if (scheme != null && !scheme.equals("http") && !scheme.equals("https") && !scheme.equals("about") && !scheme.equals("data") && !scheme.equals("blob")) {
                            if (BuildConfig.DEBUG) {
                                Log.w("HPRIME_NET", "[BLOCKED INTENT SCHEME] " + url);
                            }
                            return true;
                        }

                        // 2. Block known ad domains from navigating top-level or sub-frames
                        if (url.contains("luugy") || url.contains("adexchangerapid") || url.contains("usrpubtrk") || 
                            url.contains("popads") || url.contains("popcash") || url.contains("adsterra") || 
                            url.contains("propellerads") || url.contains("exoclick") || url.contains("juicyads") || 
                            url.contains("monetag") || url.contains("hilltopads") || url.contains("bet365") || url.contains("1xbet")) {
                            if (BuildConfig.DEBUG) {
                                Log.w("HPRIME_NET", "[BLOCKED AD REDIRECT] " + url);
                            }
                            return true;
                        }

                        // 3. Main-frame navigation guard: prevent ad scripts from hijacking the top-level app window
                        if (request.isForMainFrame()) {
                            String currentUrl = view.getUrl();
                            String currentHost = (currentUrl != null) ? android.net.Uri.parse(currentUrl).getHost() : null;

                            // Allow internal app navigation, backend API, Supabase, and Google OAuth
                            if (host != null && (
                                (currentHost != null && host.equalsIgnoreCase(currentHost)) ||
                                host.contains("eatt-peacch.sbs") ||
                                host.contains("hprime.xyz") || 
                                host.contains("localhost") || 
                                host.contains("127.0.0.1") || 
                                host.contains("supabase.co") || 
                                host.contains("accounts.google.com"))) {
                                return super.shouldOverrideUrlLoading(view, request);
                            }
                            if (BuildConfig.DEBUG) {
                                Log.w("HPRIME_NET", "[BLOCKED MAIN FRAME ESCAPE] " + url);
                            }
                            return true;
                        }
                    }
                    return super.shouldOverrideUrlLoading(view, request);
                }

                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String url = request.getUrl().toString().toLowerCase();
                        String host = request.getUrl().getHost();

                        Map<String, String> reqHeaders = request.getRequestHeaders();
                        String parentReferer = reqHeaders != null ? (reqHeaders.get("Referer") != null ? reqHeaders.get("Referer") : reqHeaders.get("referer")) : null;
                        boolean isVidSrc = url.contains("cloudorchestranova.com") || url.contains("vsembed.ru") || url.contains("cloudnestra.com") || url.contains("vidsrc") || (parentReferer != null && (parentReferer.contains("vidsrc") || parentReferer.contains("vsembed") || parentReferer.contains("cloudorchestranova")));

                        if (isVidSrc && "GET".equalsIgnoreCase(request.getMethod())) {
                            try {
                                java.net.URL requestUrl = new java.net.URL(request.getUrl().toString());
                                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) requestUrl.openConnection();
                                conn.setRequestMethod(request.getMethod());
                                conn.setConnectTimeout(8000);
                                conn.setReadTimeout(8000);

                                if (reqHeaders != null) {
                                    for (Map.Entry<String, String> entry : reqHeaders.entrySet()) {
                                        if (!entry.getKey().equalsIgnoreCase("X-Requested-With")) {
                                            conn.setRequestProperty(entry.getKey(), entry.getValue());
                                        }
                                    }
                                }

                                // Preserve existing HTTPS Referer if present, otherwise default to VidSrc root
                                if (parentReferer == null || parentReferer.startsWith("android-app://") || parentReferer.trim().isEmpty()) {
                                    conn.setRequestProperty("Referer", "https://vidsrc-embed.ru/");
                                    conn.setRequestProperty("Origin", "https://vidsrc-embed.ru");
                                } else {
                                    conn.setRequestProperty("Referer", parentReferer);
                                }

                                String mimeType = "text/html";
                                String encoding = "UTF-8";
                                String contentType = conn.getContentType();
                                if (contentType != null) {
                                    String[] parts = contentType.split(";");
                                    mimeType = parts[0].trim();
                                    if (parts.length > 1 && parts[1].contains("charset=")) {
                                        encoding = parts[1].split("=")[1].trim();
                                    }
                                }

                                Map<String, String> responseHeaders = new HashMap<>();
                                for (Map.Entry<String, List<String>> header : conn.getHeaderFields().entrySet()) {
                                    if (header.getKey() != null && !header.getValue().isEmpty()) {
                                        responseHeaders.put(header.getKey(), header.getValue().get(0));
                                    }
                                }

                                int responseCode = conn.getResponseCode();
                                java.io.InputStream stream = (responseCode >= 400) ? conn.getErrorStream() : conn.getInputStream();

                                if (BuildConfig.DEBUG) {
                                    Log.w("HPRIME_NET", "[SPOOFED VIDSRC REFERER] " + responseCode + " " + url);
                                }
                                return new WebResourceResponse(mimeType, encoding, responseCode, conn.getResponseMessage(), responseHeaders, stream);
                            } catch (Exception e) {
                                if (BuildConfig.DEBUG) {
                                    Log.e("HPRIME_NET", "VidSrc proxy error for " + url, e);
                                }
                            }
                        }

                        // Block known ad networks, trackers, popups, and intrusive ad scripts
                        if (url.contains("popads") || 
                            url.contains("popcash") || 
                            url.contains("adsterra") || 
                            url.contains("propellerads") || 
                            url.contains("pemsrv") || 
                            url.contains("exoclick") || 
                            url.contains("juicyads") || 
                            url.contains("monetag") || 
                            url.contains("hilltopads") || 
                            url.contains("histats.com") || 
                            url.contains("bet365") || 
                            url.contains("1xbet") || 
                            url.contains("luugy") || 
                            url.contains("adexchangerapid") || 
                            url.contains("usrpubtrk") || 
                            url.contains("llvpn") || 
                            url.contains("clarity.ms") || 
                            url.contains("yandex.ru") || 
                            url.contains("ecologystoter") || 
                            url.contains("developdomicile") || 
                            url.contains("dolesdao") || 
                            url.contains("kinesiskaleidoscope") || 
                            url.contains("whilstmiaoued") || 
                            url.contains("accounts.google.com/gsi/iframe")) {
                            if (BuildConfig.DEBUG) {
                                Log.w("HPRIME_NET", "[BLOCKED AD] " + url);
                            }
                            return new WebResourceResponse("text/javascript", "UTF-8", new ByteArrayInputStream(new byte[0]));
                        }
                    }
                    return super.shouldInterceptRequest(view, request);
                }
            });

            // 2. Extend BridgeWebChromeClient to absorb popup window requests into a silent dummy WebView so play button click handlers don't crash
            webView.setWebChromeClient(new BridgeWebChromeClient(this.getBridge()) {
                @Override
                public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, android.os.Message resultMsg) {
                    if (BuildConfig.DEBUG) {
                        Log.w("HPRIME_NET", "[POPUP CREATED & ABSORBED]");
                    }
                    WebView dummyWebView = new WebView(view.getContext());
                    dummyWebView.setWebViewClient(new android.webkit.WebViewClient() {
                        @Override
                        public boolean shouldOverrideUrlLoading(WebView dummyView, WebResourceRequest request) {
                            if (BuildConfig.DEBUG) {
                                Log.w("HPRIME_NET", "[ABSORBED POPUP URL] " + (request != null && request.getUrl() != null ? request.getUrl().toString() : "null"));
                            }
                            return true;
                        }
                    });
                    WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                    transport.setWebView(dummyWebView);
                    resultMsg.sendToTarget();

                    // Self-destruct dummy view after 3s to free memory
                    dummyWebView.postDelayed(new Runnable() {
                        @Override
                        public void run() {
                            try { dummyWebView.destroy(); } catch (Exception ignored) {}
                        }
                    }, 3000);
                    return true;
                }
            });
        }
    }
}
