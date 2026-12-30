package com.uarefake.solvex;

/** Daisy stays unavailable until the authoritative daisy-session/v1 WebSocket is live. */
public final class DaisyAvailabilityPolicy {
    public static final String UNAVAILABLE = "Daisy unavailable";
    public static final String SESSION_PATH = "/api/daisy/session";
    public static final String SESSION_PROTOCOL = "daisy-session/v1";

    private DaisyAvailabilityPolicy() { }

    public static boolean sessionLive() {
        // Full-Build #560 (authenticated daisy-session/v1) is not merged/live.
        return false;
    }

    public static String statusText() {
        return UNAVAILABLE + ". The authoritative " + SESSION_PROTOCOL +
                " WebSocket " + SESSION_PATH + " is not live. No external language model is used.";
    }
}
