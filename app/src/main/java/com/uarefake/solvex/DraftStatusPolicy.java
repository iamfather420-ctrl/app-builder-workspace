package com.uarefake.solvex;

/** Explicit local-draft versus server-submission state transitions. */
public final class DraftStatusPolicy {
    private DraftStatusPolicy() { }

    public static String afterManualSave(String currentStatus) {
        if (currentStatus == null || currentStatus.trim().isEmpty()) return "LOCAL_DRAFT";
        return currentStatus;
    }

    public static boolean shouldSync(String status) {
        if (status == null) return false;
        return status.startsWith("QUEUED")
                || "WAITING_FOR_SIGN_IN".equals(status)
                || "PROBLEM_PERSISTED".equals(status)
                || "QUEUED_RETRY".equals(status);
    }
}
