package com.uarefake.solvex;

import android.media.MediaPlayer;
import android.util.Base64;

import java.io.File;
import java.io.FileOutputStream;

/** WAV validation and playback helper; synthesis is performed locally by DaisyVoiceWebView. */
public final class DaisyVoiceClient {
    private DaisyVoiceClient() { }

    public static File writeWav(File cacheDir, String audioBase64) throws Exception {
        if (audioBase64 == null || audioBase64.length() > 5_500_000) {
            throw new IllegalStateException("Daisy voice audio exceeded the mobile safety limit.");
        }
        byte[] wav = Base64.decode(audioBase64, Base64.DEFAULT);
        if (wav.length < 44 || wav[0] != 'R' || wav[1] != 'I' || wav[2] != 'F' || wav[3] != 'F'
                || wav[8] != 'W' || wav[9] != 'A' || wav[10] != 'V' || wav[11] != 'E') {
            throw new IllegalStateException("Daisy voice audio was truncated or invalid.");
        }
        File file = new File(cacheDir, "daisy-canonical-voice.wav");
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(wav);
        }
        return file;
    }

    public static MediaPlayer play(File wav) throws Exception {
        MediaPlayer player = new MediaPlayer();
        player.setDataSource(wav.getAbsolutePath());
        player.prepare();
        player.start();
        return player;
    }
}
