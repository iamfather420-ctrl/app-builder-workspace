package com.uarefake.solvex;

import org.junit.Test;
import java.util.Arrays;
import java.util.List;
import static org.junit.Assert.*;

public final class WorkspaceFileAndDaisyQuestionsTest {
    @Test public void fileSelectionRequiresOfficialPagesAndUserContent() {
        assertTrue(WorkspaceFilePolicy.canChoose("https://uarefake.space/#solvex-intake"));
        assertTrue(WorkspaceFilePolicy.canChoose("https://uarefake.com/"));
        assertFalse(WorkspaceFilePolicy.canChoose("http://uarefake.space/"));
        assertFalse(WorkspaceFilePolicy.canChoose("https://uarefake.space.example.com/"));
        assertFalse(WorkspaceFilePolicy.canChoose(null));
        assertTrue(WorkspaceFilePolicy.sameDocument("https://uarefake.space/#a", "https://uarefake.space/#b"));
        assertFalse(WorkspaceFilePolicy.sameDocument("https://uarefake.space/", "https://uarefake.com/"));
        assertTrue(WorkspaceFilePolicy.acceptsUri("content", "com.android.providers.downloads.documents"));
        assertFalse(WorkspaceFilePolicy.acceptsUri("file", ""));
        assertFalse(WorkspaceFilePolicy.acceptsUri("content", ShareFileProvider.AUTHORITY));
        assertFalse(WorkspaceFilePolicy.acceptsUri(null, null));
    }

    @Test public void mapsTerminalDocumentTypesForAndroidPicker() {
        assertArrayEquals(new String[] {"application/pdf", "text/plain", "application/json", "image/png", "image/jpeg"},
                WorkspaceFilePolicy.mimeTypes(new String[] {".pdf,.txt,.json,.png,.jpg,.jpeg,application/pdf"}));
        assertArrayEquals(new String[] {"*/*"}, WorkspaceFilePolicy.mimeTypes(new String[] {""}));
        assertArrayEquals(new String[] {"*/*"}, WorkspaceFilePolicy.mimeTypes(new String[] {".unknown"}));
    }

    @Test public void nativeQuestionsGoToTheRelevantSection() {
        List<String> titles = Arrays.asList("Sign in", "Problem title", "Constraints", "Supporting documents",
                "Save draft", "Submit problem", "Job status and receipts", "Marketplace");
        assertEquals(3, DaisyNativeQuestions.match("Where do I upload documents?", titles));
        assertEquals(6, DaisyNativeQuestions.match("Show me my receipts", titles));
        assertEquals(7, DaisyNativeQuestions.match("Take me to the marketplace", titles));
        assertEquals(2, DaisyNativeQuestions.match("How do I add constraints?", titles));
        assertEquals(-1, DaisyNativeQuestions.match("What is the weather?", titles));
        assertEquals(-1, DaisyNativeQuestions.match("", titles));
        assertEquals(-1, DaisyNativeQuestions.match(null, titles));
    }
}
