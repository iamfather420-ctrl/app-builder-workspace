package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class DraftStatusPolicyTest {
    @Test public void manualSaveDoesNotQueueANewDraft() {
        assertEquals("LOCAL_DRAFT", DraftStatusPolicy.afterManualSave("LOCAL_DRAFT"));
        assertEquals("LOCAL_DRAFT", DraftStatusPolicy.afterManualSave(null));
    }

    @Test public void manualSavePreservesExistingSubmissionState() {
        assertEquals("TRIAL_RUNNING", DraftStatusPolicy.afterManualSave("TRIAL_RUNNING"));
        assertEquals("QUEUED_OFFLINE", DraftStatusPolicy.afterManualSave("QUEUED_OFFLINE"));
    }

    @Test public void onlyExplicitlyQueuedOrPersistedDraftsSync() {
        assertTrue(DraftStatusPolicy.shouldSync("QUEUED"));
        assertTrue(DraftStatusPolicy.shouldSync("QUEUED_OFFLINE"));
        assertTrue(DraftStatusPolicy.shouldSync("WAITING_FOR_SIGN_IN"));
        assertTrue(DraftStatusPolicy.shouldSync("PROBLEM_PERSISTED"));
        assertTrue(DraftStatusPolicy.shouldSync("QUEUED_RETRY"));
        assertFalse(DraftStatusPolicy.shouldSync("LOCAL_DRAFT"));
        assertFalse(DraftStatusPolicy.shouldSync("TRIAL_RUNNING"));
        assertFalse(DraftStatusPolicy.shouldSync("TRIAL_BLOCKED"));
        assertFalse(DraftStatusPolicy.shouldSync("SUBMISSION_BLOCKED"));
        assertFalse(DraftStatusPolicy.shouldSync(null));
    }
}
