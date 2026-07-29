package com.hprime.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.util.Log;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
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

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WebView webView = this.getBridge().getWebView();
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setJavaScriptEnabled(true);
            settings.setDomStorageEnabled(true);
            settings.setJavaScriptCanOpenWindowsAutomatically(true);
            settings.setSupportMultipleWindows(true);
            settings.setMediaPlaybackRequiresUserGesture(false);

            // Enable third-party cookies & mixed content for streaming iframe providers
            CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
            }

            // 1. Extend BridgeWebViewClient to log network requests, block ad domains, and block sub-frame ad intents
            webView.setWebViewClient(new BridgeWebViewClient(this.getBridge()) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String url = request.getUrl().toString().toLowerCase();
                        String scheme = request.getUrl().getScheme();
                        String host = request.getUrl().getHost();

                        // 1. Block non-HTTP/HTTPS custom intents (e.g. intent://, market://, brave://)
                        if (scheme != null && !scheme.equals("http") && !scheme.equals("https") && !scheme.equals("about") && !scheme.equals("data") && !scheme.equals("blob")) {
                            Log.w("HPRIME_NET", "[BLOCKED INTENT SCHEME] " + url);
                            return true;
                        }

                        // 2. Block known ad domains from navigating top-level or sub-frames
                        if (url.contains("luugy") || url.contains("adexchangerapid") || url.contains("usrpubtrk") || 
                            url.contains("popads") || url.contains("popcash") || url.contains("adsterra") || 
                            url.contains("propellerads") || url.contains("exoclick") || url.contains("juicyads") || 
                            url.contains("monetag") || url.contains("hilltopads") || url.contains("bet365") || url.contains("1xbet")) {
                            Log.w("HPRIME_NET", "[BLOCKED AD REDIRECT] " + url);
                            return true;
                        }

                        // 3. Main-frame navigation guard: prevent main app window from leaving app/stealth origins
                        if (request.isForMainFrame()) {
                            String currentUrl = view.getUrl();
                            String currentHost = (currentUrl != null) ? android.net.Uri.parse(currentUrl).getHost() : null;

                            if (host != null && (
                                (currentHost != null && host.equalsIgnoreCase(currentHost)) ||
                                host.contains("hprime.xyz") || 
                                host.contains("localhost") || 
                                host.contains("127.0.0.1") || 
                                host.contains("supabase.co") || 
                                host.contains("accounts.google.com"))) {
                                return super.shouldOverrideUrlLoading(view, request);
                            }
                            Log.w("HPRIME_NET", "[BLOCKED MAIN FRAME ESCAPE] " + url);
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

                        // Live Log every network request made by app & iframe providers
                        Log.d("HPRIME_NET", (request.isForMainFrame() ? "[MAIN FRAME] " : "[SUB FRAME] ") + url);

                        // Stub anti-devtool scripts with valid no-op functions so provider players don't crash/stall
                        if (url.contains("disable-devtool")) {
                            Log.w("HPRIME_NET", "[STUBBED DISABLE-DEVTOOL] " + url);
                            byte[] stub = "window.DisableDevtool=function(){};window.disableDevtool=function(){};".getBytes(java.nio.charset.StandardCharsets.UTF_8);
                            return new WebResourceResponse("text/javascript", "UTF-8", new ByteArrayInputStream(stub));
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
                            url.contains("interlinecustomroofingllc") || 
                            url.contains("developdomicile") || 
                            url.contains("kinesiskaleidoscope")) {
                            Log.w("HPRIME_NET", "[BLOCKED AD] " + url);
                            byte[] empty = new byte[0];
                            return new WebResourceResponse("text/javascript", "UTF-8", new ByteArrayInputStream(empty));
                        }

                        // Universal Stealth Proxy for third-party video providers (excluding app infra & auth)
                        boolean isAppInfra = host.contains("bflix.net") || 
                                             host.contains("hprime.xyz") || 
                                             host.contains("supabase.co") || 
                                             host.contains("google.com") || 
                                             host.contains("googleapis.com") || 
                                             host.contains("gstatic.com") || 
                                             host.contains("googleusercontent.com") || 
                                             host.contains("posthog.com") || 
                                             host.contains("localhost") || 
                                             host.contains("127.0.0.1");

                        if (host != null && !isAppInfra) {
                            try {
                                java.net.URL requestUrl = new java.net.URL(request.getUrl().toString());
                                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) requestUrl.openConnection();
                                conn.setRequestMethod(request.getMethod());
                                conn.setConnectTimeout(8000);
                                conn.setReadTimeout(8000);

                                Map<String, String> headers = request.getRequestHeaders();
                                if (headers != null) {
                                    for (Map.Entry<String, String> entry : headers.entrySet()) {
                                        if (!entry.getKey().equalsIgnoreCase("X-Requested-With")) {
                                            conn.setRequestProperty(entry.getKey(), entry.getValue());
                                        }
                                    }
                                }

                                String parentReferer = headers != null ? (headers.get("Referer") != null ? headers.get("Referer") : headers.get("referer")) : null;
                                if (parentReferer == null || parentReferer.startsWith("android-app://") || parentReferer.trim().isEmpty()) {
                                    String targetOrigin = "https://" + host;
                                    conn.setRequestProperty("Referer", targetOrigin + "/");
                                    conn.setRequestProperty("Origin", targetOrigin);
                                } else {
                                    conn.setRequestProperty("Referer", parentReferer);
                                }

                                conn.setRequestProperty("Sec-Fetch-Dest", "iframe");
                                conn.setRequestProperty("Sec-Fetch-Mode", "navigate");
                                conn.setRequestProperty("Sec-Fetch-Site", "cross-site");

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

                                Log.w("HPRIME_NET", "[STEALTH PROXIED] " + responseCode + " " + url);
                                return new WebResourceResponse(mimeType, encoding, responseCode, conn.getResponseMessage(), responseHeaders, stream);
                            } catch (Exception e) {
                                Log.e("HPRIME_NET", "Stealth proxy error for " + url, e);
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
                            Log.w("HPRIME_NET", "[BLOCKED AD] " + url);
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
                    Log.w("HPRIME_NET", "[POPUP CREATED & ABSORBED]");
                    WebView dummyWebView = new WebView(view.getContext());
                    dummyWebView.setWebViewClient(new android.webkit.WebViewClient() {
                        @Override
                        public boolean shouldOverrideUrlLoading(WebView dummyView, WebResourceRequest request) {
                            Log.w("HPRIME_NET", "[ABSORBED POPUP URL] " + (request != null && request.getUrl() != null ? request.getUrl().toString() : "null"));
                            return true;
                        }
                    });
                    WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
                    transport.setWebView(dummyWebView);
                    resultMsg.sendToTarget();
                    return true;
                }
            });
        }
    }
}
