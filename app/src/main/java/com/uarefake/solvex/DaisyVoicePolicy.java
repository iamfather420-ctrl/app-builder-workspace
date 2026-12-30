package com.uarefake.solvex;

/** Canonical Daisy voice uses only the Full-Build Supertonic 3 F4 endpoints. */
public final class DaisyVoicePolicy {
    public static final String PROFILE_PATH = "/api/daisy/voice/profile";
    public static final String SPEAK_PATH = "/api/daisy/voice/speak";
    public static final String PROVIDER = "supertonic-3";
    public static final String VOICE_ID = "F4";
    public static final String PROFILE_ID = "daisy-haminja-canonical-v1";
    public static final String PUBLIC_ORIGIN = "https://uarefake.space";

    private DaisyVoicePolicy() { }

    public static boolean isAllowedPath(String path) {
        return PROFILE_PATH.equals(path) || SPEAK_PATH.equals(path);
    }

    public static String validateProfile(boolean ok, String provider, String voiceId, String message) {
        if (!ok && (voiceId == null || voiceId.isEmpty())) {
            return blank(message) ? "Daisy voice profile was rejected." : message;
        }
        if (!PROVIDER.equals(provider)) {
            return "Daisy voice profile is not Supertonic 3.";
        }
        if (!VOICE_ID.equals(voiceId)) {
            return "Daisy voice profile is not canonical F4.";
        }
        return null;
    }

    public static String validateSpeak(
            boolean ok,
            String provider,
            String voiceId,
            String fallbackVoice,
            String audioBase64,
            String code,
            String message
    ) {
        if (!blank(fallbackVoice) && !"null".equals(fallbackVoice)) {
            return "Daisy voice refused a fallback speaker.";
        }
        if (!ok) {
            String detail = blank(message) ? "Daisy voice failed." : message;
            return blank(code) ? detail : code + ": " + detail;
        }
        if (!PROVIDER.equals(provider) || !VOICE_ID.equals(voiceId)) {
            return "Daisy voice response was not canonical Supertonic 3 F4.";
        }
        if (blank(audioBase64) || "null".equals(audioBase64)) {
            return "Daisy voice returned no audio.";
        }
        return null;
    }

    private static boolean blank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
