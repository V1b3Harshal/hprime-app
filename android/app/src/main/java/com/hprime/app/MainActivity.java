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
            settings.setJavaScriptCanOpenWindowsAutomatically(false);
            settings.setSupportMultipleWindows(false);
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

                        // 3. Main-frame navigation guard: prevent main app window from leaving hprime origins
                        if (request.isForMainFrame()) {
                            if (host != null && (host.contains("hprime.xyz") || 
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

                        // Block known ad networks, trackers, popups, and anti-devtool scripts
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
                            url.contains("disable-devtool") || 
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

                        // 4. Dynamic Self-Referential Stealth Engine: Every provider & sub-frame sees its OWN domain (or primary provider domain) as Referer
                        if (!request.isForMainFrame() && host != null && 
                            !host.contains("localhost") && !host.contains("127.0.0.1") && 
                            !host.contains("hprime.xyz") && !host.contains("supabase.co")) {
                            try {
                                String targetUrlStr = request.getUrl().toString();
                                java.net.URL targetUrl = new java.net.URL(targetUrlStr);
                                java.net.HttpURLConnection conn = (java.net.HttpURLConnection) targetUrl.openConnection();
                                conn.setRequestMethod(request.getMethod());
                                if (request.getRequestHeaders() != null) {
                                    for (java.util.Map.Entry<String, String> entry : request.getRequestHeaders().entrySet()) {
                                        conn.setRequestProperty(entry.getKey(), entry.getValue());
                                    }
                                }

                                // Determine optimal self-referential domain
                                String selfDomain = "https://" + host;
                                if (host.contains("cloudorchestranova") || host.contains("cloudnestra") || host.contains("fdnzfwspjufno")) {
                                    selfDomain = "https://vsembed.ru";
                                }

                                conn.setRequestProperty("Referer", selfDomain + "/");
                                conn.setRequestProperty("Origin", selfDomain);
                                conn.setConnectTimeout(8000);
                                conn.setReadTimeout(8000);

                                String contentType = conn.getContentType();
                                String encoding = conn.getContentEncoding();
                                java.io.InputStream is = conn.getInputStream();
                                if (contentType != null && contentType.contains(";")) {
                                    contentType = contentType.split(";")[0].trim();
                                }
                                return new WebResourceResponse(contentType != null ? contentType : "text/html", encoding != null ? encoding : "UTF-8", is);
                            } catch (Exception e) {
                                // Fallback to standard request handler if connection stream fails
                                Log.d("HPRIME_NET", "Self-referential proxy fallback for: " + host + " (" + e.getMessage() + ")");
                            }
                        }
                    }
                    return super.shouldInterceptRequest(view, request);
                }
            });

            // 2. Extend BridgeWebChromeClient to block ad popups while preserving native file pickers & dialogs
            webView.setWebChromeClient(new BridgeWebChromeClient(this.getBridge()) {
                @Override
                public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                    // Block 100% of popup ad windows
                    return false;
                }
            });
        }
    }
}
