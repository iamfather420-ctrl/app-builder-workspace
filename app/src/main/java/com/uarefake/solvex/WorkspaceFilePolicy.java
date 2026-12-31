package com.uarefake.solvex;

import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

/** Restrict workspace file selection to user-chosen content on official HTTPS pages. */
public final class WorkspaceFilePolicy {
    private WorkspaceFilePolicy() { }

    public static boolean canChoose(String page) {
        return WorkspaceNavigationPolicy.isAllowed(page);
    }

    public static boolean sameDocument(String original, String current) {
        if (!canChoose(original) || !canChoose(current)) return false;
        return strip(original).equals(strip(current));
    }

    private static String strip(String value) {
        int hash = value.indexOf('#');
        return hash < 0 ? value : value.substring(0, hash);
    }

    public static boolean acceptsUri(String scheme, String authority) {
        return scheme != null && "content".equalsIgnoreCase(scheme)
                && authority != null && !authority.trim().isEmpty()
                && !ShareFileProvider.AUTHORITY.equals(authority);
    }

    public static String[] mimeTypes(String[] accepted) {
        Set<String> result = new LinkedHashSet<>();
        if (accepted != null) {
            for (String group : accepted) {
                if (group == null) continue;
                for (String raw : group.split(",")) {
                    String value = raw.trim().toLowerCase(Locale.ROOT);
                    if (value.isEmpty()) continue;
                    String mapped;
                    switch (value) {
                        case ".pdf": mapped = "application/pdf"; break;
                        case ".txt": mapped = "text/plain"; break;
                        case ".json": mapped = "application/json"; break;
                        case ".png": mapped = "image/png"; break;
                        case ".jpg":
                        case ".jpeg": mapped = "image/jpeg"; break;
                        default:
                            mapped = value.matches("[a-z0-9.+-]+/[a-z0-9.+*-]+") ? value : null;
                    }
                    if (mapped == null || "*/*".equals(mapped)) return new String[] {"*/*"};
                    result.add(mapped);
                }
            }
        }
        return result.isEmpty() ? new String[] {"*/*"} : result.toArray(new String[0]);
    }
}
