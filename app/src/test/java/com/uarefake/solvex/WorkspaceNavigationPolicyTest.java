package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class WorkspaceNavigationPolicyTest {
    @Test public void allowsHttpsWorkspaceAndIdentityProviderDestinations() {
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.space/space/daisy"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://uarefake.com/store"));
        assertTrue(WorkspaceNavigationPolicy.isAllowed("https://identity.example.com/authorize"));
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
