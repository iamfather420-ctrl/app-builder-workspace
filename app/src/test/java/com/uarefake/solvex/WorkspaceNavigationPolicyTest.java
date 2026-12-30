package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class WorkspaceNavigationPolicyTest {
    @Test public void allowsOnlyOfficialHttpsWorkspaceDestinations() {
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/#solvex-intake"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/#daisy-assistant"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/?tab=operators"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/?tab=operations"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/?tab=terminal"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/?tab=evidence"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/verification"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.com/#marketplace"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://www.uarefake.com"));
    }

    @Test public void rejectsUntrustedHttpsHostsAndLookalikes() {
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://identity.example.com/authorize"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space.attacker.example"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space@attacker.example"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://evil-uarefake.com"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://sub.uarefake.space"));
    }

    @Test public void rejectsCleartextAndLocalFileSchemes() {
        assertFalse(WorkspaceNavigationPolicy.isAllowed("http://uarefake.space"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("file:///data/data/app/private"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("content://com.example.provider/file"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("javascript:alert(1)"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("intent://uarefake.space"));
    }

    @Test public void rejectsMalformedOrCredentialBearingUrls() {
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://user:password@example.com"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed("https://example.com:444"));
        assertFalse(WorkspaceNavigationPolicy.isAllowed(null));
    }
}
