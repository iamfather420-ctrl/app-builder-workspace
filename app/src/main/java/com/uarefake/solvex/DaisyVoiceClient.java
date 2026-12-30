package com.uarefake.solvex;

import android.media.MediaPlayer;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Native Daisy voice client. Failures stay visible; Android TTS is never used. */
public final class DaisyVoiceClient {
    private DaisyVoiceClient() { }

    public static JSONObject getProfile(String apiBase, String token) throws Exception {
        return request(apiBase, DaisyVoicePolicy.PROFILE_PATH, "GET", token, null);
    }

    public static JSONObject speak(String apiBase, String token, String text) throws Exception {
        JSONObject body = new JSONObject();
        body.put("text", text);
        return request(apiBase, DaisyVoicePolicy.SPEAK_PATH, "POST", token, body);
    }

    public static File writeWav(File cacheDir, String audioBase64) throws Exception {
        byte[] wav = Base64.decode(audioBase64, Base64.DEFAULT);
        if (wav.length < 44) throw new IllegalStateException("Daisy voice audio was truncated.");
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

    private static JSONObject request(String apiBase, String path, String method, String token, JSONObject body)
            throws Exception {
        if (!DaisyVoicePolicy.isAllowedPath(path)) {
            throw new IllegalStateException("Daisy voice refused a non-canonical endpoint.");
        }
        HttpURLConnection connection = (HttpURLConnection) new URL(apiBase + path).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(12_000);
        connection.setReadTimeout(60_000);
        connection.setUseCaches(false);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("Origin", DaisyVoicePolicy.PUBLIC_ORIGIN);
        if (token != null && !token.isEmpty()) {
            connection.setRequestProperty("Authorization", "Bearer " + token);
        }
        if (body != null) {
            connection.setDoOutput(true);
            connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
        }
        int code = connection.getResponseCode();
        String response = read(connection, code);
        connection.disconnect();
        JSONObject payload = response.isEmpty() ? new JSONObject() : new JSONObject(response);
        if (code < 200 || code >= 300) {
            String failure = DaisyVoicePolicy.validateSpeak(
                    payload.optBoolean("ok", false),
                    payload.optString("provider", ""),
                    payload.optString("voiceId", ""),
                    payload.isNull("fallbackVoice") ? null : payload.optString("fallbackVoice", ""),
                    payload.isNull("audioBase64") ? null : payload.optString("audioBase64", ""),
                    payload.optString("code", ""),
                    payload.optString("message", payload.optString("status", "Daisy voice failed (" + code + ")."))
            );
            if (failure == null) {
                failure = payload.optString("code", payload.optString("message", "Daisy voice failed (" + code + ")."));
            }
            throw new IllegalStateException(failure);
        }
        return payload;
    }

    private static String read(HttpURLConnection connection, int code) throws Exception {
        InputStream stream = code >= 400 ? connection.getErrorStream() : connection.getInputStream();
        if (stream == null) return "";
        try (InputStream input = stream; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
                if (output.size() > 4 * 1024 * 1024) {
                    throw new IllegalStateException("Daisy voice response exceeded the mobile limit.");
                }
            }
            return output.toString(StandardCharsets.UTF_8.name());
        }
    }
}
