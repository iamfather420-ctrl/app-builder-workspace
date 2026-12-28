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
            return uri.getPort() == -1 || uri.getPort() == 443;
        } catch (Exception error) {
            return false;
        }
    }
}
