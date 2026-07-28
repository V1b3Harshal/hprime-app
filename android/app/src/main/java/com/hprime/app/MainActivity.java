package com.hprime.app;

import android.os.Bundle;
import android.os.Message;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.getcapacitor.BridgeActivity;
import java.io.ByteArrayInputStream;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Access native WebView engine
        WebView webView = this.getBridge().getWebView();
        if (webView != null) {
            // Enable JavaScript & DOM Storage
            webView.getSettings().setJavaScriptEnabled(true);
            webView.getSettings().setDomStorageEnabled(true);
            webView.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
            webView.getSettings().setSupportMultipleWindows(true);

            // 1. Native C++ Level Request Interceptor (Block sbx.js, disable-devtool, and ad scripts)
            webView.setWebViewClient(new WebViewClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String url = request.getUrl().toString().toLowerCase();

                        // Intercept & block anti-sandbox, anti-devtool, and ad-injector scripts
                        if (url.contains("disable-devtool") || 
                            url.contains("sbx.html") || 
                            url.contains("cloudorchestranova.com/f59d610a") || 
                            url.contains("histats.com")) {
                            return new WebResourceResponse("text/javascript", "UTF-8", new ByteArrayInputStream(new byte[0]));
                        }
                    }
                    return super.shouldInterceptRequest(view, request);
                }
            });

            // 2. Native Popup Window Blocker (Blocks 100% of window.open click ads across all providers)
            webView.setWebChromeClient(new WebChromeClient() {
                @Override
                public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
                    // Block popup window creation
                    return false;
                }
            });
        }
    }
}
