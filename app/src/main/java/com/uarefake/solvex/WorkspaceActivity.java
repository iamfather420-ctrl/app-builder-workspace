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
    private String daisyScript;
    private boolean mainFrameFailed;
    private boolean openDaisyWhenReady;
    private LinearLayout offlineDaisy;
    private int nextFileRequest = 700;
    private int fileRequest = -1;
    private android.webkit.ValueCallback<Uri[]> fileCallback;
    private String fileOrigin;
    private boolean fileMultiple;
    private WorkspaceDownloads downloads;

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
        reload.setOnClickListener(v -> {
            if (webView == null) return;
            if (mainFrameFailed && lastRequestedUrl != null) load(lastRequestedUrl);
            else webView.reload();
        });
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
        addNavigation(navItems, "Home", "/");
        addNavigation(navItems, "Intake", "/#solvex-intake");
        addNavigation(navItems, "Daisy", "/#daisy-assistant");
        addNavigation(navItems, "Operators", "/?tab=operators");
        addNavigation(navItems, "Execution", "/?tab=operations");
        addNavigation(navItems, "Run/Test", "/?tab=terminal");
        addNavigation(navItems, "Proofs", "/?tab=evidence");
        addNavigation(navItems, "Verification", "/verification");
        addNavigation(navItems, "Marketplace", "https://uarefake.com/#marketplace");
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
            @Override public boolean onShowFileChooser(WebView view,
                    android.webkit.ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (callback == null) return true;
                if (view != webView || mainFrameFailed || params == null
                        || !WorkspaceFilePolicy.canChoose(view.getUrl())) {
                    callback.onReceiveValue(null);
                    statusView.setText("File selection is available only on official SOLVEX pages.");
                    return true;
                }
                int mode = params.getMode();
                if (mode != FileChooserParams.MODE_OPEN && mode != FileChooserParams.MODE_OPEN_MULTIPLE) {
                    callback.onReceiveValue(null);
                    statusView.setText("This type of file selection is not supported in the app.");
                    return true;
                }
                finishFileChooser(null);
                fileCallback = callback;
                fileOrigin = view.getUrl();
                fileMultiple = mode == FileChooserParams.MODE_OPEN_MULTIPLE;
                fileRequest = nextFileRequest++;
                if (nextFileRequest > 1000) nextFileRequest = 700;
                try {
                    String[] types = WorkspaceFilePolicy.mimeTypes(params.getAcceptTypes());
                    Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    picker.addCategory(Intent.CATEGORY_OPENABLE);
                    picker.setType(types.length == 1 ? types[0] : "*/*");
                    if (types.length > 1) picker.putExtra(Intent.EXTRA_MIME_TYPES, types);
                    picker.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, fileMultiple);
                    picker.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivityForResult(picker, fileRequest);
                } catch (RuntimeException error) {
                    finishFileChooser(null);
                    statusView.setText("No document picker is available on this device.");
                }
                return true;
            }

            @Override public void onPermissionRequest(android.webkit.PermissionRequest request) {
                // The workspace does not declare camera or microphone permissions.
                request.deny();
            }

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
                finishFileChooser(null);
                if (downloads != null) {
                    downloads.navigationStarted();
                    downloads.install(view, url);
                }
                mainFrameFailed = false;
                statusView.setText("Loading secure SOLVEX workspace…");
            }

            @Override public void onPageCommitVisible(WebView view, String url) {
                if (downloads != null) downloads.install(view, url);
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (view != webView) return;
                if (mainFrameFailed) return;
                if (downloads != null) downloads.install(view, url);
                hideOfflineDaisy();
                statusView.setText("Secure workspace · " + Uri.parse(url).getHost());
                boolean openDaisy = openDaisyWhenReady;
                openDaisyWhenReady = false;
                installDaisy(view, openDaisy);
            }

            @Override public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                super.doUpdateVisitedHistory(view, url, isReload);
                // Same-document navigation retains the existing guide; this call is idempotent.
                if (view == webView && !mainFrameFailed && DaisyHologramPolicy.canInject(url)) {
                    installDaisy(view, false);
                }
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request,
                                                   android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) {
                    mainFrameFailed = true;
                    statusView.setText("Workspace could not load: " + error.getDescription());
                    showOfflineDaisy(request.getUrl().toString());
                }
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request,
                                                       android.webkit.WebResourceResponse response) {
                if (request.isForMainFrame() && response.getStatusCode() >= 400) {
                    mainFrameFailed = true;
                    statusView.setText("Workspace returned HTTP " + response.getStatusCode() + ".");
                    showOfflineDaisy(request.getUrl().toString());
                }
            }

            @Override public void onReceivedSslError(WebView view, SslErrorHandler handler,
                                                     android.net.http.SslError error) {
                handler.cancel();
                statusView.setText("Secure connection could not be verified. Navigation stopped.");
            }
        });
        downloads = new WorkspaceDownloads(this, webView, statusView);
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            if (!mainFrameFailed && downloads != null
                    && downloads.start(url, contentDisposition, mimeType)) return;
            boolean external = url != null && url.startsWith("https://") && WorkspaceNavigationPolicy.isAllowed(url);
            if (external) {
                new android.app.AlertDialog.Builder(this)
                        .setTitle("Download from SOLVEX")
                        .setMessage("Open this official page in your browser to download the file. You may need to sign in again.")
                        .setPositiveButton("Open browser", (dialog, which) -> {
                            try {
                                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                            } catch (RuntimeException error) {
                                statusView.setText("No browser is available to open this download.");
                            }
                        })
                        .setNegativeButton("Cancel", null)
                        .show();
            } else {
                statusView.setText("This download is not supported inside the app workspace. Open the page in your browser to download it.");
            }
        });
        android.widget.FrameLayout content = new android.widget.FrameLayout(this);
        content.addView(webView, new android.widget.FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        offlineDaisy = new LinearLayout(this);
        offlineDaisy.setOrientation(LinearLayout.VERTICAL);
        offlineDaisy.setGravity(android.view.Gravity.CENTER_HORIZONTAL);
        offlineDaisy.setPadding(dp(12), dp(12), dp(12), dp(12));
        offlineDaisy.setBackgroundColor(BG);
        offlineDaisy.setClickable(true);
        android.widget.ImageView offlineImage = DaisyHologram.image(this, "welcome", false);
        offlineDaisy.addView(offlineImage, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        TextView offlineText = label(
                "Daisy's hologram is included in this app. The workspace could not be loaded, so Daisy AI and canonical voice are unavailable. Use Reload to try again, or go back to the main screen for Daisy's offline intake guide.",
                14, FG);
        offlineText.setGravity(android.view.Gravity.CENTER);
        offlineDaisy.addView(offlineText);
        Button retry = button("Reload workspace");
        retry.setOnClickListener(v -> load(lastRequestedUrl == null ? SPACE + "/" : lastRequestedUrl));
        offlineDaisy.addView(retry);
        offlineDaisy.setVisibility(android.view.View.GONE);
        content.addView(offlineDaisy, new android.widget.FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(content, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        String initial = getIntent().getStringExtra(EXTRA_URL);
        if (state != null && webView.restoreState(state) != null) {
            // Preserve the active tab and navigation history on rotation.
        } else {
            load(initial == null ? SPACE + "/" : initial);
        }
    }

    private void addNavigation(LinearLayout parent, String title, String path) {
        Button item = button(title);
        item.setOnClickListener(v -> {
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
        finishFileChooser(null);
        titleView.setText("SOLVEX Workspace");
        lastRequestedUrl = url;
        hideOfflineDaisy();
        openDaisyWhenReady = DaisyHologramPolicy.isDaisyDestination(url);
        boolean sameDaisyPage = openDaisyWhenReady && url.equals(webView.getUrl());
        webView.loadUrl(url);
        if (sameDaisyPage) {
            openDaisyWhenReady = false;
            installDaisy(webView, true);
        }
    }

    private void installDaisy(WebView view, boolean openDaisy) {
        if (view == null || view != webView || mainFrameFailed) return;
        if (!DaisyHologramPolicy.canInject(view.getUrl())) return;
        try {
            if (daisyScript == null) daisyScript = DaisyHologram.script(this);
            String command = openDaisy
                    ? "\n;if (window.__solvexApkDaisy) window.__solvexApkDaisy.open();"
                    : "";
            view.evaluateJavascript(
                    "window.__solvexApkDaisy ? (function(){" +
                    (openDaisy ? "window.__solvexApkDaisy.open();" : "") +
                    "return true;})() : false",
                    existing -> {
                        if (view != webView || mainFrameFailed) return;
                        if (!DaisyHologramPolicy.canInject(view.getUrl())) return;
                        if (!"true".equals(existing)) {
                            view.evaluateJavascript(daisyScript + command, null);
                        }
                    });
        } catch (java.io.IOException error) {
            statusView.setText("The packaged Daisy hologram could not be loaded.");
        }
    }

    private void showOfflineDaisy(String failedUrl) {
        if (offlineDaisy == null) return;
        if (DaisyHologramPolicy.canInject(failedUrl)) {
            if (webView != null) webView.setVisibility(android.view.View.INVISIBLE);
            offlineDaisy.setVisibility(android.view.View.VISIBLE);
        }
    }

    private void hideOfflineDaisy() {
        if (offlineDaisy != null) offlineDaisy.setVisibility(android.view.View.GONE);
        if (webView != null) webView.setVisibility(android.view.View.VISIBLE);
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

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (downloads != null && downloads.onActivityResult(requestCode, resultCode, data)) return;
        if (requestCode < 700 || requestCode > 1000) return;
        if (fileCallback == null || requestCode != fileRequest) return;
        if (resultCode != RESULT_OK || data == null || webView == null || mainFrameFailed
                || !WorkspaceFilePolicy.sameDocument(fileOrigin, webView.getUrl())) {
            finishFileChooser(null);
            return;
        }
        java.util.LinkedHashSet<Uri> selected = new java.util.LinkedHashSet<>();
        if (data.getClipData() != null) {
            for (int i = 0; i < data.getClipData().getItemCount(); i++) {
                selected.add(data.getClipData().getItemAt(i).getUri());
            }
        } else if (data.getData() != null) {
            selected.add(data.getData());
        }
        boolean valid = !selected.isEmpty() && (fileMultiple || selected.size() == 1)
                && selected.size() <= 10;
        for (Uri uri : selected) {
            if (uri == null || !WorkspaceFilePolicy.acceptsUri(uri.getScheme(), uri.getAuthority())) {
                valid = false;
            }
        }
        if (!valid) {
            if (!selected.isEmpty()) statusView.setText("The selected files could not be accepted. Choose documents using the system picker.");
            finishFileChooser(null);
            return;
        }
        finishFileChooser(selected.toArray(new Uri[0]));
    }

    private void finishFileChooser(Uri[] result) {
        android.webkit.ValueCallback<Uri[]> callback = fileCallback;
        fileCallback = null;
        fileOrigin = null;
        fileRequest = -1;
        if (callback != null) callback.onReceiveValue(result);
    }

    @Override protected void onDestroy() {
        finishFileChooser(null);
        if (downloads != null) {
            downloads.destroy();
            downloads = null;
        }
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
