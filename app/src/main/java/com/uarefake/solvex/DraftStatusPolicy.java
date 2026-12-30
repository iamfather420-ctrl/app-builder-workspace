package com.uarefake.solvex;

/** Explicit local-draft versus server-submission state transitions. */
public final class DraftStatusPolicy {
    private DraftStatusPolicy() { }

    public static String afterManualSave(String currentStatus) {
        if (currentStatus == null || currentStatus.trim().isEmpty()) return "LOCAL_DRAFT";
        return currentStatus;
    }

    /** Retry transient errors even after the problem record has been persisted. */
    public static String afterSyncFailure(boolean problemPersisted, boolean unauthorized, boolean transientFailure) {
        if (unauthorized) return "WAITING_FOR_SIGN_IN";
        if (transientFailure) return "QUEUED_RETRY";
        if (problemPersisted) return "TRIAL_BLOCKED";
        return "SUBMISSION_BLOCKED";
    }

    public static boolean shouldSync(String status) {
        if (status == null) return false;
        return status.startsWith("QUEUED")
                || "WAITING_FOR_SIGN_IN".equals(status)
                || "PROBLEM_PERSISTED".equals(status);
    }
}
