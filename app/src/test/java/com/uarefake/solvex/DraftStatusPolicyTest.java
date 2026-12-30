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

    @Test public void transientTrialFailuresRemainRetryableAfterProblemPersistence() {
        assertEquals("WAITING_FOR_SIGN_IN", DraftStatusPolicy.afterSyncFailure(true, true, false));
        assertEquals("QUEUED_RETRY", DraftStatusPolicy.afterSyncFailure(true, false, true));
        assertEquals("TRIAL_BLOCKED", DraftStatusPolicy.afterSyncFailure(true, false, false));
        assertEquals("QUEUED_RETRY", DraftStatusPolicy.afterSyncFailure(false, false, true));
        assertEquals("SUBMISSION_BLOCKED", DraftStatusPolicy.afterSyncFailure(false, false, false));
        assertTrue(DraftStatusPolicy.shouldSync(DraftStatusPolicy.afterSyncFailure(true, false, true)));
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
