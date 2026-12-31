package com.uarefake.solvex;

import java.net.URI;
import java.util.Locale;

/** The packaged terminal guide runs only in the official HTTPS customer terminal. */
public final class DaisyHologramPolicy {
    private DaisyHologramPolicy() { }

    public static boolean canInject(String value) {
        if (!WorkspaceNavigationPolicy.isAllowed(value)) return false;
        try {
            String host = new URI(value.trim()).getHost().toLowerCase(Locale.ROOT);
            return "uarefake.space".equals(host) || "www.uarefake.space".equals(host);
        } catch (Exception error) {
            return false;
        }
    }

    public static boolean isDaisyDestination(String value) {
        if (!canInject(value)) return false;
        try {
            return "daisy-assistant".equals(new URI(value.trim()).getFragment());
        } catch (Exception error) {
            return false;
        }
    }
}
