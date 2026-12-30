package com.uarefake.solvex;

/** Job progress is rendered only from persisted backend fields. */
public final class JobProgressPolicy {
    private JobProgressPolicy() { }

    public static String render(
            String problemId,
            String jobId,
            String status,
            String stage,
            String completedStages
    ) {
        StringBuilder text = new StringBuilder();
        text.append("Problem: ").append(problemId == null ? "" : problemId);
        text.append("\nJob: ").append(jobId == null ? "" : jobId);
        if (!blank(status)) {
            text.append("\nPersisted job status: ").append(status.trim());
        } else {
            text.append("\nPersisted job status: STATUS_UNAVAILABLE");
        }
        if (!blank(stage)) {
            text.append("\nBackend stage: ").append(stage.trim());
        }
        if (!blank(completedStages)) {
            text.append("\nCompleted stages: ").append(completedStages.trim());
        }
        text.append("\nPublication: not authorized · Delivery: not authorized");
        return text.toString();
    }

    private static boolean blank(String value) {
        return value == null || value.trim().isEmpty() || "null".equals(value);
    }
}
