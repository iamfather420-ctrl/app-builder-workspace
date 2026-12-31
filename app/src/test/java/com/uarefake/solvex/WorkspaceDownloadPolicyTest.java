package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class WorkspaceDownloadPolicyTest {
    @Test public void onlyAcceptsBlobsCreatedByTheSameOfficialOrigin() {
        String page = "https://uarefake.space/guest-preview";
        assertTrue(WorkspaceDownloadPolicy.allowsBlob(page,
                "blob:https://uarefake.space/11111111-1111-4111-8111-111111111111"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page,
                "blob:https://uarefake.com/11111111-1111-4111-8111-111111111111"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page,
                "blob:https://uarefake.space.example.com/11111111"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page, "blob:http://uarefake.space/11111111"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page, "blob:https://uarefake.space:8443/11111111"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page, "blob:null/11111111"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob("https://example.com/", "blob:https://example.com/11111111"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page, "file:///tmp/download.apk"));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page, "data:text/plain;base64,QQ=="));
        assertFalse(WorkspaceDownloadPolicy.allowsBlob(page, null));
    }

    @Test public void sanitizesNamesAndUnsupportedMediaTypes() {
        assertEquals("receipt.json", WorkspaceDownloadPolicy.fileName("../../receipt.json", "", "application/json"));
        assertEquals("solvex-download.apk", WorkspaceDownloadPolicy.fileName("", "",
                "application/vnd.android.package-archive"));
        assertEquals("fallback.pdf", WorkspaceDownloadPolicy.fileName("...", "fallback.pdf", "application/pdf"));
        assertEquals("application/json", WorkspaceDownloadPolicy.mimeType("Application/JSON; charset=utf-8"));
        assertEquals("application/octet-stream", WorkspaceDownloadPolicy.mimeType("text/html"));
        assertEquals(120, WorkspaceDownloadPolicy.fileName(new String(new char[150]).replace('\0', 'a'),
                "", "text/plain").length());
    }
}
