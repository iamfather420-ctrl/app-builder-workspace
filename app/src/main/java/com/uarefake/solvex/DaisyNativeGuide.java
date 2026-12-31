package com.uarefake.solvex;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

/** Offline native introduction and guided tour of the APK's intake screen. */
final class DaisyNativeGuide {
    private static final class Step {
        final String title;
        final View view;
        final String explanation;
        Step(String title, View view, String explanation) {
            this.title = title;
            this.view = view;
            this.explanation = explanation;
        }
    }

    private final Activity activity;
    private final ScrollView scroll;
    private final FrameLayout frame;
    private final List<Step> steps = new ArrayList<>();
    private LinearLayout controls;
    private ImageView floating;
    private TextView caption;
    private Button previous;
    private Button next;
    private int index = -1;
    private View highlighted;
    private Drawable originalForeground;
    private java.util.function.Consumer<String> speaker;

    void setSpeaker(java.util.function.Consumer<String> speaker) {
        this.speaker = speaker;
    }

    DaisyNativeGuide(Activity activity, ScrollView scroll, FrameLayout frame) {
        this.activity = activity;
        this.scroll = scroll;
        this.frame = frame;
    }

    void add(String title, View view, String explanation) {
        steps.add(new Step(title, view, explanation));
    }

    LinearLayout card(Runnable openDaisy) {
        LinearLayout card = new LinearLayout(activity);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(12), dp(12), dp(12), dp(12));
        GradientDrawable background = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[] { 0xff071b2e, 0xff090f1b });
        background.setCornerRadius(dp(14));
        background.setStroke(dp(1), 0xff38bdf8);
        card.setBackground(background);

        TextView title = text("DAISY HAMINJA", 13, 0xfffde68a);
        title.setGravity(Gravity.CENTER);
        card.addView(title);

        ImageView portrait = DaisyHologram.image(activity, "welcome", false);
        LinearLayout.LayoutParams imageParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(300));
        card.addView(portrait, imageParams);

        TextView intro = text("I'm Daisy. I can guide you through this intake screen or open my hologram in the customer workspace, where I take you to sections and explain them.", 14, 0xffe0f7ff);
        intro.setGravity(Gravity.CENTER);
        intro.setPadding(0, dp(6), 0, dp(10));
        card.addView(intro);

        Button open = button("Open Daisy hologram and chat");
        open.setOnClickListener(v -> openDaisy.run());
        card.addView(open);

        Button tour = button("Guide me through mobile intake");
        tour.setOnClickListener(v -> start(0));
        LinearLayout.LayoutParams tourParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tourParams.topMargin = dp(6);
        card.addView(tour, tourParams);
        Button ask = button("Ask Daisy about the mobile app");
        ask.setOnClickListener(v -> askQuestion());
        LinearLayout.LayoutParams askParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        askParams.topMargin = dp(6);
        card.addView(ask, askParams);
        return card;
    }

    private void askQuestion() {
        if (steps.isEmpty()) return;
        android.widget.EditText input = new android.widget.EditText(activity);
        input.setSingleLine(true);
        input.setHint("For example, where do I attach documents?");
        input.setFilters(new android.text.InputFilter[] { new android.text.InputFilter.LengthFilter(500) });
        android.app.AlertDialog dialog = new android.app.AlertDialog.Builder(activity)
                .setTitle("Ask Daisy about the mobile app")
                .setView(input)
                .setPositiveButton("Show me", null)
                .setNegativeButton("Cancel", null)
                .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE)
                .setOnClickListener(v -> {
                    List<String> titles = new ArrayList<>();
                    for (Step step : steps) titles.add(step.title);
                    int found = DaisyNativeQuestions.match(input.getText().toString(), titles);
                    if (found < 0) {
                        input.setError("I couldn't match that to a mobile section. Try documents, drafts, receipts, or marketplace, or open Daisy chat.");
                        return;
                    }
                    dialog.dismiss();
                    start(found);
                }));
        dialog.show();
    }

    private void start(int startIndex) {
        if (steps.isEmpty()) return;
        if (controls == null) createOverlay();
        show(startIndex);
    }

    private void createOverlay() {
        floating = DaisyHologram.image(activity, "point", true);
        floating.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        FrameLayout.LayoutParams imageParams = new FrameLayout.LayoutParams(
                dp(125), dp(168), Gravity.TOP | Gravity.LEFT);
        frame.addView(floating, imageParams);

        controls = new LinearLayout(activity);
        controls.setOrientation(LinearLayout.VERTICAL);
        controls.setPadding(dp(10), dp(8), dp(10), dp(8));
        GradientDrawable background = new GradientDrawable();
        background.setColor(0xf5030c19);
        background.setCornerRadius(dp(12));
        background.setStroke(dp(1), 0xff7dd3fc);
        controls.setBackground(background);
        controls.setClickable(true);

        caption = text("", 13, 0xffe0f7ff);
        caption.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        controls.addView(caption);

        HorizontalScrollView rowScroll = new HorizontalScrollView(activity);
        rowScroll.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(activity);
        row.setOrientation(LinearLayout.HORIZONTAL);
        previous = button("Previous");
        previous.setOnClickListener(v -> { if (index > 0) show(index - 1); });
        next = button("Next step");
        next.setOnClickListener(v -> { if (index + 1 < steps.size()) show(index + 1); });
        Button end = button("End guide");
        end.setOnClickListener(v -> stop());
        row.addView(previous);
        row.addView(next);
        row.addView(end);
        Button ask = button("Ask another question");
        ask.setOnClickListener(v -> askQuestion());
        row.addView(ask);
        if (speaker != null) {
            Button hear = button("Hear this step");
            hear.setOnClickListener(v -> {
                if (index >= 0 && index < steps.size()) speaker.accept(steps.get(index).explanation);
            });
            row.addView(hear);
        }
        rowScroll.addView(row);
        controls.addView(rowScroll);

        List<String> titles = new ArrayList<>();
        titles.add("Choose another intake step…");
        for (Step step : steps) titles.add(step.title);
        Spinner picker = new Spinner(activity);
        ArrayAdapter<String> adapter = new ArrayAdapter<String>(
                activity, android.R.layout.simple_spinner_item, titles) {
            @Override public View getView(int position, View convertView, ViewGroup parent) {
                TextView view = text(getItem(position), 12, Color.WHITE);
                view.setPadding(0, dp(8), 0, dp(4));
                return view;
            }
        };
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        picker.setAdapter(adapter);
        picker.setContentDescription("Choose an intake step for Daisy");
        picker.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                if (position > 0) {
                    show(position - 1);
                    picker.setSelection(0);
                }
            }
            @Override public void onNothingSelected(AdapterView<?> parent) { }
        });
        controls.addView(picker);

        FrameLayout.LayoutParams controlParams = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM);
        controlParams.setMargins(dp(8), 0, dp(8), dp(8));
        frame.addView(controls, controlParams);
    }

    private void show(int newIndex) {
        index = newIndex;
        Step step = steps.get(index);
        clearHighlight();
        highlighted = step.view;
        originalForeground = highlighted.getForeground();
        GradientDrawable outline = new GradientDrawable();
        outline.setColor(0x1438bdf8);
        outline.setCornerRadius(dp(8));
        outline.setStroke(dp(2), 0xfffacc15);
        highlighted.setForeground(outline);

        caption.setText("DAISY · " + (index + 1) + "/" + steps.size() + " · " + step.title +
                "\n" + step.explanation);
        previous.setEnabled(index > 0);
        next.setEnabled(index + 1 < steps.size());

        int[] target = new int[2];
        int[] viewport = new int[2];
        step.view.getLocationInWindow(target);
        scroll.getLocationInWindow(viewport);
        int destination = Math.max(0, scroll.getScrollY() + target[1] - viewport[1] - dp(20));
        boolean animate = animationsEnabled();
        if (animate) scroll.smoothScrollTo(0, destination);
        else scroll.scrollTo(0, destination);

        frame.post(() -> {
            if (floating == null || index != newIndex) return;
            boolean left = newIndex % 2 == 1;
            float x = left ? dp(8) : Math.max(dp(8), frame.getWidth() - dp(133));
            float y = Math.max(dp(8), frame.getHeight() - controls.getHeight() - dp(176));
            floating.animate().cancel();
            // The pointing image faces left; mirror it when standing on the left.
            floating.setScaleX(left ? -1f : 1f);
            if (animate) {
                DaisyHologram.showPose(floating, "walk");
                floating.animate().x(x).y(y).setDuration(650).withEndAction(() -> {
                    if (floating != null) DaisyHologram.showPose(floating, "point");
                }).start();
            } else {
                floating.setX(x);
                floating.setY(y);
                DaisyHologram.showPose(floating, "point");
            }
        });
    }

    private boolean animationsEnabled() {
        return Settings.Global.getFloat(activity.getContentResolver(),
                Settings.Global.ANIMATOR_DURATION_SCALE, 1f) != 0f;
    }

    boolean isActive() { return controls != null; }

    private void clearHighlight() {
        if (highlighted != null) highlighted.setForeground(originalForeground);
        highlighted = null;
        originalForeground = null;
    }

    void stop() {
        clearHighlight();
        if (floating != null) {
            floating.animate().cancel();
            frame.removeView(floating);
            floating = null;
        }
        if (controls != null) {
            frame.removeView(controls);
            controls = null;
        }
        index = -1;
    }

    private TextView text(String value, int size, int color) {
        TextView view = new TextView(activity);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        return view;
    }

    private Button button(String value) {
        Button result = new Button(activity);
        result.setText(value);
        result.setAllCaps(false);
        result.setTextColor(0xfff0f4fa);
        result.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff142033));
        return result;
    }

    private int dp(int value) {
        return Math.round(value * activity.getResources().getDisplayMetrics().density);
    }
}
