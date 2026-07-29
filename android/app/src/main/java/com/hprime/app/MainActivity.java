package com.hprime.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.ByteArrayInputStream;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        handleDeepLink(getIntent());

        // Intercept provider popups and override referer headers for VidSrc key exchange subframes
        setupCustomWebViewClients();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handleDeepLink(intent);
    }

    private void handleDeepLink(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data != null && "hprime".equals(data.getScheme())) {
            String targetUrl = convertDeepLinkToWebUrl(data);
            if (targetUrl != null && bridge != null && bridge.getWebView() != null) {
                bridge.getWebView().loadUrl(targetUrl);
            }
        }
    }

    private String convertDeepLinkToWebUrl(Uri uri) {
        String host = uri.getHost();
        String path = uri.getPath();
        if (host == null) return null;

        StringBuilder webUrl = new StringBuilder("https://hprime.xyz/");

        switch (host) {
            case "movie":
                webUrl.append("movie/").append(path != null ? path.replaceAll("^/", "") : "");
                break;
            case "tv":
                webUrl.append("tv/").append(path != null ? path.replaceAll("^/", "") : "");
                break;
            case "search":
                webUrl.append("search");
                if (uri.getQuery() != null) {
                    webUrl.append("?").append(uri.getQuery());
                }
                break;
            case "player":
                webUrl.append("player");
                if (uri.getQuery() != null) {
                    webUrl.append("?").append(uri.getQuery());
                }
                break;
            case "auth":
                if ("/callback".equals(path)) {
                    webUrl.append("auth/callback");
                    if (uri.getQuery() != null) {
                        webUrl.append("?").append(uri.getQuery());
                    }
                } else {
                    return null;
                }
                break;
            default:
                return null;
        }

        return webUrl.toString();
    }

    private void setupCustomWebViewClients() {
        if (bridge != null && bridge.getWebView() != null) {
            WebView webView = bridge.getWebView();

            // 1. Extend BridgeWebViewClient to intercept popups, ad redirects & spoof Referer for VidSrc sub-resources
            webView.setWebViewClient(new BridgeWebViewClient(this.getBridge()) {

                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String url = request.getUrl().toString().toLowerCase();

                        // Intercept external ad popups & unwanted redirects, keep user inside app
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
                            url.contains("whilstmiaoued")) {
                            Log.w("HPRIME_NET", "[BLOCKED OVERRIDE REDIRECT] " + url);
                            return true;
                        }
                    }
                    return super.shouldOverrideUrlLoading(view, request);
                }

                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String url = request.getUrl().toString().toLowerCase();

                        // Live Log every network request made by app & iframe providers
                        Log.d("HPRIME_NET", (request.isForMainFrame() ? "[MAIN FRAME] " : "[SUB FRAME] ") + url);

                        // Stub anti-devtool scripts with valid no-op functions so provider players don't crash/stall
                        if (url.contains("disable-devtool")) {
                            Log.w("HPRIME_NET", "[STUBBED DISABLE-DEVTOOL] " + url);
                            byte[] stub = "window.DisableDevtool=function(){};window.disableDevtool=function(){};".getBytes(java.nio.charset.StandardCharsets.UTF_8);
                            return new WebResourceResponse("text/javascript", "UTF-8", new ByteArrayInputStream(stub));
                        }

                        Map<String, String> reqHeaders = request.getRequestHeaders();
                        String parentReferer = reqHeaders != null ? (reqHeaders.get("Referer") != null ? reqHeaders.get("Referer") : reqHeaders.get("referer")) : null;
                        boolean isVidSrc = url.contains("cloudorchestranova.com") || url.contains("vsembed.ru") || url.contains("cloudnestra.com") || url.contains("vidsrc") || (parentReferer != null && (parentReferer.contains("vidsrc") || parentReferer.contains("vsembed") || parentReferer.contains("cloudorchestranova")));

                        // Override Referer header for VidSrc key exchange scripts and subframes so they never block WebView/android-app origins
                        if (isVidSrc) {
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

                                // Preserve existing HTTPS Referer if present, otherwise default to VidSrc root
                                if (parentReferer == null || parentReferer.startsWith("android-app://") || parentReferer.trim().isEmpty()) {
                                    conn.setRequestProperty("Referer", "https://vidsrc-embed.ru/");
                                    conn.setRequestProperty("Origin", "https://vidsrc-embed.ru");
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

                                Log.w("HPRIME_NET", "[SPOOFED VIDSRC REFERER] " + responseCode + " " + url);
                                return new WebResourceResponse(mimeType, encoding, responseCode, conn.getResponseMessage(), responseHeaders, stream);
                            } catch (Exception e) {
                                Log.e("HPRIME_NET", "VidSrc proxy error for " + url, e);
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
                        public boolean shouldOverrideUrlLoading(WebView dummyWebView, WebResourceRequest request) {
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
