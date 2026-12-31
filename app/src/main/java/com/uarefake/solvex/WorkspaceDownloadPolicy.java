package com.uarefake.solvex;

import java.net.URI;
import java.util.Locale;

/** Validation for files saved by the in-app workspace through Android's document picker. */
public final class WorkspaceDownloadPolicy {
    public static final int MAX_BYTES = 40 * 1024 * 1024;
    public static final int CHUNK_BYTES = 393216;

    private WorkspaceDownloadPolicy() { }

    public static boolean allowsBlob(String page, String download) {
        if (!WorkspaceNavigationPolicy.isAllowed(page) || download == null
                || !download.startsWith("blob:")) return false;
        try {
            URI source = new URI(page);
            URI blob = new URI(download.substring(5));
            if (!"https".equals(blob.getScheme()) || blob.getUserInfo() != null
                    || blob.getRawQuery() != null || blob.getRawFragment() != null
                    || source.getHost() == null || blob.getHost() == null
                    || !source.getHost().equalsIgnoreCase(blob.getHost())) return false;
            int sourcePort = source.getPort() == -1 ? 443 : source.getPort();
            int blobPort = blob.getPort() == -1 ? 443 : blob.getPort();
            return sourcePort == blobPort && blob.getRawPath() != null
                    && blob.getRawPath().matches("/[A-Za-z0-9-]{1,128}");
        } catch (Exception error) {
            return false;
        }
    }

    public static String mimeType(String value) {
        if (value == null) return "application/octet-stream";
        String mime = value.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        switch (mime) {
            case "application/json":
            case "application/pdf":
            case "application/zip":
            case "application/vnd.android.package-archive":
            case "text/plain":
            case "text/csv":
            case "image/png":
            case "image/jpeg":
            case "audio/wav":
                return mime;
            default:
                return "application/octet-stream";
        }
    }

    public static String fileName(String requested, String fallback, String mime) {
        String name = sanitize(requested);
        if (name.isEmpty()) name = sanitize(fallback);
        if (!name.isEmpty()) return name;
        String extension;
        switch (mimeType(mime)) {
            case "application/json": extension = ".json"; break;
            case "application/pdf": extension = ".pdf"; break;
            case "application/zip": extension = ".zip"; break;
            case "application/vnd.android.package-archive": extension = ".apk"; break;
            case "text/plain": extension = ".txt"; break;
            case "text/csv": extension = ".csv"; break;
            case "image/png": extension = ".png"; break;
            case "image/jpeg": extension = ".jpg"; break;
            case "audio/wav": extension = ".wav"; break;
            default: extension = ".bin";
        }
        return "solvex-download" + extension;
    }

    private static String sanitize(String value) {
        if (value == null) return "";
        String name = value.replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1);
        StringBuilder clean = new StringBuilder();
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            if (Character.isISOControl(c) || Character.getType(c) == Character.FORMAT
                    || ":*?\"<>|".indexOf(c) >= 0) continue;
            clean.append(c);
        }
        name = clean.toString().trim();
        while (name.startsWith(".")) name = name.substring(1).trim();
        if (name.length() > 120) {
            int dot = name.lastIndexOf('.');
            String ext = dot > 0 && name.length() - dot <= 10 ? name.substring(dot) : "";
            name = name.substring(0, 120 - ext.length()) + ext;
        }
        return name;
    }
}
