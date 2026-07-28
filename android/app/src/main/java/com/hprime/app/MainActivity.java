package com.hprime.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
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

            // 1. Extend BridgeWebViewClient to preserve native bridge while blocking ads and redirects
            webView.setWebViewClient(new BridgeWebViewClient(this.getBridge()) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String host = request.getUrl().getHost();
                        if (host != null) {
                            host = host.toLowerCase();
                            // Allow app internal URLs, local assets, and auth origins
                            if (host.contains("hprime.xyz") || 
                                host.contains("localhost") || 
                                host.contains("127.0.0.1") || 
                                host.contains("supabase.co") || 
                                host.contains("accounts.google.com")) {
                                return super.shouldOverrideUrlLoading(view, request);
                            }
                        }

                        // Block popups and ad redirects originating inside streaming player iframes
                        if (!request.isForMainFrame()) {
                            return true;
                        }
                    }
                    return super.shouldOverrideUrlLoading(view, request);
                }

                @Override
                public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                    if (request != null && request.getUrl() != null) {
                        String url = request.getUrl().toString().toLowerCase();

                        // Block anti-sandbox, anti-devtool, ad-injectors, and web-based GSI overlay scripts
                        if (url.contains("disable-devtool") || 
                            url.contains("sbx.html") || 
                            url.contains("cloudorchestranova.com") || 
                            url.contains("histats.com") ||
                            url.contains("accounts.google.com/gsi/iframe")) {
                            return new WebResourceResponse("text/javascript", "UTF-8", new ByteArrayInputStream(new byte[0]));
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
