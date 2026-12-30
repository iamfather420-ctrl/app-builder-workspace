package com.uarefake.solvex;

import org.junit.Test;
import static org.junit.Assert.*;

public final class DaisyVoicePolicyTest {
    @Test public void pinsOnlyCanonicalSupertonicF4Identity() {
        assertEquals("supertonic-3", DaisyVoicePolicy.PROVIDER);
        assertEquals("F4", DaisyVoicePolicy.VOICE_ID);
        assertEquals("daisy-haminja-canonical-v1", DaisyVoicePolicy.PROFILE_ID);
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
