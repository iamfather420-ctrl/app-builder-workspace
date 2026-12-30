package com.uarefake.solvex;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

public final class WorkspaceActivity extends Activity {
    public static final String EXTRA_URL = "solvex.workspace.url";
    public static final String EXTRA_TITLE = "solvex.workspace.title";
    private static final String SPACE = "https://uarefake.space";
    private static final int BG = 0xff090f1b;
    private static final int PANEL = 0xff142033;
    private static final int FG = 0xfff0f4fa;
    private static final int MUTED = 0xffa5b2c5;
    private static final int ACCENT = 0xff7ce7c3;

    private WebView webView;
    private TextView titleView;
    private TextView statusView;
    private String lastRequestedUrl;
    private boolean daisyUnavailable;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG);
        root.setPadding(dp(10), dp(10), dp(10), dp(8));
        setContentView(root);

        LinearLayout toolbar = new LinearLayout(this);
        toolbar.setOrientation(LinearLayout.HORIZONTAL);
        Button back = button("Back");
        back.setOnClickListener(v -> { if (webView != null && webView.canGoBack()) webView.goBack(); else finish(); });
        toolbar.addView(back, new LinearLayout.LayoutParams(0, dp(44), 1));
        Button reload = button("Reload");
        reload.setOnClickListener(v -> { if (webView != null) webView.reload(); });
        toolbar.addView(reload, new LinearLayout.LayoutParams(0, dp(44), 1));
        Button browser = button("Open browser");
        browser.setOnClickListener(v -> openInBrowser());
        toolbar.addView(browser, new LinearLayout.LayoutParams(0, dp(44), 1));
        root.addView(toolbar);

        titleView = label(getIntent().getStringExtra(EXTRA_TITLE) == null ? "SOLVEX Workspace" :
                getIntent().getStringExtra(EXTRA_TITLE), 18, FG);
        root.addView(titleView);

        HorizontalScrollView navigation = new HorizontalScrollView(this);
        navigation.setHorizontalScrollBarEnabled(false);
        navigation.setContentDescription("SOLVEX module navigation");
        LinearLayout navItems = new LinearLayout(this);
        navItems.setOrientation(LinearLayout.HORIZONTAL);
        addNavigation(navItems, "Home", "/terminal");
        addNavigation(navItems, "Intake", "/intake");
        addNavigation(navItems, "Daisy", "/space/daisy");
        addNavigation(navItems, "Paradox Engine", "/space/nodes");
        addNavigation(navItems, "Execution", "/space/execution");
        addNavigation(navItems, "Proofs", "/space/proofs");
        addNavigation(navItems, "Ledger", "/space/ledger");
        addNavigation(navItems, "Marketplace", "/store");
        addNavigation(navItems, "Cart", "/cart");
        addNavigation(navItems, "Registry", "/registry");
        addNavigation(navItems, "Clean Web", "/clean-web");
        addNavigation(navItems, "Business", "https://uarefake.com");
        navigation.addView(navItems);
        root.addView(navigation);

        statusView = label("Connecting to the shared SOLVEX workspace…", 11, MUTED);
        statusView.setPadding(0, dp(6), 0, dp(6));
        root.addView(statusView);

        webView = new WebView(this);
        webView.setBackgroundColor(BG);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSafeBrowsingEnabled(true);
        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, false);
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onReceivedTitle(WebView view, String title) {
                if (title != null && !title.trim().isEmpty()) titleView.setText(title);
            }
        });
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String target = request.getUrl().toString();
                if (WorkspaceNavigationPolicy.isAllowed(target)) return false;
                statusView.setText("Blocked non-HTTPS or unsafe navigation.");
                return true;
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view, String target) {
                if (WorkspaceNavigationPolicy.isAllowed(target)) return false;
                statusView.setText("Blocked non-HTTPS or unsafe navigation.");
                return true;
            }

            @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                if (daisyUnavailable) return;
                statusView.setText("Loading secure SOLVEX workspace…");
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (daisyUnavailable) {
                    statusView.setText(DaisyAvailabilityPolicy.statusText());
                    return;
                }
                statusView.setText("Secure workspace · " + Uri.parse(url).getHost());
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request,
                                                   android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) {
                    statusView.setText("Workspace could not load: " + error.getDescription());
                }
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request,
                                                       android.webkit.WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) {
                    statusView.setText("Workspace returned HTTP " + response.getStatusCode() + ".");
                }
            }

            @Override public void onReceivedSslError(WebView view, SslErrorHandler handler,
                                                     android.net.http.SslError error) {
                handler.cancel();
                statusView.setText("Secure connection could not be verified. Navigation stopped.");
            }
        });
        root.addView(webView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        String initial = getIntent().getStringExtra(EXTRA_URL);
        if (state != null && webView.restoreState(state) != null) {
            // Preserve the active tab and navigation history on rotation.
        } else {
            load(initial == null ? SPACE + "/terminal" : initial);
        }
    }

    private void addNavigation(LinearLayout parent, String title, String path) {
        Button item = button(title);
        item.setOnClickListener(v -> {
            if ("Daisy".equals(title) || "/space/daisy".equals(path)) {
                showDaisyUnavailable();
                return;
            }
            load(path.startsWith("https://") ? path : SPACE + path);
        });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, dp(42));
        params.setMargins(0, dp(5), dp(6), dp(5));
        parent.addView(item, params);
    }

    private void load(String url) {
        if (!WorkspaceNavigationPolicy.isAllowed(url)) {
            statusView.setText("Navigation blocked: an HTTPS destination is required.");
            return;
        }
        daisyUnavailable = false;
        titleView.setText("SOLVEX Workspace");
        lastRequestedUrl = url;
        webView.loadUrl(url);
    }

    private void showDaisyUnavailable() {
        daisyUnavailable = true;
        lastRequestedUrl = DaisyAvailabilityPolicy.SESSION_PATH;
        titleView.setText("Daisy");
        statusView.setText(DaisyAvailabilityPolicy.statusText());
        if (webView != null) {
            webView.stopLoading();
            webView.loadUrl("about:blank");
        }
    }

    String lastRequestedUrlForTest() {
        return lastRequestedUrl;
    }

    private void openInBrowser() {
        String current = webView == null ? null : webView.getUrl();
        if (!WorkspaceNavigationPolicy.isAllowed(current)) {
            Toast.makeText(this, "No verified HTTPS page is available to open.", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(current)));
        } catch (Exception error) {
            statusView.setText("No browser is available to open this page.");
        }
    }

    private Button button(String value) {
        Button result = new Button(this);
        result.setText(value);
        result.setAllCaps(false);
        result.setTextColor(FG);
        result.setTextSize(12);
        result.setBackgroundTintList(android.content.res.ColorStateList.valueOf(PANEL));
        return result;
    }

    private TextView label(String value, int size, int color) {
        TextView result = new TextView(this);
        result.setText(value);
        result.setTextSize(size);
        result.setTextColor(color);
        return result;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        if (webView != null) webView.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            if (webView.getParent() instanceof ViewGroup) {
                ((ViewGroup) webView.getParent()).removeView(webView);
            }
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
