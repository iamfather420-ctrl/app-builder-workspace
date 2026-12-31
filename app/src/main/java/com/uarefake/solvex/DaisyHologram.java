package com.uarefake.solvex;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.view.MotionEvent;
import android.widget.ImageView;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Packaged assets; reading them does not enable WebView file or content access. */
final class DaisyHologram {
    static final String SCRIPT = "daisy/guide.js";

    private DaisyHologram() { }

    static byte[] read(Context context, String name) throws IOException {
        try (InputStream input = context.getAssets().open(name);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toByteArray();
        }
    }

    static String script(Context context) throws IOException {
        return new String(read(context, SCRIPT), StandardCharsets.UTF_8);
    }

    static boolean showPose(ImageView image, String pose) {
        try {
            String encoded = new String(read(image.getContext(), "daisy/" + pose + ".webp.b64"),
                    StandardCharsets.US_ASCII).trim();
            byte[] data;
            try {
                data = java.util.Base64.getDecoder().decode(encoded);
            } catch (IllegalArgumentException error) {
                return false;
            }
            Bitmap bitmap = BitmapFactory.decodeByteArray(data, 0, data.length);
            if (bitmap == null) return false;
            image.setImageBitmap(bitmap);
            return true;
        } catch (IOException error) {
            return false;
        }
    }

    static ImageView image(Context context, String pose, boolean passThrough) {
        ImageView image = new ImageView(context) {
            @Override public boolean dispatchTouchEvent(MotionEvent event) {
                if (passThrough) return false;
                return super.dispatchTouchEvent(event);
            }
        };
        image.setScaleType(ImageView.ScaleType.FIT_CENTER);
        image.setContentDescription("Daisy Haminja full-body hologram");
        image.setFocusable(false);
        showPose(image, pose);
        return image;
    }
}
