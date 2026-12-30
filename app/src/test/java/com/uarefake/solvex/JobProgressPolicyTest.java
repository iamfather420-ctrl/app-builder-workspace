package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class JobProgressPolicyTest {
    @Test public void rendersOnlyBackendFieldsAndNeverInventsProgress() {
        String text = JobProgressPolicy.render("problem-1", "job-1", "TRIAL_RUNNING", "VERIFY", "4");
        assertTrue(text.contains("Persisted job status: TRIAL_RUNNING"));
        assertTrue(text.contains("Backend stage: VERIFY"));
        assertTrue(text.contains("Completed stages: 4"));
        assertFalse(text.contains("%"));
        assertFalse(text.toLowerCase().contains("cycling"));
    }

    @Test public void missingBackendStatusStaysUnavailable() {
        String text = JobProgressPolicy.render("problem-1", "job-1", "", "", "");
        assertTrue(text.contains("STATUS_UNAVAILABLE"));
        assertFalse(text.contains("Backend stage:"));
    }
}
