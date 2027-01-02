package com.uarefake.solvex;

import java.util.Locale;

/**
 * Stage 22 product readback rendering for the native job view.
 *
 * A BLOCKED Stage 22 record still carries a real productId
 * (prod-blocked-&lt;digest&gt;) and productUrl upstream with
 * productStatus=BLOCKED — presence of an id is NOT an openable product.
 * BLOCKED / UNAVAILABLE / FAILED / WITHDRAWN / NOT_GENERATED in either
 * status or availability renders an honest blocked line with NO link.
 * A generated product links only to the authenticated terminal page
 * https://uarefake.space/products/:id; artifact bytes are never proxied
 * or cached natively. The mobile-auth token is not a terminal cookie
 * session, so the .space page may require sign-in — the copy says so.
 */
public final class ProductReadbackPolicy {
    private ProductReadbackPolicy() { }

    public static String render(
            String productId,
            String productStatus,
            String productAvailability,
            String artifactSha256,
            String releaseAuthorization
    ) {
        String id = clean(productId);
        if (id == null || !id.matches("[A-Za-z0-9][A-Za-z0-9_-]{2,127}")) {
            return "";
        }
        String status = clean(productStatus);
        String availability = clean(productAvailability);
        String blocked = blockedState(status, availability);
        if (blocked != null || id.startsWith("prod-blocked-")) {
            String state = blocked != null ? blocked : "BLOCKED";
            StringBuilder text = new StringBuilder();
            if ("NOT_GENERATED".equals(state) || "NOT_CREATED".equals(state) || "NONE".equals(state)) {
                text.append("\nProduct not generated — no product to open for this job.");
            } else {
                text.append("\nProduct blocked — ")
                        .append(state.toLowerCase(Locale.ROOT))
                        .append(", no product to open for this job.");
            }
            text.append("\nProduct record: ").append(id).append(" — not openable");
            if (status != null) text.append(" · status ").append(status);
            if (availability != null) text.append(" · availability ").append(availability);
            return text.toString();
        }
        StringBuilder text = new StringBuilder();
        text.append("\nGenerated product: https://uarefake.space/products/").append(id);
        if (status != null) text.append("\nProduct status: ").append(status);
        if (availability != null) text.append(" · availability ").append(availability);
        String sha = clean(artifactSha256);
        if (sha != null && sha.matches("(?i)[a-f0-9]{64}")) {
            text.append("\nArtifact SHA-256: ").append(sha.toLowerCase(Locale.ROOT));
        }
        String release = clean(releaseAuthorization);
        if (release != null) text.append("\nRelease authorization: ").append(release);
        text.append("\nOpens on uarefake.space, which uses its own tenant sign-in — ")
                .append("your mobile session is not a terminal session, so you may be ")
                .append("asked to sign in there.");
        return text.toString();
    }

    private static String blockedState(String status, String availability) {
        for (String state : new String[] {status, availability}) {
            if (state == null) continue;
            String upper = state.trim().toUpperCase(Locale.ROOT);
            switch (upper) {
                case "BLOCKED":
                case "UNAVAILABLE":
                case "FAILED":
                case "WITHDRAWN":
                case "NOT_GENERATED":
                case "NOT_CREATED":
                case "NONE":
                    return upper;
                default:
                    break;
            }
        }
        return null;
    }

    private static String clean(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        if (trimmed.isEmpty() || "null".equals(trimmed) || trimmed.length() > 200) return null;
        for (int i = 0; i < trimmed.length(); i++) {
            char c = trimmed.charAt(i);
            if (c < 32 || c == 127) return null;
        }
        return trimmed;
    }
}
