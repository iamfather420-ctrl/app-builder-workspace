package com.uarefake.solvex;

import java.net.URI;

/** Web workspace navigation is HTTPS-only; no file, content, intent or cleartext URLs. */
public final class WorkspaceNavigationPolicy {
    private WorkspaceNavigationPolicy() { }

    public static boolean isAllowed(String value) {
        if (value == null || value.trim().isEmpty()) return false;
        try {
            URI uri = new URI(value.trim());
            if (!uri.isAbsolute() || !"https".equalsIgnoreCase(uri.getScheme())) return false;
            if (uri.getHost() == null || uri.getHost().trim().isEmpty()) return false;
            if (uri.getUserInfo() != null) return false;
            if (uri.getPort() != -1 && uri.getPort() != 443) return false;
            String host = uri.getHost().toLowerCase(java.util.Locale.ROOT);
            return "uarefake.space".equals(host) || "www.uarefake.space".equals(host) ||
                    "uarefake.com".equals(host) || "www.uarefake.com".equals(host);
        } catch (Exception error) {
            return false;
        }
    }
}
