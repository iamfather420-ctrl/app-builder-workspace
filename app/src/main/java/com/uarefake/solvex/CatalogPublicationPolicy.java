package com.uarefake.solvex;

/** Strict client-side display filter for the authoritative published catalog. */
public final class CatalogPublicationPolicy {
    private CatalogPublicationPolicy() { }

    public static boolean isEligible(
            String id, String slug, String name, String category, long priceCents,
            String currency, String artifactSha256, String evidenceBundleSha256,
            String availability, boolean approvedForCommercialRelease, String solutionJobId) {
        return present(id) && present(slug) && present(name) && present(category)
                && priceCents > 0
                && "USD".equals(currency)
                && isSha256(artifactSha256)
                && isSha256(evidenceBundleSha256)
                && "available".equals(availability)
                && approvedForCommercialRelease
                && present(solutionJobId);
    }

    private static boolean present(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private static boolean isSha256(String value) {
        return value != null && value.matches("[a-f0-9]{64}");
    }
}
