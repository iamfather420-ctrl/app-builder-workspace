package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class DaisyHologramPolicyTest {
    @Test public void injectsOnlyIntoOfficialHttpsTerminal() {
        assertTrue(DaisyHologramPolicy.canInject("https://uarefake.space/#daisy-assistant"));
        assertTrue(DaisyHologramPolicy.canInject("https://www.uarefake.space/verification"));
        assertFalse(DaisyHologramPolicy.canInject("https://uarefake.com/"));
        assertFalse(DaisyHologramPolicy.canInject("http://uarefake.space/"));
        assertFalse(DaisyHologramPolicy.canInject("https://uarefake.space.attacker.example/"));
        assertFalse(DaisyHologramPolicy.canInject("https://uarefake.space@attacker.example/"));
        assertFalse(DaisyHologramPolicy.canInject("https://uarefake.space:444/"));
        assertFalse(DaisyHologramPolicy.canInject("file:///android_asset/daisy/guide.js"));
        assertFalse(DaisyHologramPolicy.canInject(null));
    }

    @Test public void recognizesDaisyDestination() {
        assertTrue(DaisyHologramPolicy.isDaisyDestination("https://uarefake.space/#daisy-assistant"));
        assertFalse(DaisyHologramPolicy.isDaisyDestination("https://uarefake.space/#solvex-intake"));
        assertFalse(DaisyHologramPolicy.isDaisyDestination("https://uarefake.com/#daisy-assistant"));
    }
}
