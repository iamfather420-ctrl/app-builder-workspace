package com.uarefake.solvex;

import java.util.List;
import java.nio.charset.StandardCharsets;

/** Client-side validation matching the authoritative Kinetic problem intake limits. */
public final class ProblemIntakePolicy {
    public static final String DOCUMENT_MULTIPART_FIELD = "supporting_documents";

    private ProblemIntakePolicy() { }

    public static String validate(
            String title,
            String industry,
            String description,
            List<String> constraints,
            String expectedOutcome,
            List<Long> attachmentSizes) {
        if (blank(title) || title.trim().length() > 160) return "Problem title must be 1–160 characters.";
        if (utf8Length(title.trim()) > 160) return "Problem title exceeds the 160-byte intake field limit.";
        if (blank(description) || description.trim().length() < 20 || description.trim().length() > 20_000) {
            return "Problem description must be 20–20,000 characters.";
        }
        if (utf8Length(description.trim()) > 20_000) return "Problem description exceeds the 20,000-byte intake field limit.";
        if (blank(industry) || industry.trim().length() > 120) return "Industry must be 1–120 characters.";
        if (utf8Length(industry.trim()) > 120) return "Industry exceeds the 120-byte intake field limit.";
        if (constraints == null || constraints.size() > 40) return "Add no more than 40 constraints.";
        for (String constraint : constraints) {
            if (blank(constraint) || constraint.trim().length() > 300) {
                return "Each constraint must contain 1–300 characters.";
            }
        }
        if (expectedOutcome != null && expectedOutcome.trim().length() > 4_000) {
            return "Desired outcome must be 4,000 characters or fewer.";
        }
        if (expectedOutcome != null && utf8Length(expectedOutcome.trim()) > 4_000) {
            return "Desired outcome exceeds the 4,000-byte intake field limit.";
        }
        if (attachmentSizes == null || attachmentSizes.size() > 3) return "Attach no more than 3 supporting documents.";
        long total = 0;
        for (Long size : attachmentSizes) {
            if (size == null || size <= 0 || size > 512L * 1024L) {
                return "Each supporting document must be 1 byte to 512 KiB.";
            }
            total += size;
        }
        if (total > 600L * 1024L) return "Combined supporting documents cannot exceed 600 KiB.";
        return null;
    }

    public static String validateConstraintsJsonBytes(int byteCount) {
        if (byteCount < 0 || byteCount > 12_000) return "Combined constraints exceed the 12,000-byte intake field limit.";
        return null;
    }

    private static int utf8Length(String value) {
        return value.getBytes(StandardCharsets.UTF_8).length;
    }

    private static boolean blank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
