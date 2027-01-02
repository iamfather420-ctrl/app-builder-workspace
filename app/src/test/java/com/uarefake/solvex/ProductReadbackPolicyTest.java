package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class ProductReadbackPolicyTest {
    private static final String PRODUCT = "prod-11111111-2222-4333-8444-555555555555";

    @Test public void generatedProductLinksOnlyToAuthenticatedTerminal() {
        String text = ProductReadbackPolicy.render(
                PRODUCT, "PASSED", "GENERATED", "A".repeat(64), "NOT_AUTHORIZED");
        assertTrue(text.contains("https://uarefake.space/products/" + PRODUCT));
        assertTrue(text.contains("not a terminal session"));
        assertTrue(text.contains("a".repeat(64)));
    }

    @Test public void blockedRecordWithProductIdGetsNoLink() {
        for (String state : new String[] {
                "BLOCKED", "UNAVAILABLE", "FAILED", "WITHDRAWN", "NOT_GENERATED"}) {
            String byStatus = ProductReadbackPolicy.render(PRODUCT, state, "GENERATED", "", "");
            assertFalse(byStatus.contains("https://"));
            assertTrue(byStatus.contains("no product to open"));
            String byAvailability = ProductReadbackPolicy.render(PRODUCT, "PASSED", state, "", "");
            assertFalse(byAvailability.contains("https://"));
        }
        String blockedRecord = ProductReadbackPolicy.render(
                "prod-blocked-0123456789abcdef0123", "BLOCKED", "BLOCKED", "", "");
        assertTrue(blockedRecord.contains("Product blocked"));
        assertFalse(blockedRecord.contains("https://"));
        assertFalse(ProductReadbackPolicy.render(
                "prod-blocked-0123456789abcdef0123", "", "", "", "").contains("https://"));
    }

    @Test public void absentOrMalformedProductRendersNothing() {
        assertEquals("", ProductReadbackPolicy.render("", "BLOCKED", "", "", ""));
        assertEquals("", ProductReadbackPolicy.render(null, null, null, null, null));
        assertEquals("", ProductReadbackPolicy.render("../../etc", "GENERATED", "", "", ""));
    }
}
