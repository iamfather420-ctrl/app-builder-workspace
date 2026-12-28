package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class CatalogPublicationPolicyTest {
    private static final String HASH = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    @Test public void acceptsOnlyCompleteApprovedPublishedProducts() {
        assertTrue(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 100, "USD",
                HASH, HASH, "available", true, "job-1"));
    }

    @Test public void rejectsMissingOrMalformedProofDigests() {
        assertFalse(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 100, "USD",
                "", HASH, "available", true, "job-1"));
        assertFalse(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 100, "USD",
                HASH, "not-a-sha256", "available", true, "job-1"));
    }

    @Test public void rejectsUnapprovedUnavailableOrNonUsdProducts() {
        assertFalse(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 100, "USD",
                HASH, HASH, "available", false, "job-1"));
        assertFalse(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 100, "USD",
                HASH, HASH, "pending", true, "job-1"));
        assertFalse(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 100, "EUR",
                HASH, HASH, "available", true, "job-1"));
    }

    @Test public void rejectsZeroPriceAndMissingJobIdentity() {
        assertFalse(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 0, "USD",
                HASH, HASH, "available", true, "job-1"));
        assertFalse(CatalogPublicationPolicy.isEligible(
                "id", "slug", "name", "application", 100, "USD",
                HASH, HASH, "available", true, ""));
    }
}
