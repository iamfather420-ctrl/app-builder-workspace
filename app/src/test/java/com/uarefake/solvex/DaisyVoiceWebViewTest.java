package com.uarefake.solvex;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Test;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;

public final class DaisyVoiceWebViewTest {
    @Test public void bootstrapUsesPinnedFirstPartyF4ClientAndStrictWebAssemblyCsp() {
        String html = DaisyVoiceWebView.buildHtml("https://solvex-kinetic-120-clone.onrender.com");
        assertTrue(html.contains("script-src 'self' 'wasm-unsafe-eval' https://solvex-kinetic-120-clone.onrender.com"));
        assertTrue(html.contains("loadDaisyCanonicalVoiceClient"));
        assertTrue(html.contains("/api/daisy/voice/client.mjs"));
        assertTrue(html.contains("window.SolvexDaisyBridge.onAudioReady"));
        assertTrue(html.contains("sha256-"));
        try {
            int scriptStart = html.indexOf("<script>") + "<script>".length();
            int scriptEnd = html.indexOf("</script>", scriptStart);
            String script = html.substring(scriptStart, scriptEnd);
            String hash = Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-256").digest(script.getBytes(StandardCharsets.UTF_8)));
            assertTrue(html.contains("'sha256-" + hash + "'"));
        } catch (Exception error) {
            throw new AssertionError(error);
        }
        assertFalse(html.contains("speechSynthesis"));
        assertFalse(html.contains("textToSpeech"));
        assertFalse(html.contains("'unsafe-eval'"));
    }

    @Test public void rejectsNonFirstPartyApiOrigins() {
        try {
            DaisyVoiceWebView.buildHtml("https://attacker.example");
            fail("Expected non-first-party origin to be rejected.");
        } catch (IllegalArgumentException expected) {
            assertTrue(expected.getMessage().contains("first-party Kinetic origin"));
        }
    }

    @Test public void bootstrapRequiresCanonicalF4AndRejectsFallbackAudio() {
        String html = DaisyVoiceWebView.buildHtml("https://solvex-kinetic-120-clone.onrender.com");
        assertTrue(html.contains("result.provider !== 'supertonic-3'"));
        assertTrue(html.contains("result.voiceId !== 'F4'"));
        assertTrue(html.contains("result.fallbackVoice != null"));
        assertTrue(html.contains("result.wavBytes instanceof ArrayBuffer"));
    }
}
