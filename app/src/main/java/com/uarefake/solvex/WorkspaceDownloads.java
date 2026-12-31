package com.uarefake.solvex;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.webkit.URLUtil;
import android.webkit.WebView;
import android.widget.TextView;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Copies page-created downloads into private cache, then saves only to a user-selected document. */
final class WorkspaceDownloads {
    private static final class Transfer {
        final String id = UUID.randomUUID().toString();
        final String page;
        File file;
        FileOutputStream output;
        int size;
        int offset;
        long deadline;
        String name;
        String mime;
        int requestCode = -1;
        boolean choosing;
        volatile boolean writing;

        Transfer(String page) { this.page = page; }
    }

    private final Activity activity;
    private final WebView webView;
    private final TextView status;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Transfer current;
    private String script;
    private int nextRequest = 2000;
    private boolean destroyed;

    WorkspaceDownloads(Activity activity, WebView webView, TextView status) {
        this.activity = activity;
        this.webView = webView;
        this.status = status;
        File[] stale = activity.getCacheDir().listFiles();
        if (stale != null) {
            for (File file : stale) {
                if (file.getName().startsWith("solvex-workspace-download-")
                        && System.currentTimeMillis() - file.lastModified() > 24L * 60L * 60L * 1000L) {
                    file.delete();
                }
            }
        }
    }

    void install(WebView view, String page) {
        if (destroyed || view != webView || !WorkspaceNavigationPolicy.isAllowed(page)) return;
        try {
            if (script == null) {
                try (InputStream input = activity.getAssets().open("workspace-downloads.js");
                     ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                    byte[] buffer = new byte[4096];
                    int count;
                    while ((count = input.read(buffer)) != -1) bytes.write(buffer, 0, count);
                    script = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
                }
            }
            view.evaluateJavascript(script, null);
        } catch (Exception error) {
            // The download listener reports an unavailable download if the hook is missing.
        }
    }

    boolean start(String url, String disposition, String mime) {
        String page = webView.getUrl();
        if (destroyed || !WorkspaceDownloadPolicy.allowsBlob(page, url)) return false;
        if (current != null) {
            status.setText("Finish or cancel the current download before starting another.");
            return true;
        }
        Transfer transfer = new Transfer(page);
        current = transfer;
        transfer.deadline = SystemClock.elapsedRealtime() + 120_000L;
        status.setText("Preparing download…");
        install(webView, page);
        String command = "(function(){var d=window.__solvexWorkspaceDownloads;"
                + "return d ? d.start(" + JSONObject.quote(transfer.id) + "," + JSONObject.quote(url)
                + ") : false;})()";
        webView.evaluateJavascript(command, result -> {
            if (!transferring(transfer)) return;
            if (!"true".equals(result)) {
                fail(transfer, "This download is unavailable. Start the download again.");
                return;
            }
            webView.evaluateJavascript(call(transfer, "status", ""), value -> {
                if (!transferring(transfer)) return;
                try {
                    JSONObject metadata = new JSONObject(value);
                    if (metadata.has("error")) {
                        fail(transfer, metadata.optString("error", "The download could not be read."));
                        return;
                    }
                    long size = metadata.getLong("size");
                    if (size < 1 || size > WorkspaceDownloadPolicy.MAX_BYTES) {
                        fail(transfer, "This download is empty or larger than the 40 MB limit.");
                        return;
                    }
                    transfer.size = (int) size;
                    String blobMime = metadata.optString("mime", "");
                    transfer.mime = WorkspaceDownloadPolicy.mimeType(blobMime.isEmpty() ? mime : blobMime);
                    String requested = metadata.optString("name", "");
                    String fallback = "";
                    if (disposition != null && !disposition.trim().isEmpty()) {
                        fallback = URLUtil.guessFileName(url, disposition, transfer.mime);
                    }
                    if ("application/octet-stream".equals(transfer.mime)) {
                        String candidate = (requested.isEmpty() ? fallback : requested).toLowerCase(java.util.Locale.ROOT);
                        if (candidate.endsWith(".apk")) transfer.mime = "application/vnd.android.package-archive";
                        else if (candidate.endsWith(".json")) transfer.mime = "application/json";
                        else if (candidate.endsWith(".pdf")) transfer.mime = "application/pdf";
                        else if (candidate.endsWith(".zip")) transfer.mime = "application/zip";
                    }
                    transfer.name = WorkspaceDownloadPolicy.fileName(requested, fallback, transfer.mime);
                    transfer.file = File.createTempFile("solvex-workspace-download-", ".tmp", activity.getCacheDir());
                    transfer.output = new FileOutputStream(transfer.file);
                    readChunk(transfer);
                } catch (Exception error) {
                    fail(transfer, "The download could not be prepared.");
                }
            });
        });
        return true;
    }

    private String call(Transfer transfer, String method, String arguments) {
        return "(function(){var d=window.__solvexWorkspaceDownloads;return d ? d."
                + method + "(" + JSONObject.quote(transfer.id) + arguments + ") : null;})()";
    }

