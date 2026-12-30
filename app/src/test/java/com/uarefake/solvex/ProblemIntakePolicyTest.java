package com.uarefake.solvex;

import org.junit.Test;
import java.util.Arrays;
import java.util.Collections;
import static org.junit.Assert.*;

public final class ProblemIntakePolicyTest {
    private String validate(String title, String industry, String description,
                            java.util.List<String> constraints, String outcome,
                            java.util.List<Long> sizes) {
        return ProblemIntakePolicy.validate(title, industry, description, constraints, outcome, sizes);
    }

    @Test public void usesTheAuthoritativeMultipartDocumentField() {
        assertEquals("supporting_documents", ProblemIntakePolicy.DOCUMENT_MULTIPART_FIELD);
    }

    @Test public void acceptsValidProblemAndSupportingDocuments() {
        assertNull(validate("Supplier mismatch", "Manufacturing",
                "Supplier records disagree with inventory and block order release.",
                Arrays.asList("Keep current ERP", "No downtime"), "Reconcile records",
                Arrays.asList(512L * 1024L, 88L * 1024L)));
    }

    @Test public void enforcesRequiredFieldsAndLengths() {
        assertNotNull(validate("", "Manufacturing", "A sufficiently detailed description.", Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate("Title", "", "A sufficiently detailed description.", Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate("Title", "Manufacturing", "Too short", Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate(repeat("t", 161), "Manufacturing", repeat("d", 20), Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate("Title", repeat("i", 121), repeat("d", 20), Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20001), Collections.emptyList(), "", Collections.emptyList()));
    }

    @Test public void enforcesConstraintAndOutcomeLimits() {
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20), Collections.nCopies(41, "x"), "", Collections.emptyList()));
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20), Collections.singletonList(repeat("x", 301)), "", Collections.emptyList()));
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20), Collections.emptyList(), repeat("x", 4001), Collections.emptyList()));
    }

    @Test public void enforcesMultipartUtf8ByteLimits() {
        assertNotNull(ProblemIntakePolicy.validateConstraintsJsonBytes(12_001));
        assertNull(ProblemIntakePolicy.validateConstraintsJsonBytes(12_000));
        assertNotNull(validate(repeat("😀", 80), "Manufacturing", repeat("d", 20), Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate("Title", "Manufacturing", repeat("😀", 5_001), Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate("Title", repeat("😀", 60), repeat("d", 20), Collections.emptyList(), "", Collections.emptyList()));
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20), Collections.emptyList(), repeat("😀", 1_001), Collections.emptyList()));
    }

    @Test public void enforcesAttachmentCountAndByteLimits() {
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20), Collections.emptyList(), "",
                Arrays.asList(1L, 1L, 1L, 1L)));
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20), Collections.emptyList(), "",
                Collections.singletonList(512L * 1024L + 1)));
        assertNotNull(validate("Title", "Manufacturing", repeat("d", 20), Collections.emptyList(), "",
                Arrays.asList(512L * 1024L, 89L * 1024L)));
    }

    private static String repeat(String value, int count) {
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < count; i++) result.append(value);
        return result.toString();
    }
}
