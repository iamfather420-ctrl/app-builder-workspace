package com.uarefake.solvex;

import static org.junit.Assert.assertTrue;

import android.os.SystemClock;
import android.widget.TextView;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.util.concurrent.atomic.AtomicReference;

@RunWith(AndroidJUnit4.class)
public final class DaisyVoiceWebViewAcceptanceTest {
    @Test public void nativeAppSynthesizesCanonicalF4AudioInItsWebView() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                try {
                    Method trigger = MainActivity.class.getDeclaredMethod("playCanonicalDaisyVoice");
                    trigger.setAccessible(true);
                    trigger.invoke(activity);
                } catch (Exception error) {
                    throw new IllegalStateException(error);
                }
            });

            long deadline = SystemClock.elapsedRealtime() + 300_000L;
            String lastStatus = "";
            while (SystemClock.elapsedRealtime() < deadline) {
                AtomicReference<String> status = new AtomicReference<>("");
                scenario.onActivity(activity -> {
                    try {
                        Field field = MainActivity.class.getDeclaredField("statusView");
                        field.setAccessible(true);
                        status.set(((TextView) field.get(activity)).getText().toString());
                    } catch (Exception error) {
                        throw new IllegalStateException(error);
                    }
                });
                lastStatus = status.get();
                if (lastStatus.contains("Playing canonical Daisy voice")) {
                    assertTrue(lastStatus.contains("on-device ONNX"));
                    return;
                }
                if (lastStatus.contains("Daisy voice failed")) {
                    throw new AssertionError("Native Daisy F4 synthesis failed: " + lastStatus);
                }
                SystemClock.sleep(1000L);
            }
            throw new AssertionError("Timed out waiting for local Daisy F4 synthesis. Last status: " + lastStatus);
        }
    }
}