    private boolean transferring(Transfer transfer) {
        if (current != transfer || destroyed || transfer.choosing || transfer.writing) return false;
        if (!WorkspaceFilePolicy.sameDocument(transfer.page, webView.getUrl())) {
            fail(transfer, "Download cancelled because the workspace page changed.");
            return false;
        }
        if (SystemClock.elapsedRealtime() > transfer.deadline) {
            fail(transfer, "The download timed out. Start the download again.");
            return false;
        }
        return true;
    }

    private void readChunk(Transfer transfer) {
        if (!transferring(transfer)) return;
        final int offset = transfer.offset;
        webView.evaluateJavascript(call(transfer, "chunk", "," + offset), value -> {
            if (!transferring(transfer)) return;
            try {
                JSONObject chunk = new JSONObject(value);
                if (chunk.has("error")) {
                    fail(transfer, "The download could not be read. Start the download again.");
                    return;
                }
                if (chunk.optBoolean("pending", false)) {
                    handler.postDelayed(() -> readChunk(transfer), 15);
                    return;
                }
                String encoded = chunk.getString("data");
                if (encoded.length() > ((WorkspaceDownloadPolicy.CHUNK_BYTES + 2) / 3) * 4) {
                    throw new IllegalArgumentException("Oversized chunk");
                }
                byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
                int expected = Math.min(WorkspaceDownloadPolicy.CHUNK_BYTES, transfer.size - offset);
                if (bytes.length != expected) throw new IllegalArgumentException("Incomplete chunk");
                transfer.output.write(bytes);
                transfer.offset += bytes.length;
                if (transfer.offset < transfer.size) {
                    readChunk(transfer);
                } else {
                    transfer.output.close();
                    transfer.output = null;
                    clearPage(transfer);
                    chooseDestination(transfer);
                }
            } catch (Exception error) {
                fail(transfer, "The download could not be read. Start the download again.");
            }
        });
    }

    private void chooseDestination(Transfer transfer) {
        transfer.choosing = true;
        transfer.requestCode = nextRequest++;
        if (nextRequest > 2999) nextRequest = 2000;
        try {
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(transfer.mime);
            intent.putExtra(Intent.EXTRA_TITLE, transfer.name);
            intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            status.setText("Choose where to save " + transfer.name + ".");
            activity.startActivityForResult(intent, transfer.requestCode);
        } catch (RuntimeException error) {
            fail(transfer, "No document picker is available to save this download.");
        }
    }

    boolean onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode < 2000 || requestCode > 2999) return false;
        Transfer transfer = current;
        if (transfer == null || !transfer.choosing || transfer.requestCode != requestCode) return true;
        if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) {
            finish(transfer, "Download cancelled.");
            return true;
        }
        Uri destination = data.getData();
        if (!WorkspaceFilePolicy.acceptsUri(destination.getScheme(), destination.getAuthority())) {
            finish(transfer, "The selected save location could not be accepted.");
            return true;
        }
        transfer.choosing = false;
        transfer.writing = true;
        status.setText("Saving " + transfer.name + "…");
        final android.content.ContentResolver resolver = activity.getApplicationContext().getContentResolver();
        new Thread(() -> {
            boolean saved = false;
            try (InputStream input = new FileInputStream(transfer.file);
                 OutputStream output = resolver.openOutputStream(destination, "wt")) {
                if (output == null) throw new java.io.IOException("Save location unavailable");
                byte[] buffer = new byte[16384];
                int count;
                int total = 0;
                while ((count = input.read(buffer)) != -1) {
                    output.write(buffer, 0, count);
                    total += count;
                }
                output.flush();
                if (total != transfer.size) throw new java.io.IOException("Incomplete file");
                saved = true;
            } catch (Exception error) {
                saved = false;
            } finally {
                if (transfer.file != null) transfer.file.delete();
            }
            final boolean success = saved;
            handler.post(() -> {
                transfer.writing = false;
                finish(transfer, success ? "Saved " + transfer.name + "."
                        : "The file could not be saved. Check the selected location before trying again.");
            });
        }, "solvex-workspace-download").start();
        return true;
    }

    void navigationStarted() {
        if (current != null && !current.choosing && !current.writing) {
            finish(current, null);
        }
    }

    void destroy() {
        destroyed = true;
        if (current != null) {
            Transfer transfer = current;
            current = null;
            if (!transfer.writing) cleanup(transfer);
        }
        handler.removeCallbacksAndMessages(null);
    }

    private void fail(Transfer transfer, String message) {
        finish(transfer, message);
    }

    private void finish(Transfer transfer, String message) {
        if (current != transfer) return;
        current = null;
        cleanup(transfer);
        if (!destroyed && message != null) status.setText(message);
    }

    private void clearPage(Transfer transfer) {
        if (!destroyed && WorkspaceFilePolicy.sameDocument(transfer.page, webView.getUrl())) {
            try {
                webView.evaluateJavascript(call(transfer, "clear", ""), null);
            } catch (RuntimeException ignored) { }
        }
    }

    private void cleanup(Transfer transfer) {
        clearPage(transfer);
        if (transfer.output != null) {
            try { transfer.output.close(); } catch (Exception ignored) { }
            transfer.output = null;
        }
        if (transfer.file != null) transfer.file.delete();
    }
}
