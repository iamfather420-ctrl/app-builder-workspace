package com.uarefake.solvex;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;

/** Hidden, origin-bound WebView that runs the first-party Daisy F4 ONNX client locally. */
public final class DaisyVoiceWebView {
    public interface Listener {
        void onReady(String metadataJson);
        void onAudioReady(String audioBase64, String metadataJson);
        void onError(String message);
    }

    private static final String API_ORIGIN = "https://solvex-kinetic-120-clone.onrender.com";
    private static final String BOOTSTRAP = String.join("\n",
            "const API_BASE = document.querySelector('meta[name=\"solvex-api-base\"]').content.replace(/\\/$/, '');",
            "const reportError = (error) => window.SolvexDaisyBridge.onError(String(error && error.message ? error.message : error).slice(0, 400));",
            "const toBase64 = (bytes) => { let binary = ''; for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(binary); };",
            "(async () => {",
            "  try {",
            "    const module = await import(`${API_BASE}/api/daisy/voice/client.mjs`);",
            "    const client = await module.loadDaisyCanonicalVoiceClient({ apiBase: API_BASE });",
            "    window.solvexDaisySpeak = async (text) => {",
            "      try {",
            "        const result = await client.speak(String(text || ''));",
            "        if (!result.ok || result.provider !== 'supertonic-3' || result.voiceId !== 'F4' || result.fallbackVoice != null || !(result.wavBytes instanceof ArrayBuffer)) throw new Error('Canonical Daisy F4 synthesis was not verified.');",
            "        const bytes = new Uint8Array(result.wavBytes);",
            "        const tag = (offset, value) => String.fromCharCode(...bytes.subarray(offset, offset + value.length)) === value;",
            "        if (bytes.length < 44 || !tag(0, 'RIFF') || !tag(8, 'WAVE')) throw new Error('Canonical Daisy returned invalid WAV audio.');",
            "        const metadata = JSON.stringify({ ok: result.ok, profileId: result.profileId, provider: result.provider, voiceId: result.voiceId, sampleRateHz: result.sampleRateHz, fallbackVoice: result.fallbackVoice });",
            "        window.SolvexDaisyBridge.onAudioReady(toBase64(bytes), metadata);",
            "      } catch (error) { reportError(error); }",
            "    };",
            "    window.SolvexDaisyBridge.onReady(JSON.stringify({ provider: 'supertonic-3', voiceId: 'F4' }));",
            "  } catch (error) { reportError(error); }",
            "})();"
    );

    private final WebView webView;
    private final Listener listener;

    @SuppressLint("SetJavaScriptEnabled")
    public DaisyVoiceWebView(Activity activity, String apiBase, Listener listener) {
        this.listener = listener;
        this.webView = new WebView(activity);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, android.net.http.SslError error) {
                handler.cancel();
                listener.onError("Daisy voice TLS verification failed.");
            }
        });
        webView.addJavascriptInterface(new Bridge(), "SolvexDaisyBridge");
        webView.setAlpha(0.01f);
        webView.setFocusable(false);
        webView.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        webView.loadDataWithBaseURL(DaisyVoicePolicy.PUBLIC_ORIGIN, buildHtml(apiBase), "text/html", "UTF-8", null);
    }

    public WebView view() { return webView; }

    public void speak(String text) {
        String script = "window.solvexDaisySpeak && window.solvexDaisySpeak(" + JSONObject.quote(text) + ");";
        webView.post(() -> webView.evaluateJavascript(script, null));
    }

    public void destroy() {
        webView.stopLoading();
        webView.removeJavascriptInterface("SolvexDaisyBridge");
        webView.destroy();
    }

    static String buildHtml(String apiBase) {
        String normalized = apiBase == null || apiBase.trim().isEmpty() ? API_ORIGIN : apiBase.replaceAll("/+$", "");
        String escaped = normalized.replace("&", "&amp;").replace("\"", "&quot;").replace("<", "&lt;");
        String hash = sha256Base64(BOOTSTRAP);
        String csp = "default-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; "
                + "script-src 'self' 'wasm-unsafe-eval' " + API_ORIGIN + " 'sha256-" + hash + "'; "
                + "connect-src 'self' " + API_ORIGIN + "; worker-src 'self' blob:; media-src 'self' blob:";
        return "<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<meta http-equiv=\"Content-Security-Policy\" content=\"" + csp + "\">"
                + "<meta name=\"solvex-api-base\" content=\"" + escaped + "\"></head><body><script>"
                + BOOTSTRAP + "</script></body></html>";
    }

    private static String sha256Base64(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return android.util.Base64.encodeToString(digest, android.util.Base64.NO_WRAP);
        } catch (Exception error) {
            throw new IllegalStateException("Unable to create Daisy WebView CSP hash.", error);
        }
    }

    private final class Bridge {
        @JavascriptInterface public void onReady(String metadataJson) {
            activityCallback(() -> listener.onReady(metadataJson));
        }
        @JavascriptInterface public void onAudioReady(String audioBase64, String metadataJson) {
            activityCallback(() -> listener.onAudioReady(audioBase64, metadataJson));
        }
        @JavascriptInterface public void onError(String message) {
            activityCallback(() -> listener.onError(message));
        }
    }

    private void activityCallback(Runnable callback) {
        if (webView.getContext() instanceof Activity) {
            ((Activity) webView.getContext()).runOnUiThread(callback);
        } else {
            callback.run();
        }
    }
}
