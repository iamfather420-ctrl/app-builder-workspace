package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class DaisyAvailabilityPolicyTest {
    @Test public void sessionStaysUnavailableUntilAuthoritativeWebsocketIsLive() {
        assertFalse(DaisyAvailabilityPolicy.sessionLive());
        assertTrue(DaisyAvailabilityPolicy.statusText().startsWith("Daisy unavailable"));
        assertTrue(DaisyAvailabilityPolicy.statusText().contains("/api/daisy/session"));
        assertFalse(DaisyAvailabilityPolicy.statusText().toLowerCase().contains("online"));
    }
}
