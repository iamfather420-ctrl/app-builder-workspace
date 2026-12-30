package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class DaisyVoicePolicyTest {
    @Test public void allowsOnlyCanonicalVoiceEndpoints() {
        assertTrue(DaisyVoicePolicy.isAllowedPath("/api/daisy/voice/profile"));
        assertTrue(DaisyVoicePolicy.isAllowedPath("/api/daisy/voice/speak"));
        assertFalse(DaisyVoicePolicy.isAllowedPath("/api/daisy/chat"));
        assertFalse(DaisyVoicePolicy.isAllowedPath("/openai/tts"));
    }

    @Test public void acceptsCanonicalSupertonicProfile() {
        assertNull(DaisyVoicePolicy.validateProfile(true, "supertonic-3", "F4", ""));
    }

    @Test public void rejectsFallbackVoiceAndMissingAudio() {
        assertEquals(
                "Daisy voice refused a fallback speaker.",
                DaisyVoicePolicy.validateSpeak(true, "supertonic-3", "F4", "android-tts", "UklGRg==", "", "")
        );
        assertTrue(DaisyVoicePolicy.validateSpeak(
                false, "", "", null, null, "DAISY_CANONICAL_VOICE_UNAVAILABLE", "Supertonic unavailable"
        ).contains("DAISY_CANONICAL_VOICE_UNAVAILABLE"));
    }
}
